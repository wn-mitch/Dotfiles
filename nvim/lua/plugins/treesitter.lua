return {
  {
    "nvim-treesitter/nvim-treesitter",
    build = function()
      require("nvim-treesitter.install").install({
        "python", "typescript", "javascript", "tsx",
        "rust", "svelte", "lua", "markdown", "markdown_inline",
        "json", "html", "css", "toml", "yaml",
        "bash", "vim", "vimdoc", "gitcommit", "diff",
      })
    end,
    config = function()
      -- Neovim 0.11+ has built-in treesitter support.
      -- nvim-treesitter manages parser installation; we just need to
      -- start highlighting and set up indent for each buffer.
      vim.api.nvim_create_autocmd("FileType", {
        group = vim.api.nvim_create_augroup("TreesitterStart", { clear = true }),
        callback = function()
          if pcall(vim.treesitter.start) then
            vim.bo.indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
          end
        end,
      })
    end,
  },
}
