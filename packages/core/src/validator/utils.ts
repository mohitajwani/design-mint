/**
 * Shared deterministic utilities for code compliance validation
 */

import { DesignSystem } from '../engine/generator.js';
import { hexToRgb, rgbToHex } from '../generators/color.js';
import { InlineSuppression, RuleId } from './types.js';

const VALID_RULES: ReadonlySet<string> = new Set([
  'DM-COLOR-001',
  'DM-TOKEN-001',
  'DM-COMP-001',
  'DM-A11Y-001',
  'ALL',
]);

/**
 * Parses inline suppressions such as:
 *   // designmint-ignore DM-COLOR-001: Platform-specific chart colour
 *   /* designmint-ignore DM-COMP-001: Legacy wrapper *\/
 * Applies to the same line (trailing comment) or the next line (leading comment).
 */
export function parseInlineSuppressions(content: string): InlineSuppression[] {
  const suppressions: InlineSuppression[] = [];
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    const match = lineText.match(/designmint-ignore\s+(DM-(?:COLOR|TOKEN|COMP|A11Y)-001|ALL)\s*(?::\s*(.+?))?(?:\*\/|$)/i);
    if (!match) continue;

    const ruleId = match[1].toUpperCase() as RuleId | 'ALL';
    if (!VALID_RULES.has(ruleId)) continue;

    const reason = (match[2] || 'Suppressed inline without reason').trim();
    const trimmedBefore = lineText.slice(0, match.index).trim();
    const isCommentOnlyLine =
      trimmedBefore === '' || trimmedBefore === '//' || trimmedBefore === '/*' || trimmedBefore === '<!--';

    // If comment-only line, apply to the next line; otherwise apply to current line
    const targetLine = isCommentOnlyLine ? i + 2 : i + 1;
    suppressions.push({ line: targetLine, ruleId, reason });
  }

  return suppressions;
}

/**
 * Checks if a finding at (line, ruleId) is suppressed by an inline directive.
 */
export function findSuppression(
  suppressions: InlineSuppression[],
  line: number,
  ruleId: RuleId
): InlineSuppression | undefined {
  return suppressions.find(
    (s) => s.line === line && (s.ruleId === ruleId || s.ruleId === 'ALL')
  );
}

/**
 * Returns a copy of lines with single-line and block comments replaced by spaces
 * (preserving line numbers and column offsets).
 */
export function maskComments(content: string): string[] {
  const lines = content.split(/\r?\n/);
  let inBlockComment = false;
  const masked: string[] = [];

  for (const line of lines) {
    let out = '';
    let i = 0;
    let inSingleQuote = false;
    let inDoubleQuote = false;

    while (i < line.length) {
      const ch = line[i];
      const next = line[i + 1];

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          out += '  ';
          i += 2;
          inBlockComment = false;
        } else {
          out += ' ';
          i++;
        }
        continue;
      }

      if (!inSingleQuote && !inDoubleQuote) {
        if (ch === '/' && next === '/') {
          out += ' '.repeat(line.length - i);
          break;
        }
        if (ch === '/' && next === '*') {
          out += '  ';
          i += 2;
          inBlockComment = true;
          continue;
        }
      }

      if (ch === "'" && !inDoubleQuote && line[i - 1] !== '\\') {
        inSingleQuote = !inSingleQuote;
      } else if (ch === '"' && !inSingleQuote && line[i - 1] !== '\\') {
        inDoubleQuote = !inDoubleQuote;
      }

      out += ch;
      i++;
    }
    masked.push(out);
  }

  return masked;
}

/**
 * Normalizes #RGB, #RRGGBB, 0xAARRGGBB, 0xRRGGBB, or rgb(r,g,b) into #RRGGBB uppercase.
 */
