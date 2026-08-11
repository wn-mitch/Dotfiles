# Path to your oh-my-zsh installation.
export ZSH=$HOME/.oh-my-zsh

# Set name of the theme to load.
# Look in ~/.oh-my-zsh/themes/
# Optionally, if you set this to "random", it'll load a random theme each
# time that oh-my-zsh is loaded.
ZSH_THEME="agnoster"

# Uncomment the following line to use case-sensitive completion.
# CASE_SENSITIVE="true"

# Uncomment the following line to use hyphen-insensitive completion. Case
# sensitive completion must be off. _ and - will be interchangeable.
# HYPHEN_INSENSITIVE="true"

# Uncomment the following line to disable bi-weekly auto-update checks.
DISABLE_AUTO_UPDATE="true"

# Uncomment the following line to change how often to auto-update (in days).
# export UPDATE_ZSH_DAYS=13

# Uncomment the following line to disable colors in ls.
# DISABLE_LS_COLORS="true"

# Uncomment the following line to disable auto-setting terminal title.
# DISABLE_AUTO_TITLE="true"

# Uncomment the following line to enable command auto-correction.
# ENABLE_CORRECTION="true"

# Uncomment the following line to display red dots whilst waiting for completion.
COMPLETION_WAITING_DOTS="true"

# Uncomment the following line if you want to disable marking untracked files
# under VCS as dirty. This makes repository status check for large repositories
# much, much faster.
# DISABLE_UNTRACKED_FILES_DIRTY="true"

# Uncomment the following line if you want to change the command execution time
# stamp shown in the history command output.
# The optional three formats: "mm/dd/yyyy"|"dd.mm.yyyy"|"yyyy-mm-dd"
# HIST_STAMPS="mm/dd/yyyy"

# Would you like to use another custom folder than $ZSH/custom?
# ZSH_CUSTOM=/path/to/new-custom-folder

# Which plugins would you like to load? (plugins can be found in ~/.oh-my-zsh/plugins/*)
# Custom plugins may be added to ~/.oh-my-zsh/custom/plugins/
# Example format: plugins=(rails git textmate ruby lighthouse)
# Add wisely, as too many plugins slow down shell startup.
plugins=(git)

# User configuration

export PATH=$HOME/bin:/usr/local/bin:$PATH
# export MANPATH="/usr/local/man:$MANPATH"

source $ZSH/oh-my-zsh.sh

# You may need to manually set your language environment
# export LANG=en_US.UTF-8

# Preferred editor for local and remote sessions
# if [[ -n $SSH_CONNECTION ]]; then
#   export EDITOR='vim'
# else
#   export EDITOR='mvim'
# fi

# Compilation flags
# export ARCHFLAGS="-arch x86_64"

# ssh
# export SSH_KEY_PATH="~/.ssh/dsa_id"

# Set personal aliases, overriding those provided by oh-my-zsh libs,
# plugins, and themes. Aliases can be placed here, though oh-my-zsh
# users are encouraged to define aliases within the ZSH_CUSTOM folder.
# For a full list of active aliases, run `alias`.
#
# Example aliases
alias vim="nvim"
alias ll="ls -la"
alias zshconfig="vim ~/.zshrc"
alias vimconfig="vim ~/.vimrc"
alias party="~/terminal-parrot/./parrot -delay 50"
alias gadd="git add . && git status"
alias gdiff="git diff --cached"
function clear() {
  command clear
  local dir="$PWD"
  while [[ "$dir" != "/" ]]; do
    if [[ -d "$dir/.jj" ]]; then
      jj st
      break
    elif [[ -d "$dir/.git" ]]; then
      git status
      break
    fi
    dir="${dir:h}"
  done
  ls
}
alias glog="git log --color --graph --pretty=format:'%Cred%h%Creset -%C(yellow)%d%Creset %s %Cgreen(%cr) %C(bold blue)<%an>%Creset' --abbrev-commit --stat"
alias top="htop"
alias clkear="clear"
alias agf="ag --ignore-dir build --ignore-dir sql --ignore-dir common --ignore-dir test"
alias zshistory="vim ~/.zsh_history"

alias ezwatch="killport 8080 && cargo watch -- cargo run --features=dev start --all"
alias sezwatch="killport 8080 && cargo watch -- cargo run --features=dev,safari start"
alias seaorm_generate="sea-orm-cli generate entity -o src/models/_entities"
alias commit_check="cargo nextest run --workspace --features all && cargo fmt --all -- --check && npm --prefix megamind run test"
alias ctest="cargo test --workspace --features all --doc"

alias j="just"

# JS fix fixes all of the files marked by the file path for you so you don't have
# to write out the entire function yourself
# Auto fixes javascript files marked by the neadwerx syntax and style checker for eslint.
#
# Called: `jsfix <file>`
function jsfix () {
    fix_file="$1"
    neadpath="/etc/profile.d/vimrc/plugins/syntastic_checkers/eslintrc.js"
    eslint --fix "$neadpath" "$fix_file"
}

