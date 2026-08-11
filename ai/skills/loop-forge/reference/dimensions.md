# The 8 interview dimensions

Walk these in order, one per turn. Each entry gives: **what it is · loop element · the question · default heuristics · anti-pattern prevented.** The goal for each is a concrete, written artifact — a sentence, a list, a number — not a vibe. Push until the answer would let a stranger run the loop.

Reminder on cadence: open every turn with the running "Current understanding of the loop" diff, propose a default derived from the request + prior answers, then ask. Adapt downstream dimensions to what you learn.

---

## 1. Archetype & artifact

- **What:** Is this **convergent** (unique checkable answer; done is pass/fail — proof, bug fix, migration, "make tests green") or **open/generative** (best-effort artifact; no single right answer — research, design, audit)? And what *exactly* is the returned artifact?
- **Loop element:** Sets the whole evaluator design and the shape of the stop condition.
- **Ask:** "Is there a single correct end-state a checker could verify, or is this a best-effort artifact judged by quality? And concretely, what does the loop hand back — a proof document, a passing test suite, a written brief, a merged PR?"
- **Defaults:** Infer from verbs. "Prove / fix / eliminate / migrate / make X pass" → convergent. "Research / explore / design / audit / recommend" → open. Hybrids exist (a design *with* a correctness-checkable core) — name both.
- **Prevents:** A mismatched evaluator — a rubric judge on a task that needed a hard verifier, or vice versa.

## 2. Stop condition (positive)

- **What:** Exactly what counts as done, phrased so a **fresh model with no memory of the design conversation** can decide pass/fail.
- **Loop element:** `/goal` + Verification. This is the loop's floor.
- **Ask:** "Complete this sentence so a cold checker could grade it: *the loop is done when ______.* Convergent → a condition (tests pass, proof survives audit). Open → a rubric bar (every claim sourced, every modality run, N independent reviewers score ≥ X)."
- **Defaults:** Convergent: bind to a real check — `cargo test && cargo build` green, the repro no longer reproduces across K seeds, the proof survives the dimension-4 checklist. Open: a completeness bar + a rubric threshold judged by a fresh panel.
- **Prevents:** The Nodding loop's root cause — a loop that "finishes" because the doer decided it did. If a cold model can't grade it, it isn't a stop condition.

## 3. Anti-conditions — what does NOT count as done

- **What:** The explicit exclusion list. The single most distinctive part of the CDC prompt: "partial progress does not count unless it implies exactly the resolution … special-class proofs, covers with edges covered other than twice, bounded-length variants, reductions to another unproved conjecture, computational verification through a fixed size … are insufficient."
- **Loop element:** Guards the Nodding loop; pre-bans hollow, partial, and circular finishes.
- **Ask:** "What are the tempting near-misses the loop might try to pass off as a win? A solution for the easy special case; a fix that only handles the happy path; a reduction to another unsolved problem; passing a weakened version of the check; 'works on my machine.' List the ones that would make you say 'that's not actually done.'"
- **Defaults:** Convergent: reject special-case-only, weakened-check, happy-path-only, and reduction-to-equivalent-difficulty. Software: reject "test deleted/skipped instead of fixed", "assertion loosened", "mocked the thing under test." Open: reject "restated the question", "single-source claim", "modality skipped."
- **Prevents:** Nodding loop / false finish. For a convergent task this list must be **non-empty** — the self-audit enforces it.

## 4. Adversarial audit checklist

- **What:** The concrete, **domain-specific** failure modes a wrong-but-plausible candidate exhibits — the things a separate skeptic actively checks. CDC: exact-two multiplicity, repeated-edge trails masquerading as cycles, parallel-edge 2-cycles, disconnected graphs, cutvertices, bridges introduced by reductions, circular use of an equivalent statement.
- **Loop element:** The crown-jewel Verification move + generator/evaluator separation. The verifier is a *different* agent (ideally different model), defaults to **reject**, and **acts** (runs it) rather than reads.
- **Ask:** "If a candidate answer were subtly wrong but looked right, *how* would it be wrong? Enumerate the specific traps — the edge cases, the invariant it might violate, the boundary it might skip, the way it might cheat the check. This list becomes the verifier's script." Draw them out; do not accept "the usual checks."
- **Defaults:** Seed from the domain and make the user extend it. Proofs → boundary/degenerate cases, circular reasoning, unproven sub-lemmas, quantifier slips. Software → race under real concurrency, order-dependence, real vs mocked I/O, error paths, off-by-one at bounds, retries masking a bug. Data/research → unverified claim, stale source, cherry-picked sample, base-rate error. Always add: **"does the candidate secretly assume the conclusion?"**
- **Prevents:** Verification debt and the plausible-but-wrong finding surviving. Pair with adversarial voting (N skeptics, kill on majority-refute) when the cost of a false pass is high.

