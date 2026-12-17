# DesignMint Code Compliance Validator (`validate_code_compliance`)

`validate_code_compliance` is an MCP tool that enables AI coding agents to validate generated or modified UI code against DesignMint's active design tokens, component specifications, and WCAG 2.2 accessibility requirements.

## Supported Platforms
- `compose` (aliases: `kotlin`, `android`, `compose-multiplatform`)
- `swiftui` (aliases: `swift`, `ios`)
- `flutter` (aliases: `dart`)
- `web` (aliases: `css`, `react`, `html`, `tsx`, `jsx`)

## Input Schema

```json
{
  "platform": "compose",
  "files": [
    {
      "path": "LoginScreen.kt",
      "content": "source code supplied by the agent"
    }
  ],
  "checks": ["colors", "tokens", "components", "accessibility"],
  "strictness": "standard",
  "primaryColor": "#2563EB",
  "compliance": "AA",
  "exceptions": {
    "excludePaths": ["generated/"],
    "approvedColors": ["#FFFFFF"],
    "approvedComponents": ["Button"]
  }
}
```

## Validation Rules
- **`DM-COLOR-001`**: Detects hard-coded hex, RGB/RGBA, and platform color literals (`Color(0xFF...)`, `Color(hex: ...)`) and maps them to the nearest DesignMint color token.
- **`DM-TOKEN-001`**: Detects hard-coded spacing, border-radius, and typography literals and suggests the nearest DesignMint token.
- **`DM-COMP-001`**: Identifies duplicated UI patterns (e.g., clickable `<div>` / `Box` / `GestureDetector`, `BasicTextField`) and recommends the corresponding DesignMint component.
- **`DM-A11Y-001`**: Reuses `checkContrast` and `suggestAccessibleColor` for WCAG 2.2 AA/AAA contrast checks and flags missing accessible labels (`alt`, `contentDescription`, `accessibilityLabel`, `tooltip`).

## Inline Suppressions
Suppressions are traceable and recorded in `suppressed_findings`:

```kotlin
// designmint-ignore DM-COLOR-001: Platform-specific chart colour
val seriesColor = Color(0xFF2F7E47)
```

## Limitations
- Read-only analysis: the validator never modifies source files; the coding agent applies corrections and re-validates.
- Uses deterministic pattern-based platform adapters rather than full compiler ASTs, so multi-line expressions or dynamic runtime values may not be evaluated.