# With no parameters, changes into vhosts directory
# With one parameter, changes into a subdirectory of the vhosts
# directory that starts with that string
# e.g.: v ises   (changes into /var/www/vhosts/ises.*.neadwerx.com)
function v () {
    setopt local_options SH_WORD_SPLIT

    if [ -n "$1" ] ; then
        cd /var/www/vhosts/$1*
    else
        cd /var/www/vhosts
    fi
    [ -d .git ] && {
        if [ $UID -ne 0 ] ; then
            git_pull
        fi
        g status
    }
}

# Tail access log of site starting with a string
# e.g.: taila ises   (tails access log of ises.*.neadwerx.com)
function taila () {
    setopt local_options SH_WORD_SPLIT

    tail -f /var/log/httpd/$1*-access_log
}

# Tail error log of site starting with a string
# e.g.: taile ises   (tails error log of ises.*.neadwerx.com)
function taile () {
    setopt local_options SH_WORD_SPLIT

    tail -f /var/log/httpd/$1*-error_log
}

function zsh_stats() {
  fc -l 1 | awk '{CMD[$2]++;count++;}END { for (a in CMD)print CMD[a] " " CMD[a]/count*100 "% " a;}' | grep -v "./" | column -c3 -s " " -t | sort -nr | nl |  head -n20
}

function killport() { lsof -i TCP:$1 | grep LISTEN | awk '{print $2}' | xargs kill -9 }

function fast_rebase() {
  local commit_hash="$1"
  git fetch && git pull && git rebase -i "${commit_hash}^" --onto origin/main
}

function fast_rebase_inc() {
  local commit_hash="$1"
  git fetch && git pull && git rebase -i "${commit_hash}^" --onto origin/main --strategy-option theirs
}

#updates .db and .customer files (credit to David Wright for inspiration)
#usage: cust {customer} {db version OR ticket (if a ticket DB exists)}
#if no second argument is supplied, uses customer named DB
function cust() {
    first_char="$(echo $2 | head -c 1)"

    #versioned databases default to {customer}_XERP-{ticket #}
    if [ $# == 1 ]; then
        argument_version=$( printf "%s" $1 )
    elif [ "$first_char" == "X" ]; then
        argument_version=$( printf "%s" $1 "_" $2)
    else
        #gets version by year
        version=$(($(date +'%Y') - 2012))
        version=$((10#${version}))
        #parses release to two characters
        release=$(printf %02d $2)
        argument_version=$( printf "%s" $1 "_v" $version "." $release)
    fi

    current_customer=$1
    current_db="athena\n5432\n$argument_version"

    #if db and customer files exist, write them
    if [ -f ./.customer ]; then
        printf "$current_customer" > ".customer"
    fi

    if [ -f ./.db ]; then
        printf "$current_db" > ".db"
    fi
}

# Idk what this does but it's important
[[ -s "/home/will/.gvm/scripts/gvm" ]] && source "/home/will/.gvm/scripts/gvm"

# Add RVM to PATH for scripting. Make sure this is the last PATH variable change.
export PATH="$PATH:$HOME/.rvm/bin"

# Extract all tarballs
function extract () {
    # usage
    if [[ -z "$1" ]] ; then
        echo "usage: extract <file> [<dest>]"
        echo "       Extract the file based on the extension."
    elif [[ -f "$1" ]] ; then
        # get the basename of the file based on extension
        case ${(L)1} in
            *.tar.xz)  bname=$(basename -s .tar.xz  $1) ;;
            *.tar.bz2) bname=$(basename -s .tar.bz2 $1) ;;
            *.tar.gz)  bname=$(basename -s .tar.gz  $1) ;;
            *.tar)     bname=$(basename -s .tar     $1) ;;
            *.tbz2)    bname=$(basename -s .tbz2    $1) ;;
            *.tgz)     bname=$(basename -s .tgz     $1) ;;
            *.jar)     bname=$(basename -s .jar     $1) ;;
            *.zip)     bname=$(basename -s .zip     $1) ;;
            *.7z)      bname=$(basename -s .7z      $1) ;;
            *.bz)      bname=$(basename -s .bz      $1) ;;
            *.bz2)     bname=$(basename -s .bz2     $1) ;;
            *.gz)      bname=$(basename -s .gz      $1) ;;
            *.rar)     bname=$(basename -s .rar     $1) ;;
            *.z)       bname=$(basename -s .z       $1) ;;
            *)         bname="$1"
        esac

        # determine the output directory
        if [[ -z "$2" ]] ; then
            # no dest supplied, use the bname and current directory
            dir="$bname"
        else
            # dest supplied, use that + the bname
            dir="$2/$bname"
        fi

        # ensure the directory exists for extraction
        mkdir -p $dir

        # extract
        case ${(L)1} in
            *.tar.xz)   tar --extract --verbose --directory $dir --file $1 ;;
            *.tar.bz2)  tar --extract --verbose --directory $dir --file $1 ;;
            *.tar.gz)   tar --extract --verbose --directory $dir --file $1 ;;
            *.tar)      tar --extract --verbose --directory $dir --file $1 ;;
            *.tbz2)     tar --extract --verbose --directory $dir --file $1 ;;
            *.tgz)      tar --extract --verbose --directory $dir --file $1 ;;
            *.jar)      unzip -d $dir                                   $1 ;;
            *.zip)      unzip -d $dir                                   $1 ;;
            *.7z)       7za e -o $dir                                   $1 ;;
            *.(bz2|bz)) bunzip2                                         $1 ;;
            *.gz)       gunzip                                          $1 ;;
            *.rar)      unrar x                                         $1 ;;
            *.z)        uncompress                                      $1 ;;
            *)          color_echo red "Unable to extract '$1' :: Unknown extension"
        esac
    else
        color_echo red "File '$1' does not exist!"
    fi
}

