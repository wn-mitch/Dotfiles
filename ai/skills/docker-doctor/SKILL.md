---
name: docker-doctor
description: Diagnose and fix Docker Desktop on macOS when it won't boot, `docker` commands hang, or containers won't come up — orphaned backend process with a dead socket, stuck VM, or a daemon that's simply not running. Use when the user says "docker isn't booting/working/starting", "can't connect to the Docker daemon", or a `just run`/`docker compose up` step hangs on a Docker connection error.
---

# Docker Doctor

Diagnose macOS Docker Desktop failures by reading actual process/log state before acting, then apply the narrowest fix that matches what's observed. Don't reach for a full reset until cheaper fixes are ruled out.

## Step 1: Confirm the failure and its shape

```
docker info
docker ps -a
ps aux | grep -i docker | grep -v grep
```

Three distinct failure shapes, distinguished by what `ps aux` shows:

1. **Nothing running at all** (`Docker.app`, `com.docker.backend` both absent) — Docker Desktop was quit or never started. Skip to Step 3 (launch).
2. **Orphaned backend, dead socket** — `com.docker.backend` is running but there's no `Docker Desktop` / GUI process, and `docker info` fails with "Cannot connect to the Docker daemon at unix:///.../docker.sock". This is a crashed frontend that left the backend process alive but unreachable. Go to Step 2 to confirm, then Step 3 to fix.
3. **Everything's running but commands hang or error** — VM is stuck starting, out of disk, or resource-starved. Go to "Stuck VM / resource exhaustion" below.

## Step 2: Confirm staleness (shape 2)

Compare the backend log's last timestamp against wall-clock `uptime` — a process that's alive but hasn't logged in hours/days confirms it's orphaned, not just slow to respond:

```
tail -50 ~/Library/Containers/com.docker.docker/Data/log/host/com.docker.backend.log
uptime
```

If the last log line is stale (minutes+ old) while the process is still resident, it's orphaned — don't wait longer for it to recover.

## Step 3: Kill the orphan and relaunch cleanly

```
kill -9 <com.docker.backend PID>          # SIGTERM often doesn't land on a hung backend; go straight to -9
rm -f ~/.docker/run/docker.sock            # clear the dead socket so a new daemon can bind cleanly
open -a Docker                             # relaunch the GUI app, which respawns the backend properly
```

Don't `kill` `com.docker.vmnetd` (the root-owned privileged helper) — it's a separate long-lived system helper, not part of the per-session backend, and doesn't need restarting for this failure mode.

If shape 1 (nothing running), skip straight to `open -a Docker`.

## Step 4: Poll for the daemon, bounded

Docker Desktop's VM typically takes 10–60s to come up. Poll with a capped loop rather than a long blind sleep:

```bash
for i in $(seq 1 30); do
  docker info >/dev/null 2>&1 && echo "up after ~$((i*3))s" && break
  sleep 3
done
docker info | head -5
```

If it's still down after ~90s, treat it as the "stuck VM" case below rather than keep polling.

## Step 5: Verify the project's containers came back

Docker Desktop auto-restarts containers that were running before the crash. Confirm they're actually up and healthy, don't just confirm the daemon answers:

```
docker ps -a
```

If a project defines `docker-compose.yaml`/`compose.yaml`, cross-check the expected services are present and their `STATUS` isn't `Restarting` or `Exited`. If a needed container is missing entirely, bring it up explicitly (e.g. this repo's `just` targets, or `docker compose up -d`) rather than assuming Docker Desktop restored everything.

## Stuck VM / resource exhaustion (shape 3)

If the daemon answers but containers won't start, or Docker Desktop's spinner never resolves:

- Check disk space — the VM disk image fills up silently: `df -h` on the host, and `docker system df` once the daemon responds. `docker system prune` (ask before running — it deletes unused images/volumes/build cache) if space is the culprit.
- Check for port conflicts if a specific container fails: `lsof -iTCP -sTCP:LISTEN -P | grep <port>`.
- Read the full backend log for the actual VM error rather than guessing: `tail -200 ~/Library/Containers/com.docker.docker/Data/log/host/com.docker.backend.log`.
- Last resort, and only with the user's explicit go-ahead (it wipes all containers/images/volumes): Docker Desktop menu → Troubleshoot → "Reset to factory defaults."

## Pitfalls

1. **Don't jump to a factory reset.** The orphaned-backend case (shape 2) is common and fixed by a kill + relaunch in under two minutes — resetting destroys all local images/volumes for no reason.
2. **Don't just retry `docker info` in a loop forever.** Cap it (~90s); past that, something else is wrong and needs the log.
3. **Verify containers, don't just verify the daemon.** A responding daemon after a crash doesn't guarantee every container actually restarted — check `docker ps -a` against what the project expects.
4. **SIGTERM may not land on a hung backend.** Go straight to `kill -9` for the orphaned-process case — this is a diagnosed-dead process, not one you're asking to shut down gracefully.
