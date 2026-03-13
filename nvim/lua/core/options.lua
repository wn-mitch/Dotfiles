local opt = vim.opt

-- Line numbers
opt.number = true
opt.relativenumber = true

-- Tabs & indentation
opt.tabstop = 4
opt.shiftwidth = 4
opt.softtabstop = 4
opt.expandtab = true
opt.smartindent = true

-- Line wrapping
opt.textwidth = 80
opt.colorcolumn = "80"
opt.linebreak = true
opt.wrap = true

-- Search
opt.ignorecase = true
opt.smartcase = true
opt.incsearch = true
opt.hlsearch = true

-- Undo
opt.undofile = true

-- Appearance
opt.termguicolors = true
opt.signcolumn = "yes"
opt.cursorline = true
opt.scrolloff = 8
opt.showmode = false
opt.background = "dark"

-- Behavior
opt.clipboard = "unnamedplus"
opt.updatetime = 250
opt.timeoutlen = 300
opt.splitbelow = true
opt.splitright = true
opt.autoread = true
opt.showmatch = true
opt.showcmd = true

-- No bells
opt.errorbells = false
opt.visualbell = true

-- Encoding
opt.encoding = "utf-8"
