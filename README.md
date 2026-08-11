Dotfiles
========

Configuration dotfiles for Neovim, zsh, tmux, git, and more.

Managed with symlinks and a justfile. Old vim-plug/.vimrc config archived in `vim/`.

Setup
-----
Requires [Homebrew](https://brew.sh/), [just](https://github.com/casey/just), and [oh-my-zsh](https://ohmyz.sh/).

    git clone https://github.com/wn-mitch/Dotfiles.git ~/Dotfiles
    cd ~/Dotfiles
    just setup

Or step by step:

    just install-deps   # brew install neovim ripgrep fd + Nerd Font
    just link           # create symlinks
    just update         # sync neovim plugins headlessly

After install, set **MesloLGS Nerd Font** as your terminal font (iTerm2 > Preferences > Profiles > Text > Font).

Structure
---------
    nvim/           -> ~/.config/nvim     (Neovim, lazy.nvim + LSP)
    zsh/            -> ~/.zshrc           (oh-my-zsh + avit theme)
    tmux/           -> ~/.tmux.conf
    git/            -> ~/.gitconfig
    psql/           -> ~/.psqlrc
    multitail/      -> ~/.multitailrc
    vim/            archived .vimrc (pre-2024)
    legacy/         old setup scripts
    assets/         screenshots

AI advisory hooks
-----------------
`ai/hooks/guard-rules.mjs` supplies fixed warnings to Claude Code command hooks
and omp native hooks. They flag four review checkpoints:

- Edit target/syntax feedback: repair explicit parser diagnostics or stale and
  missing edit targets using freshly read spans.
- Language/API and test contracts: run the relevant compiler or typecheck and
  behavioral tests after code changes; lint alone is not verification.
- Preservation: review replacements that remove recognizable object members,
  branches, or calls, and hashline operations that may displace existing code.
- Patch contamination: inspect literal patch-operation text inside code bodies.

These are heuristics, not semantic checks. Warnings never reject edits, change
permissions, run tests, make model calls, or keep a session running. Intentional
removals and parser fixtures can trigger advice. Shell/Eval writes bypass the
code-edit checks; failed Bash compiler diagnostics are observed separately.
Syntax-valid API mistakes still require compilation and behavioral verification.

    just link-ai-hooks  # install the shared detector and omp hooks only
    just link-ai        # also link the canonical Claude settings
    just test-ai-hooks  # detector and adapter regression suite

The narrow installer refuses to overwrite ordinary files or directories.
It links `ai/hooks` to `~/.local/share/agent-guards` and `ai/omp/hooks/pre`
to `~/.omp/agent/hooks/pre`. Claude registrations live in
`ai/claude/settings.json` and require Node.js on the hook process's PATH.
Start new harness sessions after installation. The omp installation covers
the default profile; named profiles have separate hook roots.

Each warning is emitted at most once per prompt/agent when the harness exposes
that scope. Claude falls back to once per session/agent without `prompt_id`;
its atomic empty receipts live under `$XDG_CACHE_HOME/agent-guards` or
`~/.cache/agent-guards`. Receipt paths hash the scope and contain no source or
transcript text. They persist until the cache is removed. omp keeps its receipts
in memory and resets them for new prompts and session changes.

Missing dependencies and adapter errors fail open with a fixed diagnostic.
An unavailable Claude receipt cache can cause repeated warnings. To disable
Claude advice, remove only the three agent-guards command registrations.
To disable omp advice, remove its `session-guards.js` file from the linked hook
directory; preserve unrelated hooks. Leave the shared detector installed while
either adapter still uses it.

Neovim Plugins
--------------
- **LSP**: mason.nvim + nvim-lspconfig (pyright, ts_ls, rust-analyzer, svelte, lua_ls, marksman, jsonls, tailwindcss)
- **Completion**: nvim-cmp + LuaSnip + friendly-snippets
- **Treesitter**: syntax highlighting + incremental selection
- **Telescope**: fuzzy finder (files, grep, buffers, git)
- **Oil**: file explorer (directory-as-buffer)
- **Git**: fugitive + gitsigns
- **Formatting**: conform.nvim (black, prettier, rustfmt, stylua)
- **Linting**: nvim-lint (ruff, eslint_d)
- **UI**: catppuccin theme, lualine, indent-blankline, which-key
- **Editing**: autopairs, Comment.nvim, nvim-surround

Screenshots
-----------
zsh prompt:

![ZSH](assets/zsh.png?raw=true "zsh prompt screenshot")

vim (archived):

![VIM](assets/vim.png?raw=true "old vim setup screenshot")
