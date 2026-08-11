import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import disk_guard as guard


class DiskGuardTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name).resolve()
        self.workspace = self.home / "workspace"
        self.profile = self.workspace / "target/debug"
        self.profile.mkdir(parents=True)
        (self.workspace / "Cargo.toml").write_text('[package]\nname="fixture"\nversion="0.1.0"\n')
        (self.workspace / "source.txt").write_text("precious source")
        (self.profile.parent / "CACHEDIR.TAG").write_bytes(guard.TAG + b"\n")
        (self.profile / ".cargo-lock").touch()
        (self.profile / "binary").write_bytes(b"compiled artifact")
        (self.profile / "incremental").mkdir()
        (self.profile / "incremental/cache").write_bytes(b"incremental artifact")
        self.state = self.home / "Library/Application Support/disk-guard"

    def cli(self, *args, ok=True):
        result = subprocess.run([sys.executable, str(Path(guard.__file__).resolve()), *map(str, args)],
                                env={**os.environ, "HOME": str(self.home)},
                                capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0 if ok else 1, result.stdout + result.stderr)
        return result

    def holder(self, path, lock=False):
        code = ("import fcntl,sys; f=open(sys.argv[1], 'r'); "
                + ("fcntl.flock(f, fcntl.LOCK_EX); " if lock else "")
                + "print('ready', flush=True); sys.stdin.readline()")
        child = subprocess.Popen([sys.executable, "-c", code, str(path)],
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.assertEqual(child.stdout.readline().strip(), "ready")
        self.addCleanup(lambda: child.communicate("release\n", timeout=5))
        return child

    def test_incremental_trim_preserves_binary_source_and_lock_inode(self):
        lock = self.profile / ".cargo-lock"
        inode = lock.stat().st_ino
        self.cli("trim-incremental", self.workspace)
        self.assertFalse((self.profile / "incremental").exists())
        self.assertEqual((self.profile / "binary").read_bytes(), b"compiled artifact")
        self.assertEqual((self.workspace / "source.txt").read_text(), "precious source")
        self.assertEqual(lock.stat().st_ino, inode)

    def test_busy_cargo_lock_prevents_any_deletion(self):
        self.holder(self.profile / ".cargo-lock", lock=True)
        result = self.cli("trim-incremental", self.workspace, ok=False)
        self.assertIn("Busy lock", result.stderr)
        self.assertEqual((self.profile / "incremental/cache").read_bytes(), b"incremental artifact")

    def test_new_cargo_build_lock_also_blocks_cleanup(self):
        lock = self.profile / ".cargo-build-lock"
        lock.touch()
        self.holder(lock, lock=True)
        self.cli("trim-incremental", self.workspace, ok=False)
        self.assertTrue((self.profile / "incremental/cache").exists())

    def test_running_artifact_prevents_retirement(self):
        self.holder(self.profile / "binary")
        result = self.cli("retire", self.workspace, ok=False)
        self.assertIn("in use", result.stderr)
        self.assertFalse((self.state / "retired.json").exists())

    def test_incremental_trim_does_not_disrupt_running_binary(self):
        self.holder(self.profile / "binary")
        self.cli("trim-incremental", self.workspace)
        self.assertFalse((self.profile / "incremental").exists())
        self.assertEqual((self.profile / "binary").read_bytes(), b"compiled artifact")

    def test_open_incremental_data_blocks_trim(self):
        self.holder(self.profile / "incremental/cache")
        self.cli("trim-incremental", self.workspace, ok=False)
        self.assertEqual((self.profile / "incremental/cache").read_bytes(), b"incremental artifact")

    def test_symlinked_target_is_rejected(self):
        target = self.profile.parent
        outside = self.home / "outside"
        target.rename(outside)
        target.symlink_to(outside, target_is_directory=True)
        self.cli("trim-incremental", self.workspace, ok=False)
        self.assertTrue((outside / "debug/incremental/cache").exists())

    def test_symlinked_profile_is_rejected(self):
        outside = self.home / "outside"
        self.profile.rename(outside)
        self.profile.symlink_to(outside, target_is_directory=True)
        self.cli("trim-incremental", self.workspace, ok=False)
        self.assertTrue((outside / "incremental/cache").exists())

    def test_invalid_cache_tag_is_rejected(self):
        (self.profile.parent / "CACHEDIR.TAG").write_text("not a cache")
        self.cli("trim-incremental", self.workspace, ok=False)
        self.assertTrue((self.profile / "incremental/cache").exists())

    def test_retirement_is_one_shot_and_preserves_source_and_lock(self):
        inode = (self.profile / ".cargo-lock").stat().st_ino
        self.cli("retire", self.workspace)
        self.cli("run")
        self.assertFalse((self.profile / "binary").exists())
        self.assertEqual((self.profile / ".cargo-lock").stat().st_ino, inode)
        self.assertEqual((self.workspace / "source.txt").read_text(), "precious source")
        (self.profile / "binary").write_text("rebuilt")
        self.cli("run")
        self.assertEqual((self.profile / "binary").read_text(), "rebuilt")
        self.assertEqual(json.loads((self.state / "retired.json").read_text()), {})

    def test_changed_output_revokes_retirement(self):
        self.cli("retire", self.workspace)
        (self.profile / "binary").write_text("new output")
        result = self.cli("run", ok=False)
        self.assertIn("approval revoked", result.stdout)
        self.assertEqual((self.profile / "binary").read_text(), "new output")
        self.assertEqual(json.loads((self.state / "retired.json").read_text()), {})
        self.cli("run")
        self.assertEqual((self.profile / "binary").read_text(), "new output")

    def test_replaced_target_identity_revokes_retirement(self):
        self.cli("retire", self.workspace)
        old = self.workspace / "old-target"
        self.profile.parent.rename(old)
        import shutil
        shutil.copytree(old, self.profile.parent)
        self.cli("run", ok=False)
        self.assertTrue((self.profile / "binary").exists())

    def test_cancel_preserves_approved_output(self):
        self.cli("retire", self.workspace)
        self.cli("cancel", self.workspace)
        self.cli("run")
        self.assertTrue((self.profile / "binary").exists())

    def test_history_is_bounded_and_status_reports_scan(self):
        self.state.mkdir(parents=True)
        (self.state / "history.json").write_text(json.dumps([{"at": n} for n in range(720)]))
        self.cli("run")
        history = json.loads((self.state / "history.json").read_text())
        self.assertEqual(len(history), 720)
        self.assertEqual(history[0], {"at": 1})
        self.assertGreater(history[-1]["free"], 0)
        result = self.cli("status")
        self.assertIn(str(self.workspace), result.stdout)
        self.assertIn("Pending retirement approvals: 0", result.stdout)

    def test_status_remains_available_while_maintenance_holds_lock(self):
        self.state.mkdir(parents=True)
        lock = self.state / "run.lock"
        lock.touch()
        self.holder(lock, lock=True)
        self.cli("status")
        self.cli("retire", self.workspace, ok=False)
        self.assertFalse((self.state / "retired.json").exists())

    def test_alert_uses_free_space_after_slow_scan(self):
        usage = SimpleNamespace(free=guard.CRITICAL - 1, used=0, total=guard.WARNING * 2)

        def recovered_scan(home):
            usage.free = guard.WARNING
            return {"at": 0, "sizes": {}, "warnings": ""}

        with patch.object(guard.shutil, "disk_usage", return_value=usage), \
             patch.object(guard, "scan", side_effect=recovered_scan), \
             patch.object(guard, "notify") as notice:
            self.assertEqual(guard.run(self.home, self.state, send_notification=True), 0)
        notice.assert_not_called()
        report = json.loads((self.state / "status.json").read_text())
        self.assertEqual(report["level"], "ok")
        self.assertEqual(report["free"], guard.WARNING)

    def test_free_space_threshold_boundaries(self):
        for free, expected in ((guard.CRITICAL - 1, "critical"),
                               (guard.CRITICAL, "warning"),
                               (guard.WARNING - 1, "warning"),
                               (guard.WARNING, "ok")):
            with self.subTest(free=free), patch.object(
                guard.shutil, "disk_usage", return_value=SimpleNamespace(free=free, used=0, total=free)
            ):
                self.assertEqual(guard.snapshot(self.home)["level"], expected)


if __name__ == "__main__":
    unittest.main()