export function normalizeToHex(raw: string): string | null {
  const trimmed = raw.trim();

  // #RRGGBB or #RGB
  const hexMatch = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (hexMatch) {
    const body = hexMatch[1];
    if (body.length === 3) {
      return (
        '#' +
        body
          .split('')
          .map((c) => c + c)
          .join('')
          .toUpperCase()
      );
    }
    if (body.length === 6) {
      return '#' + body.toUpperCase();
    }
    // 8-digit hex (#RRGGBBAA) -> take RRGGBB
    return '#' + body.slice(0, 6).toUpperCase();
  }

  // 0xAARRGGBB (Compose / Flutter) or 0xRRGGBB
  const oxMatch = trimmed.match(/^0x([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/i);
  if (oxMatch) {
    const body = oxMatch[1];
    if (body.length === 8) {
      return '#' + body.slice(2).toUpperCase();
    }
    return '#' + body.toUpperCase();
  }

  // rgb(r, g, b) or rgba(r, g, b, a)
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) {
    const r = Math.min(255, parseInt(rgbMatch[1], 10));
    const g = Math.min(255, parseInt(rgbMatch[2], 10));
    const b = Math.min(255, parseInt(rgbMatch[3], 10));
    return rgbToHex(r, g, b).toUpperCase();
  }

  return null;
}

export interface NearestColorMatch {
  tokenName: string;
  hex: string;
  exact: boolean;
  distance: number;
}

/**
 * Finds the nearest DesignMint color token for a given #RRGGBB hex.
 */
export function findNearestColorToken(hex: string, ds: DesignSystem): NearestColorMatch {
  const target = hexToRgb(hex);
  let best: NearestColorMatch = {
    tokenName: 'primary.500',
    hex: ds.tokens.colors.primary['500'].hex,
    exact: false,
    distance: Infinity,
  };

  const palettes = ds.tokens.colors as Record<string, Record<string, { hex: string }>>;
  for (const [paletteName, scale] of Object.entries(palettes)) {
    if (!scale || typeof scale !== 'object') continue;
    for (const [step, token] of Object.entries(scale)) {
      if (!token || typeof token.hex !== 'string') continue;
      const cand = hexToRgb(token.hex);
      const dist = Math.sqrt(
        Math.pow(target.r - cand.r, 2) +
          Math.pow(target.g - cand.g, 2) +
          Math.pow(target.b - cand.b, 2)
      );
      if (dist < best.distance) {
        best = {
          tokenName: `${paletteName}.${step}`,
          hex: token.hex.toUpperCase(),
          exact: dist === 0,
          distance: dist,
        };
      }
    }
  }

  return best;
}

/**
 * Finds the nearest spacing token in DesignMint's spacing scale.
 */
export function findNearestSpacingToken(
  valuePx: number,
  ds: DesignSystem
): { tokenName: string; valuePx: number; exact: boolean } {
  let best = { tokenName: 'space-4', valuePx: 16, exact: false };
  let minDiff = Infinity;

  const spacing = ds.tokens.spacing as Record<string, { name: string; valuePx: number }>;
  for (const [key, token] of Object.entries(spacing)) {
    if (!token || typeof token.valuePx !== 'number') continue;
    const diff = Math.abs(valuePx - token.valuePx);
    if (diff < minDiff) {
      minDiff = diff;
      best = {
        tokenName: `spacing.${key}`,
        valuePx: token.valuePx,
        exact: diff === 0,
      };
    }
  }
  return best;
}

/**
 * Finds the nearest border radius token in DesignMint's border radii scale.
 */
export function findNearestRadiusToken(
  valuePx: number,
  ds: DesignSystem
): { tokenName: string; valuePx: number; exact: boolean } {
  let best = { tokenName: 'borders.radii.md', valuePx: 8, exact: false };
  let minDiff = Infinity;

  const radii = (ds.tokens.borders?.radii || {}) as Record<string, { name: string; valuePx: number }>;
  for (const [key, token] of Object.entries(radii)) {
    if (!token || typeof token.valuePx !== 'number') continue;
    const diff = Math.abs(valuePx - token.valuePx);
    if (diff < minDiff) {
      minDiff = diff;
      best = {
        tokenName: `borders.radii.${key}`,
        valuePx: token.valuePx,
        exact: diff === 0,
      };
    }
  }
  return best;
}

/**
 * Finds the nearest typography fontSize token.
 */
export function findNearestTypographyToken(
  valuePx: number,
  ds: DesignSystem
): { tokenName: string; sizePx: number; exact: boolean } {
  let best = { tokenName: 'typography.sizes.base', sizePx: 16, exact: false };
  let minDiff = Infinity;

  const sizes = (ds.tokens.typography?.sizes || {}) as Record<string, { sizePx: number }>;
  for (const [key, token] of Object.entries(sizes)) {
    if (!token || typeof token.sizePx !== 'number') continue;
    const diff = Math.abs(valuePx - token.sizePx);
    if (diff < minDiff) {
      minDiff = diff;
      best = {
        tokenName: `typography.sizes.${key}`,
        sizePx: token.sizePx,
        exact: diff === 0,
      };
    }
  }
  return best;
}
