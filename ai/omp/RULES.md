# Always-apply rules

- **Use `jj`, never raw `git`.** jj is git-compatible and already installed. Equivalents:
  `git status`→`jj st`, `git commit`→`jj commit`, `git push`→`jj git push`,
  `git pull`→`jj git fetch` + `jj rebase`, `git checkout/switch`→`jj new`/`jj edit`,
  `git branch`→`jj bookmark`. In `jj log`, `@` is this workspace; `name@` entries belong to
  other parallel sessions — never modify or `jj abandon` them, and never move shared bookmarks
  like `main` (create a task-scoped bookmark and `jj git push --bookmark <name>`).
- **No personal information** (names, emails, phone numbers, SSNs, dates, locations, health,
  relationships, financial details) in code, comments, commits, PRs, or any git-tracked output.
  Use placeholder/example data. Treat non-code content in personal-data projects as confidential.
- **Conventional commits everywhere**, bare prefix, no scope: `feat:` `fix:` `chore:`
  `refactor:` `test:` `docs:`.
- **Tests gate commits.** Before wrapping up code changes, run the relevant suite
  (`cargo nextest run` / `cargo test`, `pytest`, `npm test`, or the project's `just test`).
  Never commit a regression; new functionality ships with tests.
- **Prefer CLI tools over scripts**; prefer `gh` for GitHub and `just` for task running.
  When you must write a script, say why no existing tool suffices.