function commit_check() {
    local all_checks_passed=true
    local failed_commands=()

    echo "Running commit checks..."

    echo "Running cargo nextest..."
    if ! cargo nextest run --workspace --features all > /dev/null 2>&1; then
        all_checks_passed=false
        failed_commands+=("cargo nextest run --workspace --features all")
    fi

    echo "Running cargo fmt check..."
    if ! cargo fmt --all -- --check > /dev/null 2>&1; then
        all_checks_passed=false
        failed_commands+=("cargo fmt --all -- --check")
    fi

    echo "Running npm tests..."
    if ! npm --prefix megamind run test > /dev/null 2>&1; then
        all_checks_passed=false
        failed_commands+=("npm --prefix megamind run test")
    fi

    if $all_checks_passed; then
        echo "\033[0;32mReady to commit!\033[0m"
    else
        echo "\033[0;31mFailed commands:\033[0m"
        for cmd in "${failed_commands[@]}"; do
            echo "- ${cmd}"
        done
        return 1
    fi
}

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh" # This loads nvm

eval $(thefuck --alias)

# Homebrew (Apple Silicon)
export PATH="/opt/homebrew/bin:$PATH"
eval "$(/opt/homebrew/bin/brew shellenv)"

export GPG_TTY=$(tty)
export PATH="$HOME/.local/bin:$PATH"

# Claude LSP tools
export ENABLE_LSP_TOOL=1

# jj aliases
jjdm() { jj describe -m "$*"; }
jjfr() {
  jj bookmark track main --remote=origin 2>/dev/null
  jj git fetch || return 1
  local mutable_range='(trunk()..@) ~ immutable()'
  if [ -z "$(jj log -r "$mutable_range" --no-graph -T 'commit_id' 2>/dev/null)" ]; then
    echo "Already on trunk, nothing to rebase."
    return 0
  fi
  jj rebase -s "roots($mutable_range)" -d "trunk()"
}

# Added by Antigravity
export PATH="/Users/will.mitchell/.antigravity/antigravity/bin:$PATH"

# bun completions
[ -s "/Users/will.mitchell/.bun/_bun" ] && source "/Users/will.mitchell/.bun/_bun"

# bun
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"

# direnv: enter per-directory environments (e.g. nix flake dev shells)
eval "$(direnv hook zsh)"

# opencode
export PATH=/Users/will.mitchell/.opencode/bin:$PATH


# Added by Antigravity CLI installer
export PATH="/Users/will.mitchell/.local/bin:$PATH"

amp-work() (
  case "$1" in
    login)
      local tmpdir key
      tmpdir="$(mktemp -d)" || exit 1
      trap 'rm -rf "$tmpdir"' EXIT
      unset AMP_API_KEY
      XDG_DATA_HOME="$tmpdir" amp "$@" || exit 1
      [[ -f "$tmpdir/amp/secrets.json" ]] || exit 0
      key="$(python3 -c 'import json, sys; d = json.load(open(sys.argv[1])); print(next(iter(d.values()), ""))' "$tmpdir/amp/secrets.json")" || exit 1
      if [[ -z "$key" || "$key" == *[[:space:]]* ]]; then
        echo "amp-work: failed to read a valid API key from login" >&2
        exit 1
      fi
      security add-generic-password -U -a work -s amp-cli-token -w "$key" || exit 1
      echo "Work Amp API key saved to macOS Keychain."
      ;;
    logout)
      security delete-generic-password -a work -s amp-cli-token >/dev/null 2>&1 || true
      echo "Work Amp API key removed from macOS Keychain."
      ;;
    *)
      AMP_API_KEY="$(security find-generic-password -a work -s amp-cli-token -w 2>/dev/null)" || {
        echo "amp-work: no work API key in Keychain. Run 'amp-work login' to authenticate." >&2
        exit 1
      }
      if [[ -z "$AMP_API_KEY" || "$AMP_API_KEY" == *[[:space:]]* ]]; then
        echo "amp-work: stored Keychain token looks invalid. Run 'amp-work login' to re-authenticate." >&2
        exit 1
      fi
      export AMP_API_KEY
      exec amp "$@"
      ;;
  esac
)
