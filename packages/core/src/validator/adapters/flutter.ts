/**
 * Flutter / Dart compliance adapter
 */

import {
  ExtractedA11yIssue,
  ExtractedColorLiteral,
  ExtractedComponentPattern,
  ExtractedTokenLiteral,
  PlatformAdapter,
} from '../types.js';
import { maskComments, normalizeToHex } from '../utils.js';

export class FlutterAdapter implements PlatformAdapter {
  public readonly platform = 'flutter' as const;

  public isTokenDefinitionFile(filePath: string, content: string): boolean {
    const lower = filePath.toLowerCase();
    if (
      lower.endsWith('theme.dart') ||
      lower.endsWith('colors.dart') ||
      lower.endsWith('tokens.dart') ||
      lower.endsWith('design_mint_theme.dart')
    ) {
      return true;
    }
    return /class\s+(?:DesignMint|App)?(?:Colors|Tokens|Theme)\b/.test(content);
  }

  public extractColors(content: string): ExtractedColorLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedColorLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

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

      const edgeRegex = /EdgeInsets\.(?:all|symmetric|only)\([^)]*?(\d+(?:\.\d+)?)/g;
      let match: RegExpExecArray | null;
      while ((match = edgeRegex.exec(line)) !== null) {
        const val = parseFloat(match[1]);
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

      const radiusRegex = /BorderRadius\.circular\(\s*(\d+(?:\.\d+)?)\s*\)/g;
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

      const fontRegex = /fontSize:\s*(\d+(?:\.\d+)?)/g;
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

      if (/GestureDetector\s*\(/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          detectedPattern: 'GestureDetector',
          recommendedComponent: 'Button',
          reason: 'Prefer ElevatedButton/FilledButton or DesignMint Button over raw GestureDetector for ink ripple, focus, and semantics.',
          confident: false,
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
      if (/IconButton\s*\(/.test(line) && !line.includes('tooltip')) {
        results.push({
          line: i + 1,
          column: 1,
          kind: 'missing_label',
          detectedValue: line.trim(),
          message: 'IconButton without tooltip property; screen readers may lack an accessible action label.',
          suggestion: 'Add tooltip: "Describe action" to IconButton.',
        });
      }
    }

    return results;
  }
}
