# Loop Engineering — framework cheat-sheet

Reason from this. Source: *Loop Engineering: The Anthropic Playbook* (2026). A loop is a system that **discovers, does, verifies, persists, and reschedules** work without a human in the inner cycle. Loop engineering sits one layer above harness engineering: it makes a run repeat itself.

## The five moves of one turn

| Move | What it does | Skipped → anti-pattern |
|------|--------------|------------------------|
| **Discovery** | Find *this turn's* work on its own (read CI, issues, the problem space) — via a skill, not a pasted wall of instructions | Blind loop (a human still decides the work each round) |
| **Handoff** | Hand the task to an isolated worker (a worktree, a sub-agent) | Tangled loop (parallel agents mutate the same state and collide) |
| **Verification** | Swap in *another* agent to say "no" | Nodding loop (self-approved output; accumulates plausible mistakes at machine speed) |
| **Persistence** | Write state *outside* the conversation (a file, a board, a registry) | Amnesiac loop (no cumulative progress; each round restarts from zero) |
| **Scheduling** | Make it a loop — a real trigger, not a human remembering to run it | Manual loop (a script a human runs by hand and then forgets) |

## The six parts that realize the moves

Automations (→ Scheduling), Worktrees (→ Handoff), Sub-agents (→ Verification), Skills (→ Discovery), Connectors/MCP (→ Persistence & Discovery), Memory (→ Persistence).

## The central thesis: judgment is the scarce resource

Generation is nearly free; what stays scarce is judgment — *which output is actually right*. So the hardest and most-skipped move is **Verification**, and it fails in a specific way: **an agent grading its own work praises it.** The context in which code was written is stuffed with the reasons it was written that way, so the author sees its own chain of self-persuasion, not the result.

### Generator / evaluator separation (the fix)

- **Do not** tune a generator to be self-critical — that works poorly; it cannot step outside its own perspective.
- **Do** swap in a separate evaluator with entirely different instructions. Borrowed from GANs: one net writes, one finds faults.
- The evaluator should:
  1. Be a **different agent**, ideally a **different model** — a fresh perspective carries none of the generator's self-persuasion.
  2. **Default to "broken until proven otherwise."** Doubt, not trust.
  3. **Act, not read.** Run the tests, open the page, re-derive the step, inspect the DOM — judge behavior, not intent. "Does it run right", not "does it look right".
  4. Emit **PASS only if every check holds; otherwise REJECT + list each reason.**
- **`/goal`** turns this into a primitive: run until a condition holds, with a *fresh small model* judging whether it holds — the maker-checker principle (whoever enters a large transfer and whoever approves it must differ). Distinct from `/loop`, which merely reruns on an interval.

## The five anti-patterns (one per skipped move)

- **Nodding** (no verification) — most common; the loop has never once said "no" to itself.
- **Amnesiac** (no persistence) — discovers good work, does it, forgets it; each morning starts from the same place.
- **Tangled** (no isolation) — parallel agents edit the same file; the merge is ununtanglable. Fix: one worktree per task.
- **Blind** (no discovery) — the human still spends the morning deciding what the loop should do.
- **Manual** (no scheduling) — four good moves but no trigger; silently stops the day attention wanders.

## The four costs of a loop that runs unwatched

They reinforce each other (each feeds the next), so guard all four:

- **Verification debt** — unverified merged output piling up between "runs" and "right". Guard: independent evaluator.
- **Comprehension rot** — the codebase grows via writing the human never read. Guard: read a representative sample every round and force yourself to explain each change.
- **Cognitive surrender** — the human stops having an opinion and takes whatever is handed back. Guard: keep one checkpoint where the loop pauses for a human — not because they always intervene, but because the open door keeps them *able* to.
- **Token blowout** — the only cost that hits the bill directly; an idle bug can spin all night. Guard: hard caps set *before* shipping — per-run budget, daily budget, max retries.

## First-loop checklist (Table VI)

| Element | Ask yourself |
|---------|--------------|
| Discovery source | What does it read on a trigger? |
| State file | Which file holds cross-round memory? |
| Evaluator | Is there an independent agent that can say "no"? |
| Isolation | Does each parallel agent get its own worktree? |
| Token cap | Did you set a spending ceiling? Who stops it if it runs off? |
| Human review | Which step pauses for a human, rather than auto-ing all the way through? |

## Same capability, two toolchains

Loop engineering is a set of capabilities, not a product. When rendering a spec, keep the prose core tool-agnostic and append the concrete binding:

| Capability | Claude Code | Codex |
|------------|-------------|-------|
| Run until met | `/goal` | automation rerun + judge |
| Reschedule | `/loop` / worker | Automations tab |
| Parallel isolation | `--worktree` | background worktree |
| Sub-agents | `.claude/agents/` | `.codex/agents/` |
| External conn. | MCP + plugins | MCP connector |
| Explicit skill | `SKILL.md` | `$skill-name` |

---

## Worked mapping: the OpenAI CDC prompt *is* a loop spec

The Cycle-Double-Cover proof prompt reads as a monolith, but every clause realizes a loop element. This is the reference target — a forged spec should have an analog of each row. Use it to sanity-check completeness.

| CDC prompt clause | Loop element it realizes | Dimension |
|-------------------|--------------------------|-----------|
| "Every finite bridgeless loopless multigraph has a cycle double cover" — with the exact definitions of cycle, bridge, multiplicity | **Objective + artifact**, pinned so a fresh reader knows precisely what is claimed | 1 |
| "Return only when a complete affirmative proof … survives adversarial audit" | **Stop condition**, judged adversarially by a fresh checker | 2 |
| "Partial progress does not count unless it implies exactly the resolution … proofs for special classes, covers with edges covered other than twice, bounded-length variants, reductions to another unproved conjecture, computational verification through a fixed size … are insufficient" | **Anti-conditions** — the explicit "does NOT count" list; bans hollow and near-miss finishes | 3 |
| "Use adversarial agents throughout: every candidate proof must be checked for exact-two multiplicity, repeated-edge closed trails masquerading as cycles, parallel-edge 2-cycles, disconnected graphs, cutvertices, bridges introduced by reductions, and circular use of an equivalent CDC statement" | **Adversarial audit checklist** — concrete, domain-specific failure modes a separate skeptic runs | 4 |
| "Begin with a genuinely diverse portfolio of approaches … substantially different formulations, invariants, reductions, algebraic viewpoints … Do not tell most agents the currently favored approach … redirect some toward underexplored formulations" | **Discovery portfolio** + independence discipline | 5 |
| "Maintain an explicit registry of approach families … mark that route as blocked … reopen only when someone proposes a materially new mechanism" | **Persistence / registry** of approaches and blocked routes | 6 |
| "Up to 64 concurrent agents … do not use a fixed assignment such as 'N agents for strategy X' … manage dynamically" | **Isolation & concurrency** budget, dynamically allocated | 7 |
| "Spend at least 8 hours before even thinking of returning … Do not return merely because current approaches fail … Do not return a reduction, partial result, isolated missing lemma, or best-effort summary" | **Discipline**: effort floor, reopen rules, strict **return contract** | 8 |
| "A route that ends at a lemma equivalent in strength to the original conjecture is not close to completion" | **Self-audit** guard against the equivalent-strength / circular finish | self-audit |

The distinctive, hard-won parts are rows 3 and 4. A forged spec that is missing them is a Nodding loop wearing a disguise.
