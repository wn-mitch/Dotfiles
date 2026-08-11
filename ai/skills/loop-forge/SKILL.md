---
name: loop-forge
description: Interview a raw request or end-state into a fully-specified, adversarially-verified loop specification (in the spirit of the OpenAI Cycle-Double-Cover proof prompt), then render it as a runnable Claude Code plan (/goal + Workflow). Use when someone hands you a vague goal ("solve X", "make Y reliable", "research Z") and wants a rigorous, self-driving loop instead of a one-shot answer. Usage - /loop-forge <request>
---

# loop-forge

Turn a raw goal into a **loop specification**: a self-contained plan a loop can run against without a human in the inner cycle. The output has the depth of the OpenAI Cycle-Double-Cover (CDC) proof prompt — a hard adversarially-judged stop condition, an explicit list of what does *not* count as done, a concrete domain failure-mode checklist, a diverse discovery portfolio, a persistence registry, an isolation/concurrency budget, and anti-termination discipline.

The skill does this by **interviewing** the user one dimension at a time, deepening its own understanding of the loop as the design proceeds. It **plans**; it does not run the loop.

The whole method rests on one idea from the Loop Engineering playbook: **generation is cheap, judgment is scarce.** A loop's floor is its evaluator. So this skill spends most of its effort forcing precision on the two hardest things to specify — *what counts as done* and *how a separate skeptic proves a candidate wrong*.

## Usage

- `/loop-forge <request>` — forge a loop spec from the request or end-state.
- `/loop-forge` — no request given: ask the user for the goal in one sentence first, then proceed.
- `/loop-forge <request> — <bias>` — trailing bias text steers emphasis (e.g. "keep it cheap", "I care most about the verifier", "this is research, not code").

## Before you start

Read `reference/framework.md` once (the playbook cheat-sheet + the worked "CDC prompt as a loop" mapping) so you reason from the five moves, the generator/evaluator split, and the five anti-patterns — not from vibes. Load `reference/dimensions.md` when you enter the interview and `reference/spec-template.md` when you synthesize.

## Flow

### Phase 1 — Intake & classify

1. Read the request. State it back in one sentence.
2. Classify the **archetype**, because it changes how the stop condition and evaluator are built:
   - **Convergent** — a unique, checkable answer exists; done is pass/fail. Proof, bug fix, migration, "make all tests green", "eliminate the flake". Evaluator is a *verifier* (does the candidate survive the checklist?).
   - **Open / generative** — best-effort artifact, no single right answer. Research brief, design, audit, synthesis. Evaluator is a *rubric judge* + a *completeness critic* ("what's missing — a modality not run, a claim unverified?").
   - Say which one, and why. If it is genuinely a hybrid, name both and note which parts are convergent.
3. Note which of the 8 dimensions the request *already* answers — you will not re-ask those; you will confirm them.

### Phase 2 — Interview, one dimension at a time

Walk the 8 dimensions in `reference/dimensions.md` in order. For **each** dimension:

1. **Restate the running synthesis.** Open with a tight "**Current understanding of the loop**" block — the spec as it stands so far (objective, stop condition, what-doesn't-count, verifier, portfolio, etc., to the extent known). This is the load-bearing behavior: the user is designing *with* you and wants to watch the loop take shape and correct it mid-flight. Keep it to a few lines that changed — do not reprint the whole thing verbatim every turn.
2. **Propose a smart default** for this dimension, derived from the request and prior answers — not a blank prompt. Guided defaults, soft override: the user accepts, edits, or replaces.
3. **Ask.** Use `AskUserQuestion` when the choice is bounded (pre-fill options from your default). Use open prose when the dimension needs discussion or a freeform artifact (e.g. enumerating domain failure modes). One dimension per turn.
4. **Adapt.** Let each answer reshape later questions and surface tensions out loud ("you asked for 64 agents but also a hard 200k-token cap — those fight; which wins?"). If an answer makes a later dimension moot or forces a rewrite of an earlier one, say so and adjust.

Skip a dimension **only** when the request already fully pins it — and say "dimension N (isolation) is already settled by X, confirming and moving on." Never silently drop one.

Dimensions 3 (what-doesn't-count) and 4 (adversarial audit checklist) are the crown jewels — they are what a naive request omits and what stops a loop from nodding at itself. Spend real effort there; do not accept "the usual checks."

### Phase 3 — Synthesize & self-audit

1. Build the spec from `reference/spec-template.md`: the **prose core** (portable to any agent) followed by the **Claude Code rendering** (`/goal` line + `Workflow` skeleton + worktree policy).
2. Run the self-audit below. Fix or flag every failure *before* presenting.
3. Present the spec + scaffold. Do **not** launch it. Close with one line: how to run it (`/goal …` or `Workflow({script})`) and the single riskiest assumption baked into the spec.

## Self-audit — the skill must not become a Nodding loop

Before emitting, adversarially check your own output. An agent grading its own work praises it; catch that here:

- **Stop condition checkable by a fresh model?** If a cold evaluator with no memory of this conversation could not decide pass/fail from the stated condition, it is not done — rewrite it concretely or push the user for the missing criterion. Reject "make it good", "when it's solid", "sufficiently robust".
- **Verification is not self-grading.** The evaluator must be a *separate* agent (ideally a different model), default to reject, and *act* (run the test, open the page, re-derive the step) rather than read. If the spec has the generator judging itself, that is the Nodding loop — fix it.
- **Equivalent-strength lemma trap.** If the stop condition is secretly as hard as the whole task (the CDC "reduce to a lemma equivalent to the conjecture" move), flag it: the loop will report a false finish. Name the hollow reduction explicitly.
- **Anti-conditions non-empty (convergent tasks).** A convergent loop with no "does not count" list will accept the first plausible near-miss. If dimension 3 is empty, go back and fill it.
- **Caps are bounded by construction.** Every loop, table, and broadcast the spec creates must have a ceiling (token/round budget, agent count, retry cap). No unbounded growth — an idle bug must not burn the whole quota.

## Restraint

- Plan only. Never auto-launch `Workflow` or set a `/goal` — present the scaffold and stop.
- Keep the running synthesis tight. It is a diff of what changed, not a reprint.
- One dimension per turn; do not batch the interview into a single wall of questions. The one-at-a-time cadence is the point.
- Match the tone conventions in `~/.claude/CLAUDE.md`: direct, no throat-clearing, no hedging. If the user's goal is under-specified in a way you cannot paper over, say so plainly and ask.