## 5. Discovery portfolio

- **What:** The diverse set of approaches/angles to seed, plus the **independence discipline** that keeps them from collapsing into one attractive-but-incomplete reduction. CDC: "genuinely diverse portfolio … do not tell most agents the currently favored approach … redirect some toward underexplored formulations."
- **Loop element:** Discovery move.
- **Ask:** "What are the substantially *different* angles of attack? (Not rewordings of one idea — genuinely different formulations, invariants, decompositions, tools.) And should early explorers stay blind to each other so they don't all converge?"
- **Defaults:** Propose 4–8 distinct families spanning the solution space; instruct early rounds to run **independently** (don't broadcast the favored route); maintain the registry (dimension 6); redirect agents off over-crowded families. For a mundane task this can be small (a few finders); for a hard/open one, a broad panel with diverse lenses.
- **Prevents:** Blind loop, and premature convergence to an elegant dead-end reduction.

## 6. Persistence / registry

- **What:** The state that must survive rounds and context-clears: the approach-family registry, blocked-route marks, partial results, what's been ruled out, findings-so-far.
- **Loop element:** Persistence move / Memory part.
- **Ask:** "Across many rounds, what must the loop remember so it doesn't repeat itself or forget a dead end? What's the schema — a registry of approaches with status (open / blocked / promising), a findings list, a ruled-out set?"
- **Defaults:** A state file (markdown/JSON) with: approach registry (family → status → why-blocked), confirmed findings, ruled-out space, open questions. **Dedup against the full 'seen' set, not just against confirmed findings** — else rejected candidates reappear every round and the loop never converges.
- **Prevents:** Amnesiac loop; no-cumulative-progress; re-treading blocked routes.

## 7. Isolation & concurrency

- **What:** How many workers run at once, whether they **mutate shared state** (→ needs worktrees), and how work is handed off. CDC: "up to 64 concurrent agents … no fixed 'N agents for strategy X' … manage dynamically."
- **Loop element:** Handoff move / Worktrees & Sub-agents.
- **Ask:** "How much parallelism — a handful or dozens? Do workers edit files (needing isolated worktrees) or just read and report? Fixed assignment or dynamic reallocation as routes prove out?"
- **Defaults:** Read-only explorers → no worktree, high fan-out fine. File-mutating agents in parallel → one `--worktree` each (isolation is mandatory, not optional). Prefer dynamic allocation over fixed quotas. Concurrency capped by the executor (Workflow caps at ~min(16, cores−2)); size the *logical* budget and note the real cap.
- **Prevents:** Tangled loop (parallel edits colliding on shared state).

## 8. Discipline & guardrails

- **What:** Three things bundled: (a) **anti-termination** — effort floor ("spend N before returning"), reopen rules ("reopen a blocked route only on a genuinely new mechanism"), and the strict **return contract** ("return ONLY when …; do NOT return a reduction / partial / isolated lemma / best-effort summary"); (b) the **cost cap** — token/round/retry budget, bounded by construction; (c) the **human checkpoint** — the one open door where the loop pauses for a human.
- **Loop element:** Guards cognitive surrender + token blowout; the First-Loop Checklist's token-cap and human-review rows.
- **Ask:** "How hard should it try before giving up, and what may it absolutely NOT hand back as if done? What's the spend ceiling (tokens / rounds / retries) that stops an idle bug burning the night? And where does a human get to look — auto-merge, or pause-for-review?"
- **Defaults:** Convergent hard problems → high effort floor + strict return contract + reopen-only-on-new-mechanism. Always set a concrete budget cap (e.g. rounds ≤ R, or `budget.remaining()` guard) — never unbounded. Default the human checkpoint to **present, don't auto-apply** unless the user explicitly wants full autonomy.
- **Prevents:** Cognitive surrender (loop stops meaning anything), token blowout (unbounded spend), and premature/false returns.
