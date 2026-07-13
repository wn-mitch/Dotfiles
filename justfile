# Dotfiles management

# Install system dependencies
install-deps:
    brew install neovim ripgrep fd
    brew install --cask font-meslo-lg-nerd-font

# Create symlinks for all config files
link:
    #!/usr/bin/env bash
    set -euo pipefail

    # nvim directory
    mkdir -p ~/.config
    ln -sfn "$(pwd)/nvim" ~/.config/nvim

    # Individual dotfiles
    ln -sf "$(pwd)/zsh/.zshrc" ~/.zshrc
    ln -sf "$(pwd)/zsh/avit.zsh-theme" ~/.oh-my-zsh/custom/themes/avit.zsh-theme 2>/dev/null || true
    ln -sf "$(pwd)/tmux/.tmux.conf" ~/.tmux.conf
    ln -sf "$(pwd)/git/.gitconfig" ~/.gitconfig
    ln -sf "$(pwd)/psql/.psqlrc" ~/.psqlrc
    ln -sf "$(pwd)/multitail/.multitailrc" ~/.multitailrc

    echo "Symlinks created."

# Remove symlinks
unlink:
    #!/usr/bin/env bash
    set -euo pipefail
    rm -f ~/.config/nvim
    rm -f ~/.zshrc ~/.tmux.conf ~/.gitconfig ~/.psqlrc ~/.multitailrc
    echo "Symlinks removed."

# Full setup: install deps + create symlinks
setup: install-deps link

# Sync neovim plugins headlessly
update:
    nvim --headless -c 'Lazy sync' -c 'qa'

# Create symlinks for AI harness configs (omp, claude, codex)
link-ai:
    #!/usr/bin/env bash
    set -euo pipefail

    # omp (Oh My Pi) — global agent config
    mkdir -p ~/.omp/agent
    ln -sfn "$(pwd)/ai/omp/config.yml" ~/.omp/agent/config.yml
    ln -sfn "$(pwd)/ai/omp/mcp.json" ~/.omp/agent/mcp.json
    ln -sfn "$(pwd)/ai/omp/RULES.md" ~/.omp/agent/RULES.md
    ln -sfn "$(pwd)/ai/omp/keybindings.yml" ~/.omp/agent/keybindings.yml
    ln -sfn "$(pwd)/ai/omp/rules" ~/.omp/agent/rules
    ln -sfn "$(pwd)/ai/omp/agents" ~/.omp/agent/agents

    # Claude Code
    mkdir -p ~/.claude
    ln -sfn "$(pwd)/ai/claude/CLAUDE.md" ~/.claude/CLAUDE.md
    ln -sfn "$(pwd)/ai/claude/settings.json" ~/.claude/settings.json

    # Codex CLI (config only lands once ai/codex exists)
    if [ -d "$(pwd)/ai/codex" ]; then
        mkdir -p ~/.codex
        ln -sfn "$(pwd)/ai/codex/config.toml" ~/.codex/config.toml
    fi

    # Canonical cross-tool instructions
    if [ -f "$(pwd)/ai/AGENTS.md" ]; then
        ln -sfn "$(pwd)/ai/AGENTS.md" ~/.omp/agent/AGENTS.md
        [ -d ~/.codex ] && ln -sfn "$(pwd)/ai/AGENTS.md" ~/.codex/AGENTS.md
    fi

    echo "AI symlinks created."

# Verify AI symlinks are intact (a tool rewriting a config can replace a
# symlink with a plain file, silently detaching it from this repo)
ai-doctor:
    #!/usr/bin/env bash
    status=0
    for pair in \
        ~/.omp/agent/config.yml \
        ~/.omp/agent/mcp.json \
        ~/.omp/agent/RULES.md \
        ~/.omp/agent/keybindings.yml \
        ~/.omp/agent/rules \
        ~/.omp/agent/agents \
        ~/.omp/agent/AGENTS.md \
        ~/.config/zed/AGENTS.md \
        ~/.claude/CLAUDE.md \
        ~/.claude/settings.json; do
        if [ -L "$pair" ]; then
            echo "ok      $pair -> $(readlink "$pair")"
        else
            echo "BROKEN  $pair is not a symlink (tool rewrote it? re-run 'just link-ai' after reconciling)"
            status=1
        fi
    done
    exit $status
