#!/usr/bin/env python3
"""Local macOS disk monitoring and explicit, one-shot Cargo output retirement."""
import argparse
from contextlib import ExitStack, contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import time

GIB = 1024**3
WARNING = 100 * GIB
CRITICAL = 50 * GIB
LABEL = "local.disk-guard"
TAG = b"Signature: 8a477f597d28d172789f06886806bc55"
LOCK_NAMES = {".cargo-lock", ".cargo-build-lock"}


class Unsafe(RuntimeError):
    """A safety prerequisite failed; preserve the output."""


def load(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n")
    temporary.replace(path)


@contextmanager
def exclusive(path, create=False):
    flags = os.O_RDWR | os.O_NOFOLLOW | (os.O_CREAT if create else 0)
    with os.fdopen(os.open(path, flags, 0o600), "r+") as handle:
        try:
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise Unsafe(f"Busy lock: {path}") from error
        yield


def target_for(workspace):
    workspace = Path(workspace).absolute()
    target = workspace / "target"
    if workspace.resolve() != workspace or target.resolve() != target:
        raise Unsafe("Symlinked workspace or target is not eligible")
    manifest = workspace / "Cargo.toml"
    if not manifest.is_file() or manifest.is_symlink():
        raise Unsafe("Expected a regular Cargo.toml in the workspace")
    tag = target / "CACHEDIR.TAG"
    if tag.is_symlink() or not tag.is_file() or not tag.read_bytes().startswith(TAG):
        raise Unsafe("Expected a Cargo target with a valid CACHEDIR.TAG")
    return target


def fingerprint(target):
    """Pin directory identity and contents; resumed builds revoke retirement."""
    digest = hashlib.sha256()
    device = target.stat().st_dev
    for root, dirs, files in os.walk(target, followlinks=False):
        for path in [Path(root), *(Path(root) / n for n in sorted(dirs + files))]:
            stat = path.lstat()
            if stat.st_dev != device:
                raise Unsafe(f"Nested filesystem: {path}")
            record = (str(path.relative_to(target)), stat.st_dev, stat.st_ino,
                      stat.st_size, stat.st_mtime_ns, stat.st_mode)
            digest.update(repr(record).encode())
        dirs.sort()
    return digest.hexdigest()


@contextmanager
def locked_profiles(target):
    """Keep Cargo lock inodes intact so waiting builders cannot bypass the lock."""
    profiles = sorted({p.parent for pattern in ("*/.cargo-lock", "*/*/.cargo-lock")
                       for p in target.glob(pattern)})
    if not profiles:
        raise Unsafe("No recognized Cargo profile locks; refusing cleanup")
    with ExitStack() as stack:
        for profile in profiles:
            if profile.resolve() != profile:
                raise Unsafe(f"Symlinked profile: {profile}")
            for name in sorted(LOCK_NAMES):
                lock = profile / name
                if lock.exists() or lock.is_symlink():
                    stack.enter_context(exclusive(lock))
        yield profiles


def require_unused(target):
    result = subprocess.run(["/usr/sbin/lsof", "-t", "+D", str(target)],
                            capture_output=True, text=True, timeout=60)
    if result.stderr or result.returncode not in (0, 1):
        raise Unsafe(f"Cannot establish open-file safety: {result.stderr.strip()}")
    pids = {int(pid) for pid in result.stdout.split()}
    if pids - {os.getpid()}:
        raise Unsafe(f"Output is in use by process(es): {sorted(pids - {os.getpid()})}")


def remove(path):
    if path.is_symlink() or not path.is_dir():
        path.unlink()
    else:
        shutil.rmtree(path)


def clean(workspace, expected=None, incremental_only=False):
    target = target_for(workspace)
    with locked_profiles(target) as profiles:
        if expected is not None and fingerprint(target) != expected:
            raise Unsafe("Output changed since retirement; approval revoked")
        if incremental_only:
            for profile in profiles:
                cache = profile / "incremental"
                if cache.is_dir() and not cache.is_symlink():
                    require_unused(cache)
        else:
            require_unused(target)
        # Recheck after lsof before removing anything. Cargo writers remain locked out.
        if expected is not None and fingerprint(target) != expected:
            raise Unsafe("Output changed during safety check; approval revoked")
        for profile in profiles:
            paths = [profile / "incremental"] if incremental_only else list(profile.iterdir())
            for path in paths:
                if path.name not in LOCK_NAMES and (path.exists() or path.is_symlink()):
                    remove(path)


def snapshot(home):
    usage = shutil.disk_usage(home)
    level = "critical" if usage.free < CRITICAL else "warning" if usage.free < WARNING else "ok"
    return {"at": time.time(), "free": usage.free, "used": usage.used,
            "total": usage.total, "level": level}


def scan(home):
    result = subprocess.run(["/usr/bin/du", "-x", "-k", "-d", "1", str(home)],
                            capture_output=True, text=True, timeout=600)
    sizes = {}
    for line in result.stdout.splitlines():
        size, path = line.split("\t", 1)
        sizes[path] = int(size) * 1024
    if result.returncode not in (0, 1) or not sizes:
        raise RuntimeError(f"Storage scan failed: {result.stderr.strip()}")
    return {"at": time.time(), "sizes": sizes, "warnings": result.stderr[-8000:]}


def notify(report):
    text = f"{report['level'].upper()}: {report['free'] / GIB:.1f} GiB free. Run disk-guard status."
    if report["errors"]:
        text += " Maintenance needs attention."
    # No sound or application activation. Arguments keep paths out of AppleScript code.
    script = 'on run argv\ndisplay notification (item 1 of argv) with title "Disk headroom"\nend run'
    subprocess.run(["/usr/bin/osascript", "-e", script, text], check=True,
                   capture_output=True, text=True, timeout=20)


def run(home, state, send_notification=False, force_scan=False):
    previous = load(state / "status.json", {})
    retired = load(state / "retired.json", {})
    report = snapshot(home)
    report.update({"cleaned": [], "errors": []})
    for workspace, approval in list(retired.items()):
        try:
            clean(workspace, expected=approval["fingerprint"])
            report["cleaned"].append(workspace)
            del retired[workspace]
        except Unsafe as error:
            report["errors"].append(f"{workspace}: {error}")
            # All safety failures revoke approval; never delete a resumed workspace later.
            del retired[workspace]
        except (OSError, subprocess.SubprocessError) as error:
            report["errors"].append(f"{workspace}: {error}")
    save(state / "retired.json", retired)
    report.update(snapshot(home))
    scans = load(state / "scans.json", [])
    interval = 6 * 3600 if report["level"] != "ok" else 24 * 3600
    if force_scan or not scans or time.time() - scans[-1]["at"] >= interval:
        try:
            scans.append(scan(home))
            save(state / "scans.json", scans[-30:])
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
            report["errors"].append(str(error))
    # A directory scan can take minutes; alerts and history need current free space.
    report.update(snapshot(home))
    report["notified_at"] = previous.get("notified_at", 0)
    needs_notice = report["level"] != "ok" or report["errors"]
    changed = report["level"] != previous.get("level") or bool(report["errors"]) != bool(previous.get("errors"))
    if send_notification and needs_notice and (changed or time.time() - report["notified_at"] >= 6 * 3600):
        try:
            notify(report)
            report["notified_at"] = time.time()
        except (OSError, subprocess.SubprocessError) as error:
            report["errors"].append(f"Notification failed: {error}")
    save(state / "status.json", report)
    history = load(state / "history.json", [])
    history.append({k: report[k] for k in ("at", "free", "used", "total", "level")})
    save(state / "history.json", history[-720:])
    print(json.dumps(report, indent=2))
    return 1 if report["errors"] else 0


def status(home, state):
    current = snapshot(home)
    print(f"{current['level'].upper()}: {current['free'] / GIB:.1f} GiB free")
    last = load(state / "status.json", {})
    if last:
        print(f"Last maintenance: {(time.time() - last['at']) / 3600:.1f} hours ago")
        for error in last.get("errors", []):
            print(f"ATTENTION: {error}")
    else:
        print("No completed maintenance run")
    scans = load(state / "scans.json", [])
    if scans:
        print(f"Directory scan age: {(time.time() - scans[-1]['at']) / 3600:.1f} hours")
        previous = scans[-2]["sizes"] if len(scans) > 1 else {}
        for path, size in sorted(scans[-1]["sizes"].items(), key=lambda p: p[1], reverse=True)[:16]:
            delta = f" ({(size - previous[path]) / GIB:+.1f} GiB)" if path in previous else ""
            print(f"{size / GIB:7.1f} GiB  {path}{delta}")
        if scans[-1]["warnings"]:
            print("Scan incomplete for protected paths; see scans.json warnings")
    print(f"Pending retirement approvals: {len(load(state / 'retired.json', {}))}")


def install(home):
    script = Path(__file__).resolve()
    binary = home / ".local/bin/disk-guard"
    binary.parent.mkdir(parents=True, exist_ok=True)
    if binary.exists() or binary.is_symlink():
        if not binary.is_symlink() or binary.resolve() != script:
            raise Unsafe(f"Refusing to replace existing command: {binary}")
    else:
        binary.symlink_to(script)
    plist = home / "Library/LaunchAgents" / f"{LABEL}.plist"
    agent = {"Label": LABEL,
             "ProgramArguments": ["/usr/bin/env", "python3", str(script), "run", "--notify"],
             "EnvironmentVariables": {"PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"},
             "StartInterval": 3600, "RunAtLoad": True, "ProcessType": "Background",
             "Nice": 10, "LowPriorityIO": True}
    if plist.exists() and plistlib.loads(plist.read_bytes()) != agent:
        raise Unsafe(f"Refusing to replace different LaunchAgent: {plist}")
    plist.parent.mkdir(parents=True, exist_ok=True)
    plist.write_bytes(plistlib.dumps(agent))
    service = f"gui/{os.getuid()}/{LABEL}"
    result = subprocess.run(["/bin/launchctl", "print", service], capture_output=True)
    if result.returncode != 0:
        subprocess.run(["/bin/launchctl", "bootstrap", f"gui/{os.getuid()}", str(plist)], check=True)
    print(f"Installed {service}; hourly monitoring and explicit retired-output cleanup")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    runner = commands.add_parser("run", help="Process retirement approvals and record disk usage")
    runner.add_argument("--notify", action="store_true")
    runner.add_argument("--scan", action="store_true", help="Force a fresh directory scan")
    commands.add_parser("status", help="Show free space, scan deltas, and maintenance errors")
    commands.add_parser("install", help="Install the hourly macOS LaunchAgent")
    for name in ("retire", "cancel", "trim-incremental"):
        command = commands.add_parser(name)
        command.add_argument("workspace", type=Path)
    args = parser.parse_args()
    home = Path.home()
    state = home / "Library/Application Support/disk-guard"
    state.mkdir(parents=True, exist_ok=True, mode=0o700)
    if args.command == "install":
        install(home)
        return 0
    if args.command == "status":
        status(home, state)
        return 0
    with exclusive(state / "run.lock", create=True):
        if args.command == "run":
            return run(home, state, args.notify, args.scan)
        elif args.command == "trim-incremental":
            clean(args.workspace, incremental_only=True)
            print("Removed unused incremental output; binaries and Cargo locks preserved")
        else:
            retired = load(state / "retired.json", {})
            workspace = str(args.workspace.absolute())
            if args.command == "retire":
                target = target_for(workspace)
                with locked_profiles(target):
                    require_unused(target)
                    retired[workspace] = {"fingerprint": fingerprint(target)}
            else:
                retired.pop(workspace, None)
            save(state / "retired.json", retired)
            print(f"{args.command}: {workspace}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        print(f"disk-guard: {error}", file=sys.stderr)
        sys.exit(1)
