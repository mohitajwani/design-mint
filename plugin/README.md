# DesignMint Plugin & Agent Integrations

Install DesignMint across AI coding agents so they can query tokens, get component recommendations, and enforce `validate_code_compliance`.

## Antigravity
Copy or symlink `plugin/` to `~/.gemini/config/plugins/design-mint` and enable it in the Plugins Manager.

## Claude Code
1. Add the MCP server:
   ```bash
   claude mcp add designmint -- npx -y @designmint/mcp-server
   ```
2. Copy `plugin/.claude/commands/design-mint.md` into your project's `.claude/commands/` directory to enable `/design-mint`.

## Codex / OpenAI CLI
1. Register `@designmint/mcp-server` in your Codex MCP config (`npx -y @designmint/mcp-server`).
2. Copy `plugin/codex/AGENTS.md` to your repository root (or merge into your existing `AGENTS.md`).

## Cursor / Other MCP Clients
Add to `.cursor/mcp.json` (or your client's MCP config):
```json
{
  "mcpServers": {
    "designmint": {
      "command": "npx",
      "args": ["-y", "@designmint/mcp-server"]
    }
  }
}
```
