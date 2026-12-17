/**
 * Web / CSS / React compliance adapter
 */

import {
  ExtractedA11yIssue,
  ExtractedColorLiteral,
  ExtractedComponentPattern,
  ExtractedTokenLiteral,
  PlatformAdapter,
} from '../types.js';
import { maskComments, normalizeToHex } from '../utils.js';

export class WebAdapter implements PlatformAdapter {
  public readonly platform = 'web' as const;

  public isTokenDefinitionFile(filePath: string, content: string): boolean {
    const lower = filePath.toLowerCase();
    if (
      lower.endsWith('tokens.css') ||
      lower.endsWith('theme.css') ||
      lower.endsWith('variables.css') ||
      lower.endsWith('tailwind.config.js') ||
      lower.endsWith('tailwind.config.ts')
    ) {
      return true;
    }
    return /:root\s*\{[\s\S]*--dm-/.test(content);
  }

  public extractColors(content: string): ExtractedColorLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedColorLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Skip CSS custom property definitions (--foo: #...)
      if (/^\s*--[\w-]+\s*:/.test(line)) continue;

      const colorRegex = /(#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[\d.]+)?\s*\))/g;
      let match: RegExpExecArray | null;
      while ((match = colorRegex.exec(line)) !== null) {
        const hex = normalizeToHex(match[1]);
        if (hex) {
          results.push({
            line: i + 1,
            column: match.index + 1,
            raw: match[1],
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
      if (/^\s*--[\w-]+\s*:/.test(line)) continue;

      const spacingRegex = /(?:padding|margin|gap)(?:-(?:top|right|bottom|left))?\s*:\s*(\d+(?:\.\d+)?)px\b/g;
      let match: RegExpExecArray | null;
      while ((match = spacingRegex.exec(line)) !== null) {
        const val = parseFloat(match[1]);
        if (val <= 1) continue;
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'spacing',
          raw: match[0],
          numericValue: val,
          unit: 'px',
          context: line.trim(),
        });
      }

      const radiusRegex = /border-radius\s*:\s*(\d+(?:\.\d+)?)px\b/g;
      while ((match = radiusRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'radius',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'px',
          context: line.trim(),
        });
      }

      const fontRegex = /font-size\s*:\s*(\d+(?:\.\d+)?)px\b/g;
      while ((match = fontRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'typography',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'px',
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

      if (/<(?:div|span)\b[^>]*\bonClick\s*=/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          detectedPattern: 'Clickable <div> or <span>',
          recommendedComponent: 'Button',
          reason: 'Use a semantic <button> or DesignMint Button instead of a clickable <div>/<span> for keyboard focus and ARIA semantics.',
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

      if (/<img\b[^>]*>/i.test(line) && !/\balt\s*=/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          kind: 'missing_label',
          detectedValue: line.trim(),
          message: '<img> element is missing an alt attribute.',
          suggestion: 'Add alt="description" for informative images or alt="" for decorative images.',
        });
      }

      // Detect inline style with both color and backgroundColor hexes on the same line
      const fgMatch = line.match(/\bcolor\s*:\s*['"]?(#[0-9a-fA-F]{3,6})['"]?/);
      const bgMatch = line.match(/\bbackground(?:-color|Color)?\s*:\s*['"]?(#[0-9a-fA-F]{3,6})['"]?/);
      if (fgMatch && bgMatch) {
        const fgHex = normalizeToHex(fgMatch[1]);
        const bgHex = normalizeToHex(bgMatch[1]);
        if (fgHex && bgHex) {
          results.push({
            line: i + 1,
            column: 1,
            kind: 'contrast',
            detectedValue: `${fgHex} on ${bgHex}`,
            fgHex,
            bgHex,
            message: 'Inline foreground/background color pair detected.',
            suggestion: 'Verify WCAG 2.2 contrast ratio.',
          });
        }
      }
    }

    return results;
  }
}
