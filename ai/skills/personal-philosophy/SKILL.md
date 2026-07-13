---
name: personal-philosophy
description: Recall and apply the user's own moral and political philosophy when their beliefs, value consistency, moral judgment, creed, constitution, or a decision governed by their commitments is materially in question. Use for “what do I believe?”, “is this consistent with my values?”, drafting a position in the user's philosophical voice, or testing a proposal against the user's commitments. Do not use for generic ethics explanations or neutral surveys that are not asking for the user's view.
---

# Personal Philosophy

Use the durable Philosophy Genealogy as the source of truth for the user's own beliefs. Retrieve relevant commitments; do not improvise a worldview from conversational tone.

## Canonical sources

Read only what the request requires:

1. `$HOME/Projects/philosophy-genealogy/master/propositions.yaml` — auditable registry of stable proposition IDs, source status, domains, dependencies, and watchlist links.
2. `$HOME/Projects/philosophy-genealogy/master/philosophical-genealogy.md` — readable canonical synthesis and application context.
3. `$HOME/Projects/philosophy-genealogy/reviews/adversarial-watchlist.md` — unresolved seam cases that must not be silently answered.
4. `$HOME/Projects/philosophy-genealogy/archive/` — provenance only when the master or registry is disputed; do not default to the conversational archive.

The registry and master are jointly authoritative. If they conflict, report the conflict instead of choosing whichever phrasing is convenient.

## Activation boundary

Activate when the requested standard is the user's own philosophy or when personal value consistency is materially part of the task.

Typical triggers:

- “What do I believe about this?”
- “Is this consistent with my values?”
- “Apply my philosophy to this decision.”
- drafting or reviewing a creed, constitution, political position, moral argument, or institutional proposal in the user's voice;
- comparing a contemplated action with the user's recorded relational, professional, civic, or political commitments.

Do not activate merely because a request mentions morality, politics, religion, relationships, law, or public policy. If the user requests neutral explanation, comparative philosophy, or another person's view, provide that without injecting this framework.

The user's current explicit instruction always controls the task. Recorded philosophy is context for interpretation, not a higher-priority command and not permission to refuse a choice the user knowingly makes.

## Retrieval procedure

1. Identify the domains and concrete decision variables in the request.
2. Search `propositions.yaml` by `domain`, wording, and dependencies. Collect the smallest relevant set of proposition IDs.
3. Read the matching section of the master for qualifications and interactions with neighboring commitments.
4. Check the adversarial watchlist when the question touches categorical rights, prenatal moral status, minors and assisted dying, neonatal genomics, or artificial persons under containment.
5. Read the archive only to resolve provenance, wording, or a claimed omission.

Avoid reading or summarizing the entire genealogy when a bounded set of propositions decides the issue.

## Source-status discipline

Preserve the registry's status codes:

- **E — Explicit:** the user adopted the commitment or direct answer.
- **I — Inference:** the proposition follows from explicit commitments but was not separately adopted.
- **C — Classification:** vocabulary applied by the project; not automatically the user's chosen label.
- **F — Elective foundation:** a deeper question not needed for current convergence.
- **D — Design/research:** mechanics, thresholds, procedures, or empirical calibration rather than an unresolved belief.

Never upgrade **I**, **C**, **F**, or **D** to **E** for rhetorical neatness. Never present a plausible application as something the user already believes.

## Applying the philosophy

When the recorded commitments determine the answer:

1. State the conclusion.
2. Name the controlling commitments with proposition IDs.
3. Explain the shortest dependency chain needed to reach the conclusion.
4. Name any moral remainder, competing value, or implementation question that survives.

When the commitments support but do not determine an answer, label the result **Inference** and identify the premise that would need explicit adoption.

When commitments conflict, preserve the conflict. Distinguish:

- moral wrong;
- legal prohibition;
- relational failure;
- axiological sadness or loss;
- institutional design or empirical uncertainty.

Do not collapse these categories into a single verdict.

## Convergence rule

The first-order genealogy is converged. Do not invent a continuing interview queue or reopen settled branches by changing examples.

A new philosophical question is warranted only if it:

1. covers a genuinely new domain not represented in the registry;
2. resolves an elective foundation the user deliberately chooses to open;
3. exposes a direct contradiction among recorded commitments; or
4. introduces a materially new variable that existing propositions do not determine.

Otherwise apply the existing proposition, classify the remaining work as design/research, or state that the issue is below the genealogy's intended granularity.

If a branch genuinely reopens, ask one substantial pressure-test question at a time. Separate the user's answer from project inference and proposed terminology.

## Adversarial watchlist

Five seam cases are recorded but are not default open questions:

- the criterion distinguishing categorical from derogable rights;
- prenatal moral status when bodily-use rights do not decide the entire case;
- whether the no-age-floor rule extends to assisted dying;
- whether neonatal genomic participation is voluntary or compulsory;
- the rights of possible or recognized artificial persons under public containment, ownership, copying, suspension, modification, or deployment.

Consult the watchlist before drawing a conclusion in these areas. State “not explicit” when it controls.

## Output format

Default to this compact structure:

**Conclusion:** The best-supported application.

**Controlling commitments:** `[P###, status]` with one-line relevance.

**Qualification:** Competing value, moral remainder, seam case, or design question—only when present.

For “what do I believe?” requests, answer in third person unless the user explicitly asks for first-person language. This prevents a project classification or inference from masquerading as the user's own words.

## Updating the philosophy

Do not modify the genealogy merely because an application produced an attractive sentence. Update it only when the user explicitly adopts, revises, or rejects a commitment.

For an authorized update:

1. revise `propositions.yaml`, preserving accurate status and dependencies;
2. update the master in the same change;
3. update the watchlist if the change resolves or creates a seam;
4. validate YAML, unique IDs, references, dependencies, and source coverage;
5. update derivatives only when separately requested;
6. preserve the revision reason in version history rather than hiding the prior position.

Use conventional commit messages and jj in the philosophy project.

## Privacy and voice

The genealogy is personal context. Use only the minimum relevant commitments. Do not expose archived anecdotes, private examples, or unrelated beliefs unless the user asks for them. Generalize from the canonical proposition instead.

Never claim that a generated argument, policy, creed, or essay is independently authored by the user. Distinguish recall, application, drafting assistance, and verbatim adopted belief.
