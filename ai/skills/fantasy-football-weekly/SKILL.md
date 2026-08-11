---
name: fantasy-football-weekly
description: Build an evidence-backed weekly fantasy football decision briefing from local Sleeper evidence plus cited external NFL reporting. Use when asked for a weekly breakdown, a season briefing, roster/trade/waiver/injury review, a week-ahead outlook, or league-specific fantasy advantages.
---

# Weekly Fantasy Football Briefing

Produce one local Markdown briefing. This skill is **on demand**: do not install a cron job, alter the existing evidence scheduler, or send notifications unless the user explicitly asks. Sleeper remains the execution surface; never submit a claim, add, drop, trade, or lineup change.

## Evidence and privacy boundary

- Work only in the `fantasy-football-draft-room` checkout. Treat `season.local/` and its contents as confidential local evidence. Never place its identifiers, manager data, or snapshots in tracked files, commits, PR descriptions, or chat unless the user explicitly asks for a specific fact.
- Read the active league's local `config.json` to obtain the league and manager identifiers. Do not ask the user to re-enter them and do not print them.
- Before advice, force the required Sleeper refresh:

  ```sh
  npm run season -- refresh <league-id> --user <user-id> --force
  ```

  Then obtain the bounded packet:

  ```sh
  npm run season -- context <league-id>
  ```

  Read the refreshed snapshot, latest evidence brief, prior snapshots, and `historical/transactions.json` when present. State `observedAt` in the report. If refresh fails or the context says a source is stale, report the failure and stop before giving actionable advice.
- Distinguish four kinds of statements: Sleeper facts, cited external facts, projections, and analysis. Do not turn a projection, rumor, or unsupported inference into a fact.
- Every external factual claim needs an inline Markdown citation. Prefer primary sources: the NFL transaction wire, official club injury reports, official team announcements, and gamebook/injury designations. Use a reputable national outlet only when no primary source covers the fact, and label it as reporting rather than confirmation.
- A screenshot or user report may establish a pending transaction, but it does not establish that Sleeper processed it. Keep pending, accepted, and API-confirmed transactions separate.

## Exact weekly state

1. Treat Sleeper's `state.week` as the **upcoming scoring week**. Use that week's Sleeper lineup and player projections for the week-ahead section.
2. For a completed-week recap after Sleeper advances, request the exact prior-week Sleeper matchup endpoint. Use its final matchup rows and the corresponding transaction endpoint; never infer a final result from the next week's snapshot. If Sleeper has not advanced, call the score live and omit final-result language.
3. For a request explicitly about a future week beyond Sleeper's current scoring week, retrieve projections only from a source that actually publishes that future week. Otherwise say that reliable next-week projections are not available; do not relabel current-week projections as next-week projections.
4. Recalculate roster count, position shape, starter coverage, bench depth, and IR-slot usage after every prospective waiver or trade. A required roster-limit cut and a waiver's conditional drop are separate decisions.

## Research portfolio

Research only decisions with a plausible league-specific payoff:

- every rostered player with an `Out`, `Doubtful`, `Questionable`, IR, PUP, suspension, or meaningful practice designation;
- each proposed add, drop, trade target, and the immediate replacement/contingency chain;
- opponent availability and role changes that materially affect the upcoming matchup;
- league waivers, trades, FAAB, and unrostered players with a realistic path to starting value.

For each relevant player, seek confirmation from an official injury or transaction source first. Cross-check consequential availability news with a second independent source when practical. Exclude generic rankings, clickbait, and speculative trade chatter. Do not research every healthy player merely to lengthen the report.

## Analysis requirements

Make the report decision-first and league-specific.

1. **Immediate queue.** Rank the three to seven highest-value actions. Each entry must name the action, deadline, expected benefit, evidence, risk, and whether it must be done in Sleeper. Include an IR-slot audit whenever the league has IR slots and the roster has potentially eligible players.
2. **Last scoring week.** Give the final matchup result only from the exact completed-week endpoint. Identify actual lineup regret only from final scorer and starter data; separate unavoidable variance from a decision that was knowably better at lineup lock.
3. **Roster and availability.** List every meaningful injury/status change, role risk, and contingency. Contrast the player's Sleeper designation with cited external status. Call out open starting slots, invalid eligibility, and usable IR capacity.
4. **League movement.** Summarize processed league waivers and trades, then pending claims separately. Explain the strategic effect on scarcity, opponent strength, or future FAAB; do not merely enumerate transactions.
5. **Week ahead.** Compare projected starter totals, positional matchups, and meaningful bench/late-game leverage for the upcoming Sleeper week. Label every score projection as live, incomplete evidence until the week is final.
6. **Waivers, FAAB, and trades.** Offer only realistic candidates from the refreshed free-agent pool or league rosters. For each recommendation, name the cut or trade cost, role upside, downside, and a bid range. Anchor FAAB to current budget distribution, prior successful/failed league waiver history when available, and viable alternatives—not generic roster percentage or a projection alone.
7. **Edge scan.** Look for overlooked, actionable advantages: IR capacity, injury-contingent handcuffs, thin roster positions, bye-week coverage, lineup-lock timing, positional streaming, rivals' constrained rosters, and waiver-order or $0-bid opportunities. Omit an item when it cannot be tied to current evidence.

Use calculations for any arithmetic: projected margin, roster counts, bench swing, FAAB percentages, and standings implications. Do not calculate mentally.

## Report format

Write one timestamped Markdown file under the active league's ignored local evidence directory:

```text
season.local/<league-id>/weekly-reports/<season>-w<upcoming-week>-<YYYY-MM-DD>.md
```

Do not overwrite a prior report. Use this structure:

```markdown
# Week <week> briefing — <local date>

**Sleeper observed:** <timestamp>  
**Report status:** fresh | blocked by <specific stale or failed source>

## Act now
1. **<action>** — <deadline and brief reason>. [Evidence](<url>)

## Last scoring week
<final result or clearly marked live-status note; lineup/variance review>

## Roster, injuries, and IR
<status changes, official evidence, contingency, IR capacity>

## League movement
<processed trades/waivers, then pending claims separately>

## Week ahead
<upcoming matchup, Sleeper projections, decision-sensitive starts/sits, explicit live qualifier>

## Waivers, FAAB, and trades
<ranked, concrete recommendations with cut/cost, bid range, rationale, and downside>

## Edge scan
<only evidence-backed league-specific opportunities>

## Sources and evidence limits
- Sleeper snapshot: observed <timestamp>
- <external citation and what it establishes>
- <known unknowns, stale sources, or unavailable future projections>
```

The Markdown file may contain local identifiers and league details because it stays under ignored `season.local/`; keep the chat response private and concise: report path, observed time, highest-priority action, and any blocking evidence gap.

## Completion gate

A report is incomplete if it lacks a forced refresh, `observedAt`, a completed-week source or live qualifier, explicit pending-versus-confirmed transaction status, cited external reporting, a roster/IR audit, current budget-aware FAAB analysis, and a concrete next action. Do not replace a missing fact with a generic fantasy recommendation.