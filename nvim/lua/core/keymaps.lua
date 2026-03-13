local map = vim.keymap.set

-- Semicolon to colon (muscle memory from old vimrc)
map({ "n", "v" }, ";", ":", { desc = "Command mode" })

-- Clear search highlight
map("n", "<Esc>", "<cmd>nohlsearch<CR>", { desc = "Clear search highlight" })

-- Window navigation
map("n", "<C-h>", "<C-w>h", { desc = "Move to left window" })
map("n", "<C-j>", "<C-w>j", { desc = "Move to lower window" })
map("n", "<C-k>", "<C-w>k", { desc = "Move to upper window" })
map("n", "<C-l>", "<C-w>l", { desc = "Move to right window" })

-- Half-page scroll centered
map("n", "<C-d>", "<C-d>zz", { desc = "Half-page down centered" })
map("n", "<C-u>", "<C-u>zz", { desc = "Half-page up centered" })

-- Navigate wrapped lines visually (carried from old vimrc)
map("n", "j", "gj", { desc = "Down (visual line)" })
map("n", "k", "gk", { desc = "Up (visual line)" })

-- Save and buffer management
map("n", "<leader>w", "<cmd>w<CR>", { desc = "Save" })
map("n", "<leader>bd", "<cmd>bdelete<CR>", { desc = "Delete buffer" })

-- Diagnostic navigation
map("n", "[d", vim.diagnostic.goto_prev, { desc = "Previous diagnostic" })
map("n", "]d", vim.diagnostic.goto_next, { desc = "Next diagnostic" })
map("n", "<leader>e", vim.diagnostic.open_float, { desc = "Diagnostic float" })

-- Silence q: (accidental command history)
map("n", "q:", "<nop>", { desc = "Disable command history window" })

-- Better paste in visual mode (don't yank replaced text)
map("v", "p", '"_dP', { desc = "Paste without yanking" })
