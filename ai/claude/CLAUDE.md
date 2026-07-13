@/Users/will.mitchell/Dotfiles/ai/AGENTS.md

# Claude Code specifics

- Use the `memory` MCP server tools (`memory_store`, `memory_search`,
  `memory_list`, etc.) instead of Claude Code's built-in file-based memory
  system (`~/.claude/.../memory/*.md` + MEMORY.md). If asked to remember
  something, store it via the MCP server with project tags and a type
  classification as described in the Memory section of the global
  instructions.
