---
name: handoff
description: Generate a 6-10 sentence session-handoff prompt to paste into a fresh Claude Code session after clearing context, plus a short re-read list and a stored decision memory. Usage - /handoff [optional bias text]
---

# Handoff

Produce a compact session-handoff prompt so the user can clear context and start a fresh session without losing thread. The output is meant to be pasted into the new session as the first user turn — the new session has zero prior context, so the prompt has to be self-contained.

## Usage

- `/handoff` — summarize the current session evenly.
- `/handoff <bias text>` — let the bias text steer emphasis (e.g. `/handoff focus on the API redesign, skip the debugging tangent`). Weight the summary toward the focus area and drop threads the user flagged as noise. Honor this aggressively — don't slip excluded threads back in out of completeness instinct.

## What to cover, in order

Write the prose for a cold reader who has seen none of this conversation. Cover, in this order:

1. Working directory + repo (absolute path).
2. The session goal in one sentence.
3. Key decisions made and briefly *why* — reasoning, not enumeration. Include only decisions the new session needs to avoid re-litigating.
4. Current state: what's committed, what's uncommitted on disk, what's in-flight. Check `jj log -r @` or `git status` rather than guessing. Be specific about file paths and function names.
5. The immediate next step.
6. Open questions or gotchas the new session must know (bugs you noticed, branches you left unclean, constraints the user flagged).

Respect the tone conventions in `~/.claude/CLAUDE.md`: direct, no throat-clearing, no hedging, no sycophancy. Respect the privacy rule — technical detail only, no personal info.

## Output format

Print exactly this shape, and nothing else before it (no preamble, no "Here's your handoff"):

````
```
<6–10 sentence prose paragraph covering the checklist above, in order>
```

**Re-read first:**
- path/to/file1
- path/to/file2
- path/to/fileN
````

The triple-backtick block is the copy-paste payload. The `**Re-read first:**` list lives outside the block so paths stay clickable in the terminal, and it tells the new session what to load before taking any action.

Keep the prose between 6 and 10 sentences. If in doubt, cut — density beats completeness. The re-read list should be 2–6 entries; include only files that materially ground the new session (the file being edited, the spec driving the work, a `CLAUDE.md` with project-specific constraints). Not a changelog of everything touched.

## Memory store

After printing, call `mcp__memory__store_memory`:

- `content`: the full prose paragraph (exclude the bullet list — the paths are derivable from the prose).
- `memory_type`: `"decision"`.
- `tags`: `[<project_name>, "handoff", "session-link"]`, where `<project_name>` is derived from the working directory per `CLAUDE.md`'s memory-service rule (e.g. `/Users/will.mitchell/code/openclaw` → `"openclaw"`). If the cwd is `~/.claude` or otherwise not a project, use `"claude-config"`.

Then print one confirmation line below the output:

```
Stored handoff memory tagged: <project>, handoff, session-link
```

If `mcp__memory__store_memory` fails, print the error on one line and move on — the copy-paste prose is the primary channel; the memory is a backup.

## On the receiving side

When a future session receives a pasted handoff, the `**Re-read first:**` list acts as an implicit instruction to load those files before acting. The prose is self-contained, so no bootstrapping skill is needed on the new session — pasting is the whole handoff.

## Pitfalls

1. **Don't over-abstract.** "We worked on auth stuff" is worse than no handoff. Use concrete file paths, function names, and state. If the new session can't act on the prose, it's too vague.
2. **Lead with the goal.** Everything else is noise until the new session knows what's being accomplished.
3. **`Re-read first` is not `everything touched`.** Pick the 2–6 files that anchor the mental model, not every file in the diff.
4. **Check real state, don't guess.** Run `jj log -r @` or `git status` before describing what's committed vs. uncommitted. Guessed state is worse than omitted state.
5. **No meta-commentary.** Don't narrate ("I'll now generate the handoff…"). Emit the code block directly.
