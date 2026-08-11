---
name: pr-review-extensions
description: Review a pull request with focused review agents, reuse checks, and defensive-skeptic validation. Usage - /skill:pr-review-extensions [PR number] [aspects] [--skip-skeptic]
---

# PR Review with Defensive Skeptic

Review the current pull request, or the specified PR number. Use the available OMP agents rather than Claude plugin agent names. Do not change code or submit a GitHub review unless explicitly requested.

## Arguments

Aspects: `all` (default), `code`, `tests`, `comments`, `errors`, `types`, `ponytail`. `--skip-skeptic` omits validation. `parallel` runs independent review agents together.

## Scope and freshness

1. Resolve the PR with `gh pr view <number>`; if no number was supplied, use the current workspace's PR. If that fails, identify the PR from `gh pr list` and `jj log` rather than assuming a branch name. If there is no PR, review the current change against its intended base and state that scope.
2. Read the PR title, description, head/base revisions, changed-file list, and current diff with `gh pr view`, `gh pr diff`, and `gh api`. Fetch with `jj git fetch` when comparing local files with the remote. Do not review a stale local checkout as though it were the current PR; use the remote diff or ask which version to review if the distinction matters.
3. Read prior review comments and threads with `gh pr view --json reviews,comments` and `gh api repos/<owner>/<repo>/pulls/<number>/comments`. Summarize resolved or already-raised issues for reviewers so they do not repeat them.
4. If no PR exists, use `jj diff` against the appropriate base and identify the base in the result.

## Reviewers

Run `code-reviewer` for code changes and `ponytail` for code changes (skip ponytail for docs-only changes). Add `pr-test-analyzer` when tests change, `comment-analyzer` when comments or documentation change, `silent-failure-hunter` when error handling changes, and `type-design-analyzer` when types change. Honor an explicit aspects filter instead of running unrelated reviews. Do not run `code-simplifier`: it edits code and is not part of a review.

For each reviewer, pass the PR intent, exact diff and changed files, existing review context, and applicable project conventions. Run independent reviewers concurrently when `parallel` was requested. Preserve each reviewer's complete findings for validation.

For the Adversarial backend, load `loco-patterns` for changed HTTP handlers and `seaormpatterns` for changed persistence paths; pass their relevant constraints to reviewers and the skeptic. Do not apply backend-specific conventions to unrelated repositories.

Unless `--skip-skeptic` was specified, pass all findings and the PR intent to `defensive-skeptic` after the reviewers finish. Require it to verify each finding against the current code, calibrate severity, and reject cuts that remove validation, error handling, security, accessibility, or required behavior. Resolve disagreements against code and PR intent, not agent confidence.

## Output

Report validated findings first, with file/line and impact; then downgraded and disputed findings. Include actionable fixes and the ponytail net-line estimate only if supported by validated findings. If validation was skipped, mark findings unvalidated. If there are no actionable findings, say so and name any verification gaps.
