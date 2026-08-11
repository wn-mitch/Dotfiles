---
name: patch-papercuts
description: Turn every actionable entry in the current repository's PAPERCUTS.md into a verified, durable prevention. Use when asked to patch, fix, work through, resolve, prevent recurrence of, or clean up papercuts.
---

# Patch Papercuts

Treat `PAPERCUTS.md` as a queue of engineering debt, not a retrospective. Resolve each actionable entry at its source and add the strongest practical guard that prevents the same failure from returning.

## Activation

Use this skill when the user asks to work through a repository's papercuts, eliminate recurring friction, or make issues in `PAPERCUTS.md` non-recurrent.

## Procedure

1. **Establish the queue.** Confirm the current directory is a `jj` repository, then read the repository-root `PAPERCUTS.md` in full. If the file is absent or contains no actionable entries, state that plainly and stop. Do not invent papercuts.
2. **Triage by root cause.** Group duplicate reports and investigate the actual command, configuration, source, or external dependency responsible. Use entries only as leads; reproduce or otherwise verify the underlying failure before changing code. Leave user work unrelated to the papercut untouched.
3. **Choose a prevention that fails early.** Fix the root cause, then encode the guard at the narrowest durable layer:
   - deterministic code defect → regression or integration test;
   - invalid project state or generated artifact → validation in the existing build/test/check path;
   - unsafe invocation or missing setup → executable wrapper, checked configuration, or actionable preflight check;
   - lintable pattern → existing linter/static-analysis rule;
   - transient external dependency → explicit failure with diagnosis and a reliable retry/recovery path, never a silent fallback.
   Documentation alone is insufficient when a test, check, or programmatic guard is feasible.
4. **Implement a clean cutover.** Reuse existing project conventions. Update all callers and remove the faulty path rather than adding a bypass. Do not weaken checks, hide errors, add blanket retries, or merely suppress the reported symptom.
5. **Prove the guard.** Re-run the original failure scenario or a faithful reproduction and the relevant project test/check. For every new guard, demonstrate the plausible regression it blocks. Do not mark an entry resolved based only on a successful build.
6. **Close the queue transparently.** Preserve the original reports. Add a concise `Resolved` annotation directly beneath each fixed entry with the root cause, prevention, and verification command/test. For merged duplicates, annotate each entry with the shared resolution. Keep unresolved entries intact and state their concrete blocker; do not claim recurrence is prevented without a guard.

## Triage Rules

- Resolve all actionable entries present when the skill begins. Ask only when an entry has a real product or operational tradeoff that repository evidence cannot settle.
- Distinguish observations from fixes: a report such as “command was unclear” is not resolved until the command either becomes self-explanatory or fails with an actionable message.
- Prefer one systemic fix over multiple per-call-site patches.
- Do not use `papercut` to record resolution metadata: it only appends a new friction report. Edit the existing `PAPERCUTS.md` entry instead.
- A papercut caused by an external service is resolved only when the repository gives a deterministic, diagnosable response or recovery path; it is not resolved merely because the service later succeeds.
- If a report is obsolete, mark it `Resolved — obsolete` with evidence that the original condition no longer exists.

## Completion Report

Report only:

- resolved entries and their prevention mechanism;
- entries blocked by a specific missing decision or dependency;
- exact commands/tests run and their observed result.

Never promise absolute prevention where the environment or a third-party system remains uncontrolled. State the guard's enforced boundary precisely.
