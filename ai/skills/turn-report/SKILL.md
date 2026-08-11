---
name: turn-report
description: Write a turn report to a temp .md file the user reads instead of chat. Use when the user asks for a "turn report", a "tmp .md"/"temp md" report, "draft the turn report", "put this into a tmp .md report", or otherwise wants a turn's work summarized into a file. Usage - /turn-report [scope or bias text]
---

# Turn report

A turn report is the durable record of a turn: what changed, what was proven, what is unfinished, what needs the user's decision. The user reads it in an editor — often after clearing context — to evaluate progress and aim the next turn. It is a file, not a chat message.

Deliverable: one markdown file under `/tmp`, plus a single confirmation line. Nothing else.

## Pick the path

- Reuse the project's established report if one exists: `ls /tmp/*-turn-report*.md` first. `/tmp/tricky-turn-report.md` and `/tmp/population-ethics-turn-report.md` are live examples — for those projects that file is the target.
- Otherwise `/tmp/<project>-turn-report.md`, where `<project>` is the repository directory name (`~/tricky` → `tricky`).
- Narrow or topic-scoped asks take a topic-qualified name instead of the project's single slot: `/tmp/packed-forest-turn-report.md`, `/tmp/attempt-3-formation-turn-report.md`, `/tmp/tricky-wave-06-report.md`.
- Multi-turn asks name the span: `/tmp/tricky-two-turn-report.md`.

Do not invent a fresh variant of the name each turn — the user tracks these paths across sessions. If a suitable path already exists, use it.

## Rotate before overwrite

The temp path is a single slot and the outgoing report is still evidence. If the target exists, archive it first:

```sh
cp /tmp/tricky-turn-report.md /tmp/tricky-turn-report.before-<outgoing-topic>.md
```

`<outgoing-topic>` describes the report being archived, not the new one (`...before-omp-routing-cleanup.md`, `...before-knuckle-causal-02.md`). Then write the new report to the base path. Standing user convention: history is preserved rather than clobbered.

## Gather the evidence before writing

Every number in the report must be traceable to a command run this turn or an artifact on disk.

- Revision state: `jj log -r @`, `jj st`, `jj diff --stat` — change ids, committed vs uncommitted, pushed vs local. Never raw git.
- Verification actually run this turn, with its real result. A gate that did not run is reported as not run; that is a finding, not an omission.
- Live processes and workers: `hub jobs`, `hub ps` — subagents still running, background jobs, other sessions' workspaces.
- In-repo artifacts worth linking (`.tricky/reports/…`, `docs/results/…`). Link them rather than restating what is already written down.

## Shape

Drop a section only when it is genuinely empty. **Not finished** is never dropped.

1. Title: `# <Project> turn report: <topic>`, or `# Turn report: <topic>` when the turn is project-agnostic.
2. **Result** — headline verdict with exact numbers and the value it replaced (`5014 → 14009`, `frontier 214 → exact through t288`). Include the project's status token if it uses one (`STILL_PRODUCT_CAMERA_WITH_NATIVE_COMPONENTS`).
3. **Delivered / what changed** — files, symbols, commits with ids; local vs pushed.
4. **Evidence and tests** — what ran and passed; new tests only where they fail on the pre-change code.
5. **Limits that remain true** — scope boundaries, declared-not-simulated inputs, claims that are replay-only, hypothesis, or deliberate product difference.
6. **Not finished / blocked** — in-flight work, the gate that had not passed, the decision the user owes. This is what the user is reading for.
7. **Next step / open questions.**
8. **Process cleanup** — subagents killed or still live, background jobs, other sessions' worktrees untouched.

Length scales with the turn: ~20 lines for a small turn, a few hundred for a wave. Density over completeness — but never trade away the numbers or the unfinished section.

## Honesty rules

- No estimates ("roughly", "about"). Exact counts, or "not measured".
- Keep observation, inference, and decision separate; keep native evidence, product hypothesis, and deliberate product difference labeled as such.
- State failures and regressions as plainly as successes. A gate still red is in the report as red.
- Report state and consequence, not your journey. No "first I tried X, then Y". Process detail earns its place only where it changes what the user must do next (unfinished gate, live worker, parked decision).
- No personal information.

## Scope

Honor the requested boundary — `since phase 4`, `since my last interactions`, `the last two turns`, `/turn-report focus on the API redesign`. When the earlier content is not in context, read the previous report at the temp path (and its rotated copies) to establish the boundary; do not silently narrow the scope to the current turn, and do not re-derive what a prior report already records.

## Finish

- If work is in flight when the ask arrives, stop at a safe point and record the in-flight state (what is running, what is mid-edit) rather than starting anything new.
- Write the file with the `write` tool, then emit exactly one line and nothing else:

```
Wrote the turn report to `/tmp/<name>.md` (N lines).
```

- Do not paste the report into chat; the user reads the file. Print the contents only when explicitly asked to see it.
- The confirmation is the last visible output of the turn.

## Pitfalls

1. **Chat-only summary.** "Here's the turn report:" followed by prose is not the deliverable. The ask is a file.
2. **Clobbering the previous report.** Rotate first, always.
3. **Invented verification.** "Tests pass" without a run this turn is fabrication. Say what ran, or say it did not run.
4. **A new filename every turn.** Reuse the project's path; the user tracks these across sessions.
5. **Worker diary instead of progress.** Per-agent narration is not progress. The user wants what changed, what is proven, what remains.
6. **Burying the unfinished part.** A clean "done" that hides a red gate or an in-flight worker is the exact failure this report exists to prevent.
7. **Narrating the report instead of writing it.** No "Let me draft the report now." Write it.
