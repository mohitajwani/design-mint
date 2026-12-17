/**
 * Compose / Kotlin compliance adapter
 */

import {
  ExtractedA11yIssue,
  ExtractedColorLiteral,
  ExtractedComponentPattern,
  ExtractedTokenLiteral,
  PlatformAdapter,
} from '../types.js';
import { maskComments, normalizeToHex } from '../utils.js';

export class ComposeAdapter implements PlatformAdapter {
  public readonly platform = 'compose' as const;

  public isTokenDefinitionFile(filePath: string, content: string): boolean {
    const lower = filePath.toLowerCase();
    if (
      lower.endsWith('theme.kt') ||
      lower.endsWith('color.kt') ||
      lower.endsWith('colors.kt') ||
      lower.endsWith('tokens.kt') ||
      lower.endsWith('designminttheme.kt')
    ) {
      return true;
    }
    return /object\s+(?:DesignMint|App)?(?:Colors|Tokens|Theme)\b/.test(content);
  }

  public extractColors(content: string): ExtractedColorLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedColorLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Match Color(0xFF2F7E47)
      const colorRegex = /Color\(\s*(0x[0-9a-fA-F]{6,8})\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = colorRegex.exec(line)) !== null) {
        const hex = normalizeToHex(match[1]);
        if (hex) {
          results.push({
            line: i + 1,
            column: match.index + 1,
            raw: match[0],
            hex,
            context: line.trim(),
          });
        }
      }
    }

    return results;
  }

  public extractTokenLiterals(content: string): ExtractedTokenLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedTokenLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Corner radius: RoundedCornerShape(12.dp)
      const radiusRegex = /RoundedCornerShape\(\s*(\d+(?:\.\d+)?)\.dp\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = radiusRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'radius',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'dp',
          context: line.trim(),
        });
      }

      // Spacing: .padding(13.dp) or spacedBy(15.dp)
      const spacingRegex = /(?:padding|spacedBy|width|height|size)\(\s*(\d+(?:\.\d+)?)\.dp\s*\)/g;
      while ((match = spacingRegex.exec(line)) !== null) {
        const val = parseFloat(match[1]);
        // Skip 0.dp / 1.dp hairline borders
        if (val <= 1) continue;
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'spacing',
          raw: match[0],
          numericValue: val,
          unit: 'dp',
          context: line.trim(),
        });
      }

      // Typography: fontSize = 15.sp
      const fontRegex = /fontSize\s*=\s*(\d+(?:\.\d+)?)\.sp\b/g;
      while ((match = fontRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'typography',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'sp',
          context: line.trim(),
        });
      }
    }

    return results;
  }

  public extractComponentPatterns(content: string): ExtractedComponentPattern[] {
    const lines = maskComments(content);
    const results: ExtractedComponentPattern[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Custom clickable Box/Surface/Row acting as a Button
      if (/(?:Box|Surface|Row)\s*\([^)]*\.clickable\s*\(/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          detectedPattern: 'Clickable Box/Surface/Row',
          recommendedComponent: 'Button',
          reason: 'Use DesignMint Button (or IconButton) instead of a raw clickable container to preserve min 44dp touch target and semantics.',
          confident: false,
          context: line.trim(),
        });
      }

      // BasicTextField instead of DesignMint Input
      if (/\bBasicTextField\s*\(/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          detectedPattern: 'BasicTextField',
          recommendedComponent: 'Input',
          reason: 'Use DesignMint Input component for consistent label, helper text, error state, and focus ring.',
          confident: true,
          context: line.trim(),
        });
      }
    }

    return results;
  }

  public extractA11yIssues(content: string): ExtractedA11yIssue[] {
    const lines = maskComments(content);
    const results: ExtractedA11yIssue[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Icon(..., contentDescription = null)
      if (/Icon\s*\([^)]*contentDescription\s*=\s*null/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          kind: 'missing_label',
          detectedValue: line.trim(),
          message: 'Icon has contentDescription = null; verify whether it is decorative or requires an accessible label for TalkBack.',
          suggestion: 'Provide a descriptive contentDescription string for interactive or informative icons.',
        });
      }
    }

    return results;
  }
}
