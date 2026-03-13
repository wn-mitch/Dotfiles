return {
  {
    "stevearc/oil.nvim",
    dependencies = { "nvim-tree/nvim-web-devicons" },
    keys = {
      { "-", "<cmd>Oil<CR>", desc = "Open parent directory" },
      { "<leader>-", function() require("oil").toggle_float() end, desc = "Oil floating window" },
    },
    opts = {
      view_options = {
        show_hidden = true,
      },
    },
  },
}
