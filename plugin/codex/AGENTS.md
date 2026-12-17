# DesignMint (Codex / OpenAI CLI)

When generating or modifying UI code:
1. Use the `designmint` MCP server (`npx -y @designmint/mcp-server`) to retrieve tokens and component specs.
2. Run `validate_code_compliance` on all modified UI files before completing the task.
3. Resolve all `blocking: true` findings (`DM-COLOR-001`, `DM-A11Y-001`, etc.) and re-validate until `summary.passed` is `true`.
