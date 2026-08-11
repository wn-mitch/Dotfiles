# Output template — the forged loop specification

Emit two parts: a **prose core** (portable to any agent/toolchain) and a **Claude Code rendering** (runnable here). Fill every section from the interview; do not leave a heading with a placeholder — if a dimension was intentionally minimal, say so in one line.

---

## Part A — Prose core (portable)

Render as a self-contained spec a fresh agent could execute with no other context. Shape:

```
# Loop spec: <short title>

## Objective
<One sentence: exactly what the loop achieves, with the artifact named and any
terms pinned precisely enough that a cold reader knows what is claimed.>

## Stop condition
<The done-check, phrased so a FRESH model can grade pass/fail. Convergent: a
verifiable condition. Open: a rubric bar + completeness bar.>

## Does NOT count as done
<The exclusion list from dimension 3. Near-misses, hollow reductions, weakened
checks, happy-path-only, restated-question. Non-empty for convergent tasks.>

## Adversarial audit
<The domain failure-mode checklist from dimension 4 — the exact traps a separate
skeptic checks, in order. State that the verifier is a DIFFERENT agent, defaults
to REJECT, and ACTS (runs/opens/re-derives) rather than reads. PASS only if every
check holds; otherwise REJECT + list each reason.>

## Discovery portfolio
<The diverse approach families to seed + the independence discipline (early rounds
run blind to the favored route; redirect off crowded families).>

## Persistence
<The state that survives rounds: registry (family → status → why), findings,
ruled-out set. Note: dedup against the full 'seen' set, not just confirmed.>

## Concurrency & isolation
<Worker budget; worktree policy (isolated dir per file-mutating agent); dynamic
vs fixed allocation.>

## Discipline
<Effort floor; reopen rules; cost cap (tokens/rounds/retries — bounded); the human
checkpoint (where it pauses for a person).>

## Return contract
<"Return ONLY when <stop condition> and it survives the adversarial audit. Do NOT
return a reduction, partial result, isolated missing lemma, best-effort summary,
or a candidate without a complete verification. If no candidate survives, report
the strongest rigorously-checked derivation and its exact remaining gap." — adapt
the negatives to this task.>
```

---

## Part B — Claude Code rendering (runnable here)

Append the concrete binding. Three pieces.

### B1 — The `/goal` stop line

A one-liner the user can run so a **fresh small model** judges completion each turn (maker-checker; the judge is not the doer):

```
/goal <the stop condition, phrased as a checkable predicate — e.g. "cargo test
and cargo build pass, the flaky repro no longer reproduces across 50 seeds, and
no test was skipped or loosened to get there">
```

### B2 — The `Workflow` skeleton

A `Workflow` script wiring the five moves: discovery portfolio → isolated generators → **adversarial verify pipeline** (the dimension-4 checklist as the verifier prompt, a separate skeptic per candidate) → registry persistence → loop-until-stop with a `budget` cost cap. Adapt the constants and prompts to the interview; keep the generator/evaluator split and the caps.

```javascript
export const meta = {
  name: '<slug>-loop',
  description: '<one line>',
  phases: [{ title: 'Discover' }, { title: 'Generate' }, { title: 'Verify' }, { title: 'Synthesize' }],
}

// The dimension-4 checklist becomes the verifier's script.
const AUDIT = [
  // "<failure mode 1 the candidate must not exhibit>",
  // "<failure mode 2>", ...
]
const APPROACHES = [
  // "<approach family 1 — a substantially different angle>",
  // "<approach family 2>", ...
]
const VERDICT = { /* JSON Schema: { survives: boolean, brokenChecks: string[], reasons: string } */ }

const seen = new Set()          // dedup against the FULL seen set, not just confirmed
const confirmed = []
let dry = 0

phase('Discover')
// If the work-list is discoverable, scout it here (list files, read the issue, etc.)

// Loop until K dry rounds OR the budget/round cap trips — never unbounded.
const MAX_ROUNDS = 6
for (let round = 0; round < MAX_ROUNDS && dry < 2; round++) {
  if (budget.total && budget.remaining() < 50_000) { log('budget floor hit'); break }

  // Generate: independent candidates across diverse families (isolation:'worktree' ONLY if they mutate files).
  phase('Generate')
  const candidates = (await parallel(APPROACHES.map(a => () =>
    agent(`Attempt the objective via this approach: ${a}. Return a full candidate.`,
      { phase: 'Generate', /* isolation: 'worktree', */ schema: /* CANDIDATE */ {} })
  ))).filter(Boolean).filter(c => !seen.has(key(c)))
  candidates.forEach(c => seen.add(key(c)))

  if (!candidates.length) { dry++; continue }
  dry = 0

  // Verify: a SEPARATE skeptic per candidate — different model, defaults to reject, ACTS not reads.
  phase('Verify')
  const judged = await parallel(candidates.map(c => () =>
    agent(
      `Adversarially verify this candidate. Default to REJECT. Run/re-derive, do not just read.\n` +
      `Check every item; PASS only if all hold:\n${AUDIT.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\n` +
      `Candidate:\n${JSON.stringify(c)}`,
      { phase: 'Verify', model: /* a different tier than the generator */ 'sonnet', effort: 'high', schema: VERDICT }
    ).then(v => ({ c, v }))
  ))
  confirmed.push(...judged.filter(Boolean).filter(j => j.v?.survives).map(j => j.c))

  log(`round ${round}: ${candidates.length} tried, ${confirmed.length} survived, ${Math.round((budget.remaining?.()||0)/1000)}k left`)
  if (confirmed.length) break   // stop condition met — a candidate survived the full audit
}

phase('Synthesize')
return { confirmed, stopMet: confirmed.length > 0 }

// key(): a stable dedup identity for a candidate (hash its essential content).
function key(c) { return JSON.stringify(c).slice(0, 400) }
```

Notes to carry into the rendering:
- **Generator ≠ evaluator.** Give the verifier a *different* `model` than the generator and instruct it to act. This is the whole point — do not collapse them.
- **Isolation.** Add `isolation: 'worktree'` to generator agents *only* when they mutate files in parallel; it is expensive, so skip it for read-only work.
- **Caps by construction.** The `MAX_ROUNDS` bound and the `budget.remaining()` guard are the token-blowout circuit breakers — keep both; never ship an unbounded loop.
- **Human checkpoint.** The workflow **returns** its result; it does not auto-merge/auto-apply. Present `confirmed` for the user to accept — that is the open door. Only wire auto-apply if the user explicitly asked for full autonomy.
- **Adversarial voting.** When a false pass is expensive, replace the single verifier with N skeptics and require majority-refute to kill (or majority-survive to accept).

### B3 — Worktree note

If generators mutate files: "run each generator in its own `--worktree` (or `isolation: 'worktree'`) so parallel edits don't collide." If read-only: "no worktrees needed."

---

## Closing line (after presenting)

One sentence: how to run it (`/goal …` for run-until-met, or `Workflow({script})` for the full pipeline) and the single riskiest assumption baked into the spec — so the user knows where it is most likely to be wrong.
