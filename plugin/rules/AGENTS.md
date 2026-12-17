# DesignMint Compliance Rule

When creating or modifying UI code (Compose, SwiftUI, Flutter, or Web):
1. Query DesignMint tokens and component specs via MCP before writing UI code.
2. Run `validate_code_compliance` on all modified UI files.
3. Do not consider the task complete while `validate_code_compliance` reports `summary.passed === false` (`blocking: true` findings).
