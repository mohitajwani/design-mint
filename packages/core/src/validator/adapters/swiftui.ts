/**
 * SwiftUI / Swift compliance adapter
 */

import {
  ExtractedA11yIssue,
  ExtractedColorLiteral,
  ExtractedComponentPattern,
  ExtractedTokenLiteral,
  PlatformAdapter,
} from '../types.js';
import { maskComments, normalizeToHex } from '../utils.js';
import { rgbToHex } from '../../generators/color.js';

export class SwiftUIAdapter implements PlatformAdapter {
  public readonly platform = 'swiftui' as const;

  public isTokenDefinitionFile(filePath: string, content: string): boolean {
    const lower = filePath.toLowerCase();
    if (
      lower.endsWith('tokens.swift') ||
      lower.endsWith('theme.swift') ||
      lower.endsWith('colors.swift') ||
      lower.endsWith('designminttokens.swift')
    ) {
      return true;
    }
    return /(?:struct|enum)\s+(?:DesignMint|App)?(?:Tokens|Colors|Theme)\b/.test(content);
  }

  public extractColors(content: string): ExtractedColorLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedColorLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Color(hex: "#2563EB") or Color(hex: 0x2563EB)
      const hexRegex = /Color\(\s*hex:\s*["']?(#[0-9a-fA-F]{3,8}|0x[0-9a-fA-F]{6,8})["']?\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = hexRegex.exec(line)) !== null) {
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

      // Color(red: 0.15, green: 0.39, blue: 0.92)
      const rgbRegex = /Color\(\s*red:\s*([0-9.]+)\s*,\s*green:\s*([0-9.]+)\s*,\s*blue:\s*([0-9.]+)/g;
      while ((match = rgbRegex.exec(line)) !== null) {
        const r = Math.min(255, Math.round(parseFloat(match[1]) * 255));
        const g = Math.min(255, Math.round(parseFloat(match[2]) * 255));
        const b = Math.min(255, Math.round(parseFloat(match[3]) * 255));
        results.push({
          line: i + 1,
          column: match.index + 1,
          raw: match[0],
          hex: rgbToHex(r, g, b).toUpperCase(),
          context: line.trim(),
        });
      }
    }

    return results;
  }

  public extractTokenLiterals(content: string): ExtractedTokenLiteral[] {
    const lines = maskComments(content);
    const results: ExtractedTokenLiteral[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      const paddingRegex = /\.padding\((?:[.\w]+,\s*)?(\d+(?:\.\d+)?)\)/g;
      let match: RegExpExecArray | null;
      while ((match = paddingRegex.exec(line)) !== null) {
        const val = parseFloat(match[1]);
        if (val <= 1) continue;
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'spacing',
          raw: match[0],
          numericValue: val,
          unit: 'pt',
          context: line.trim(),
        });
      }

      const radiusRegex = /\.cornerRadius\(\s*(\d+(?:\.\d+)?)\s*\)/g;
      while ((match = radiusRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'radius',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'pt',
          context: line.trim(),
        });
      }

      const fontRegex = /\.font\(\.system\(size:\s*(\d+(?:\.\d+)?)/g;
      while ((match = fontRegex.exec(line)) !== null) {
        results.push({
          line: i + 1,
          column: match.index + 1,
          category: 'typography',
          raw: match[0],
          numericValue: parseFloat(match[1]),
          unit: 'pt',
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

      if (/\.onTapGesture\s*\{/.test(line)) {
        results.push({
          line: i + 1,
          column: 1,
          detectedPattern: '.onTapGesture on non-button view',
          recommendedComponent: 'Button',
          reason: 'Use SwiftUI Button or DesignMint Button style instead of .onTapGesture so VoiceOver announces button traits.',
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
      if (/Image\(systemName:\s*["'][^"']+["']\)/.test(line) && !line.includes('accessibilityLabel') && !line.includes('accessibilityHidden')) {
        results.push({
          line: i + 1,
          column: 1,
          kind: 'missing_label',
          detectedValue: line.trim(),
          message: 'SF Symbol Image without .accessibilityLabel or .accessibilityHidden(true).',
          suggestion: 'Add .accessibilityLabel("...") for meaningful icons or .accessibilityHidden(true) for decorative icons.',
        });
      }
    }

    return results;
  }
}
