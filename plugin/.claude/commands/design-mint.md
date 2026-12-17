Use DesignMint MCP tools to design, implement, and validate UI code.

1. Query `generate_design_system` or `suggest_palette` for brand tokens.
2. Call `recommend_component` / `get_component` before building UI controls.
3. Run `validate_code_compliance` on all modified UI files (`compose`, `swiftui`, `flutter`, `web`).
4. Fix any `blocking: true` findings and re-run `validate_code_compliance` until `summary.passed` is `true`.

User request: $ARGUMENTS
