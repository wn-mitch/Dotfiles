---
name: rebase-prs
description: Rebase all (or specific) open PRs onto main, resolve conflicts, lint, and push. Usage - /rebase-prs [PR numbers...]
---

# Rebase PRs

Rebase open PRs onto main (or another base branch), resolve conflicts, run formatting, and push.

## Usage

- `/rebase-prs` — rebase all open PRs authored by the current user
- `/rebase-prs 1234 5678` — rebase only the specified PRs

## Workflow

### 1. Discovery

```bash
gh pr list --author @me --state open --json number,title,headRefName,baseRefName
```

Present the list and confirm with the user before proceeding.

### 2. Classify Branches

- **Independent**: PRs whose base is `main` (or the repo's default branch)
- **Dependent chains**: PRs based on other PR branches (e.g., UI PR based on backend PR)
- Process independent branches first, then chains in dependency order

### 3. Fetch & Prepare

```bash
jj git fetch
```

Check for conflicted or divergent bookmarks. For any that are conflicted/divergent, resolve to the local version:
```bash
jj bookmark set <name> -r '<change_id>/0' --allow-backwards
```

### 4. Rebase Loop

For each branch (independent first, then dependent chains):

#### 4a. Rebase
```bash
jj rebase -b <bookmark> -d main
```

If it fails with "immutable commits", retry with:
```bash
jj rebase -b <bookmark> -d main --ignore-immutable
```

#### 4b. Resolve Conflicts

If the rebase reports conflicts, edit each conflicted commit from earliest to latest:
```bash
jj edit <change_id>
```

**Generated files** (API clients, `openapi.json`, `package-lock.json`, MSW handlers):
- Do NOT restore from main — the branch's types won't match
- Restore from the **pre-rebase version** of the same branch:
  ```bash
  jj restore --from <pre-rebase-commit> megamind/openapi.json megamind/src/lib/api-client megamind/src/lib/msw/mocks/handlers.ts
  ```
- For `package-lock.json`: restore from main, then `npm install`

**Source file conflicts** — common patterns:
- `migration/src/lib.rs`: Both sides add migration entries → keep all, sorted by date
- `src/api_doc.rs`: Both sides add endpoints/schemas → keep all
- `integration.ts` type unions: Both sides add variants → keep all
- Svelte components with color changes: Take the branch's version (it's the intentional work)

**jj conflict format reference:**
- `+++++++` line: destination content (literal)
- `%%%%%%%` section: diff from old parent to rebased revision
- `+` prefixed lines in diff: additions to keep
- `-` prefixed lines in diff: deletions to apply
- Resolution: take destination content, apply the diff's additions

**After resolving, always sweep for leftover markers:**
```bash
grep -rn '<<<<<<\|>>>>>>>\|+++++++\|%%%%%%%' --include='*.rs' --include='*.ts' --include='*.svelte' .
```

#### 4c. Format & Push
```bash
cargo fmt --all
npx prettier --write megamind/
jj git push --bookmark <bookmark>
```

Note: `jj git push` handles force-with-lease automatically. No `--force` flag exists or is needed.

### 5. Verify

```bash
for pr in <numbers>; do
  gh pr checks $pr --json name,state --jq '.[] | select(.state == "FAILURE") | "\(.name)"'
done
```

Report results. `cargo-deny (advisories)` failures are dependency CVEs, not rebase issues — flag but don't try to fix.

## Pitfalls to Avoid

1. **`just generate` requires a running database.** The openapi task connects to the DB to build the spec. Without it, generation fails (safely — the existing file is preserved). Make sure the DB is up before running.
2. **Never restore generated files from main** for branches that add new backend routes. Main's types won't have the branch's endpoints. Always restore from the pre-rebase version of the branch itself.
3. **Dependent PR chains** must be rebased in order: base branch first, then the dependent branch onto the rebased base.
4. **jj bookmark divergence**: After rebasing, if the bookmark has multiple targets (divergent), set it to the correct one with `jj bookmark set <name> -r '<id>/0' --allow-backwards` before pushing.
5. **Conflict markers in jj** use `++++++` not `<<<<<<` as the primary marker. Always grep for both patterns when checking for leftover markers.
