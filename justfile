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
link-ai: link-ai-hooks
    #!/usr/bin/env bash
    set -euo pipefail

    # omp (Oh My Pi) — global agent config
    mkdir -p ~/.omp/agent
    ln -sfn "$(pwd)/ai/omp/config.yml" ~/.omp/agent/config.yml
    ln -sfn "$(pwd)/ai/omp/models.yml" ~/.omp/agent/models.yml
    ln -sfn "$(pwd)/ai/omp/mcp.json" ~/.omp/agent/mcp.json
    ln -sfn "$(pwd)/ai/omp/RULES.md" ~/.omp/agent/RULES.md
    ln -sfn "$(pwd)/ai/omp/keybindings.yml" ~/.omp/agent/keybindings.yml
    ln -sfn "$(pwd)/ai/omp/rules" ~/.omp/agent/rules
    ln -sfn "$(pwd)/ai/omp/agents" ~/.omp/agent/agents


    # Shared agent utilities
    mkdir -p ~/.local/bin
    ln -sfn "$(pwd)/ai/bin/papercut" ~/.local/bin/papercut

    # Claude Code
    mkdir -p ~/.claude
    ln -sfn "$(pwd)/ai/claude/CLAUDE.md" ~/.claude/CLAUDE.md
    ln -sfn "$(pwd)/ai/claude/settings.json" ~/.claude/settings.json

    # Codex CLI (config only lands once ai/codex exists)
    if [ -d "$(pwd)/ai/codex" ]; then
        mkdir -p ~/.codex
        ln -sfn "$(pwd)/ai/codex/config.toml" ~/.codex/config.toml
    fi

    # Shared authored skills — OMP and Codex read ~/.agents; Claude reads ~/.claude.
    # ~/Dotfiles/ai/skills is the only authored source.
    skill_roots=(~/.agents/skills ~/.claude/skills)
    mkdir -p "${skill_roots[@]}"
    for skill in "$(pwd)"/ai/skills/*; do
        [ -d "$skill" ] || continue
        for root in "${skill_roots[@]}"; do
            ln -sfn "$skill" "$root/$(basename "$skill")"
        done
    done

    # Canonical cross-tool instructions
    if [ -f "$(pwd)/ai/AGENTS.md" ]; then
        ln -sfn "$(pwd)/ai/AGENTS.md" ~/.omp/agent/AGENTS.md
        [ -d ~/.codex ] && ln -sfn "$(pwd)/ai/AGENTS.md" ~/.codex/AGENTS.md
    fi

    echo "AI symlinks created."

# Install only the shared advisory hooks; preserve unrelated harness files
link-ai-hooks:
    #!/usr/bin/env bash
    set -euo pipefail
    for target in "$HOME/.local/share/agent-guards" "$HOME/.omp/agent/hooks/pre"; do
        if [ -e "$target" ] && [ ! -L "$target" ]; then
            printf 'Refusing to replace existing directory or file: %s\n' "$target" >&2
            exit 1
        fi
    done
    mkdir -p "$HOME/.local/share" "$HOME/.omp/agent/hooks"
    ln -sfn "$(pwd)/ai/hooks" "$HOME/.local/share/agent-guards"
    ln -sfn "$(pwd)/ai/omp/hooks/pre" "$HOME/.omp/agent/hooks/pre"
    echo "Advisory hook symlinks created."

# Exercise detector behavior and both harness adapters without model calls
test-ai-hooks:
    node --test ai/hooks/*.test.mjs

# Verify AI symlinks are intact (a tool rewriting a config can replace a
# symlink with a plain file, silently detaching it from this repo)
ai-doctor:
    #!/usr/bin/env bash
    status=0
    for pair in \
        ~/.omp/agent/config.yml \
        ~/.omp/agent/models.yml \
        ~/.omp/agent/mcp.json \
        ~/.omp/agent/RULES.md \
        ~/.omp/agent/keybindings.yml \
        ~/.omp/agent/rules \
        ~/.omp/agent/agents \
        ~/.omp/agent/hooks/pre \
        ~/.local/share/agent-guards \
        ~/.omp/agent/AGENTS.md \
        ~/.config/zed/AGENTS.md \
        ~/.claude/CLAUDE.md \
        ~/.claude/settings.json \
        ~/.local/bin/papercut; do
        if [ -L "$pair" ]; then
            echo "ok      $pair -> $(readlink "$pair")"
        else
            echo "BROKEN  $pair is not a symlink (tool rewrote it? re-run 'just link-ai' after reconciling)"
            status=1
        fi
    done

    for skill in "$(pwd)"/ai/skills/*; do
        [ -d "$skill" ] || continue
        for root in ~/.agents/skills ~/.claude/skills; do
            pair="$root/$(basename "$skill")"
            if [ -L "$pair" ] && [ "$(readlink "$pair")" = "$skill" ]; then
                echo "ok      $pair -> $(readlink "$pair")"
            else
                echo "BROKEN  $pair is not a symlink to $skill"
                status=1
            fi
        done
    done
    exit $status

# Install bounded storage monitoring and the space-first Cargo configuration
install-disk-guard: link-cargo
    python3 maintenance/disk_guard.py install

# Preserve unrelated Cargo settings rather than overwriting a different config
link-cargo:
    #!/usr/bin/env bash
    set -euo pipefail
    mkdir -p "$HOME/.cargo"
    source="$(pwd)/cargo/config.toml"
    target="$HOME/.cargo/config.toml"
    if [ -e "$target" ] || [ -L "$target" ]; then
        if ! cmp -s "$source" "$target"; then
            echo "Cargo config differs; merge it before linking." >&2
            exit 1
        fi
    fi
    ln -sfn "$source" "$target"

# Exercise cleanup safety, process locks, retirement, and bounded history
test-disk-guard:
    python3 -m unittest discover -s maintenance -p 'test_*.py' -v
