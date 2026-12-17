---
name: design-mint
description: Generate, query, and validate UI code against DesignMint design tokens, component specifications, and WCAG 2.2 accessibility requirements. Use when building UI screens, choosing components, checking contrast, exporting platform tokens (Compose, SwiftUI, Flutter, Web), or validating UI code compliance.
---

# DesignMint Skill

Use the `designmint` MCP server tools to keep generated UI consistent with the active design system and WCAG 2.2 AA/AAA accessibility standards.

## Workflow

1. **Retrieve Design Context**:
   - Call `generate_design_system` or `suggest_palette` to obtain brand tokens.
   - Call `recommend_component` and `get_component` before implementing UI controls.
   - Call `export_tokens` for platform-specific code (`compose`, `compose-multiplatform`, `swift`, `flutter`, `css`, `tailwind`, `dtcg`).
2. **Implement UI**:
   - Use DesignMint tokens and recommended components instead of hard-coded hex colors, arbitrary spacing, or custom-built standard controls.
3. **Mandatory Compliance Gate**:
   - Before finishing any UI task, call `validate_code_compliance` with the target `platform` (`compose`, `swiftui`, `flutter`, `web`) and the modified `files`.
   - If `summary.passed` is `false` (any `blocking: true` findings such as `DM-COLOR-001` or `DM-A11Y-001`), fix the violations and re-run `validate_code_compliance` until `summary.passed` is `true`.
   - Use `// designmint-ignore <RULE_ID>: <reason>` only for legitimate exceptions.
