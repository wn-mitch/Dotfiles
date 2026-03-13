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
