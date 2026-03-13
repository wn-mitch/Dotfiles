return {
  {
    "williamboman/mason.nvim",
    build = ":MasonUpdate",
    config = function()
      require("mason").setup()
    end,
  },
  {
    "williamboman/mason-lspconfig.nvim",
    dependencies = { "williamboman/mason.nvim" },
    opts = {
      ensure_installed = {
        "pyright",
        "ts_ls",
        "rust_analyzer",
        "svelte",
        "lua_ls",
        "marksman",
        "jsonls",
        "tailwindcss",
      },
    },
  },
  {
    "WhoIsSethDaniel/mason-tool-installer.nvim",
    dependencies = { "williamboman/mason.nvim" },
    opts = {
      ensure_installed = {
        "black",
        "prettier",
        "stylua",
        "eslint_d",
        "ruff",
      },
    },
  },
  {
    "neovim/nvim-lspconfig",
    event = { "BufReadPre", "BufNewFile" },
    dependencies = {
      "williamboman/mason.nvim",
      "williamboman/mason-lspconfig.nvim",
      "hrsh7th/cmp-nvim-lsp",
    },
    config = function()
      local lspconfig = require("lspconfig")
      local cmp_lsp = require("cmp_nvim_lsp")
      local capabilities = cmp_lsp.default_capabilities()

      local on_attach = function(_, bufnr)
        local map = function(keys, func, desc)
          vim.keymap.set("n", keys, func, { buffer = bufnr, desc = desc })
        end

        map("gd", vim.lsp.buf.definition, "Go to definition")
        map("gr", vim.lsp.buf.references, "Go to references")
        map("gi", vim.lsp.buf.implementation, "Go to implementation")
        map("K", vim.lsp.buf.hover, "Hover documentation")
        map("<leader>ca", vim.lsp.buf.code_action, "Code action")
        map("<leader>rn", vim.lsp.buf.rename, "Rename symbol")
        map("<leader>D", vim.lsp.buf.type_definition, "Type definition")
        map("gD", vim.lsp.buf.declaration, "Go to declaration")
      end

      -- Shared config for most servers
      local default_config = {
        capabilities = capabilities,
        on_attach = on_attach,
      }

      -- Simple servers
      lspconfig.pyright.setup(default_config)
      lspconfig.ts_ls.setup(default_config)
      lspconfig.svelte.setup(default_config)
      lspconfig.marksman.setup(default_config)
      lspconfig.jsonls.setup(default_config)
      lspconfig.tailwindcss.setup(default_config)

      -- Rust: clippy on save
      lspconfig.rust_analyzer.setup(vim.tbl_extend("force", default_config, {
        settings = {
          ["rust-analyzer"] = {
            check = { command = "clippy" },
          },
        },
      }))

      -- Lua: configured for neovim runtime
      lspconfig.lua_ls.setup(vim.tbl_extend("force", default_config, {
        settings = {
          Lua = {
            runtime = { version = "LuaJIT" },
            workspace = {
              library = { vim.env.VIMRUNTIME },
              checkThirdParty = false,
            },
            diagnostics = { globals = { "vim" } },
            telemetry = { enable = false },
          },
        },
      }))

      -- Diagnostic display
      vim.diagnostic.config({
        virtual_text = { prefix = "●" },
        float = { border = "rounded" },
        signs = true,
        underline = true,
        update_in_insert = false,
      })
    end,
  },
}
