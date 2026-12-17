/**
 * DesignMint Code Compliance Validator Engine
 */

import { generateDesignSystem } from '../engine/generator.js';
import { defaultRegistry } from '../components/registry.js';
import { checkContrast, suggestAccessibleColor } from '../accessibility/contrast.js';
import { ComposeAdapter } from './adapters/compose.js';
import { SwiftUIAdapter } from './adapters/swiftui.js';
import { FlutterAdapter } from './adapters/flutter.js';
import { WebAdapter } from './adapters/web.js';
import {
  ComplianceCheckCategory,
  ComplianceFinding,
  ComplianceReport,
  FindingSeverity,
  PlatformAdapter,
  RuleId,
  StrictnessLevel,
  SuppressedFinding,
  SupportedPlatform,
  ValidateCodeComplianceInput,
} from './types.js';
import {
  findNearestColorToken,
  findNearestRadiusToken,
  findNearestSpacingToken,
  findNearestTypographyToken,
  findSuppression,
  normalizeToHex,
  parseInlineSuppressions,
} from './utils.js';

export * from './types.js';

const DEFAULT_CHECKS: ComplianceCheckCategory[] = [
  'colors',
  'tokens',
  'components',
  'accessibility',
];

export function normalizePlatform(raw: string): SupportedPlatform {
  const p = raw.trim().toLowerCase();
  if (p === 'compose' || p === 'kotlin' || p === 'android' || p === 'compose-multiplatform') {
    return 'compose';
  }
  if (p === 'swiftui' || p === 'swift' || p === 'ios') {
    return 'swiftui';
  }
  if (p === 'flutter' || p === 'dart') {
    return 'flutter';
  }
  if (p === 'web' || p === 'css' || p === 'react' || p === 'html' || p === 'tsx' || p === 'jsx') {
    return 'web';
  }
  throw new Error(
    `Unsupported platform "${raw}". Supported platforms: compose, swiftui, flutter, web.`
  );
}

function getAdapter(platform: SupportedPlatform): PlatformAdapter {
  switch (platform) {
    case 'compose':
      return new ComposeAdapter();
    case 'swiftui':
      return new SwiftUIAdapter();
    case 'flutter':
      return new FlutterAdapter();
    case 'web':
      return new WebAdapter();
  }
}

function resolveSeverity(
  ruleId: RuleId,
  defaultSeverity: FindingSeverity,
  strictness: StrictnessLevel,
  overrides?: Partial<Record<RuleId, FindingSeverity>>
): FindingSeverity {
  if (overrides && overrides[ruleId]) {
    return overrides[ruleId]!;
  }
  if (strictness === 'relaxed' && defaultSeverity === 'error') {
    return 'warning';
  }
  if (strictness === 'strict' && defaultSeverity === 'warning') {
    return 'error';
  }
  return defaultSeverity;
}

export function validateCodeCompliance(input: ValidateCodeComplianceInput): ComplianceReport {
  const platform = normalizePlatform(input.platform);
  const adapter = getAdapter(platform);
  const checks = new Set<ComplianceCheckCategory>(
    input.checks && input.checks.length > 0 ? input.checks : DEFAULT_CHECKS
  );
  const strictness: StrictnessLevel = input.strictness || 'standard';
  const complianceLevel = input.compliance || 'AA';
  const primaryColor = input.primaryColor || '#2563EB';
  const exceptions = input.exceptions || {};

  const approvedColors = new Set(
    (exceptions.approvedColors || []).map((c) => normalizeToHex(c) || c.toUpperCase())
  );
  const approvedComponents = new Set(
    (exceptions.approvedComponents || []).map((c) => c.toLowerCase())
  );
  const excludePaths = exceptions.excludePaths || [];

  const ds = generateDesignSystem({
    name: 'DesignMint Target',
    colors: { primary: primaryColor },
    accessibility: { compliance: complianceLevel },
  });

  const findings: ComplianceFinding[] = [];
  const suppressedFindings: SuppressedFinding[] = [];
  let filesScanned = 0;
  let filesSkipped = 0;

  const pushFinding = (
    finding: Omit<ComplianceFinding, 'blocking'> & { blocking?: boolean },
    suppressions: ReturnType<typeof parseInlineSuppressions>
  ) => {
    const sup = findSuppression(suppressions, finding.line, finding.rule_id);
    if (sup) {
      suppressedFindings.push({
        rule_id: finding.rule_id,
        file: finding.file,
        line: finding.line,
        reason: sup.reason,
        detected_value: finding.detected_value,
      });
      return;
    }

    const blocking =
      finding.blocking !== undefined ? finding.blocking : finding.severity === 'error';
    findings.push({ ...finding, blocking });
  };

  for (const file of input.files) {
    const isExcluded = excludePaths.some((pattern) => file.path.includes(pattern));
    if (isExcluded || adapter.isTokenDefinitionFile(file.path, file.content)) {
      filesSkipped++;
      continue;
    }

    filesScanned++;
    const suppressions = parseInlineSuppressions(file.content);

    // 1. DM-COLOR-001: Hard-coded colour detection
    if (checks.has('colors')) {
      const colors = adapter.extractColors(file.content);
      for (const c of colors) {
        if (approvedColors.has(c.hex)) continue;

        const nearest = findNearestColorToken(c.hex, ds);
        const severity = resolveSeverity(
          'DM-COLOR-001',
          'error',
          strictness,
          exceptions.severityOverrides
        );

        pushFinding(
          {
            rule_id: 'DM-COLOR-001',
            severity,
            file: file.path,
            line: c.line,
            column: c.column,
            message: nearest.exact
              ? `Hard-coded colour ${c.hex} matches DesignMint token "${nearest.tokenName}".`
              : `Hard-coded colour ${c.hex} detected; nearest DesignMint token is "${nearest.tokenName}" (${nearest.hex}).`,
            detected_value: c.raw,
            recommended_token: nearest.tokenName,
            suggestion: `Replace ${c.raw} with DesignMint token "${nearest.tokenName}" (${nearest.hex}).`,
          },
          suppressions
        );
      }
    }

    // 2. DM-TOKEN-001: Design-token compliance (spacing, radius, typography)
    if (checks.has('tokens')) {
      const literals = adapter.extractTokenLiterals(file.content);
      for (const lit of literals) {
        let recommendedToken = '';
        let exact = false;

        if (lit.category === 'spacing') {
          const match = findNearestSpacingToken(lit.numericValue, ds);
          recommendedToken = match.tokenName;
          exact = match.exact;
        } else if (lit.category === 'radius') {
          const match = findNearestRadiusToken(lit.numericValue, ds);
          recommendedToken = match.tokenName;
          exact = match.exact;
        } else if (lit.category === 'typography') {
          const match = findNearestTypographyToken(lit.numericValue, ds);
          recommendedToken = match.tokenName;
          exact = match.exact;
        }

        const severity = resolveSeverity(
          'DM-TOKEN-001',
          exact ? 'warning' : 'warning',
          strictness,
          exceptions.severityOverrides
        );

        pushFinding(
          {
            rule_id: 'DM-TOKEN-001',
            severity,
            file: file.path,
            line: lit.line,
            column: lit.column,
            message: `Hard-coded ${lit.category} value "${lit.raw}" detected.`,
            detected_value: lit.raw,
            recommended_token: recommendedToken,
            suggestion: `Use DesignMint token "${recommendedToken}" instead of literal "${lit.raw}".`,
          },
          suppressions
        );
      }
    }

    // 3. DM-COMP-001: Component compliance
    if (checks.has('components')) {
      const patterns = adapter.extractComponentPatterns(file.content);
      for (const pat of patterns) {
        if (approvedComponents.has(pat.recommendedComponent.toLowerCase())) continue;

        const compSpec = defaultRegistry.get(pat.recommendedComponent);
        const defaultSev: FindingSeverity = pat.confident ? 'warning' : 'warning';
        const severity = resolveSeverity(
          'DM-COMP-001',
          defaultSev,
          strictness,
          exceptions.severityOverrides
        );

        pushFinding(
          {
            rule_id: 'DM-COMP-001',
            severity,
            file: file.path,
            line: pat.line,
            column: pat.column,
            message: `Detected "${pat.detectedPattern}" which may duplicate DesignMint "${pat.recommendedComponent}".`,
            detected_value: pat.detectedPattern,
            recommended_component: pat.recommendedComponent,
            suggestion: pat.reason,
            metadata: compSpec
              ? {
                  category: compSpec.category,
                  accessibility: compSpec.accessibility,
                }
              : undefined,
          },
          suppressions
        );
      }
    }

    // 4. DM-A11Y-001: Accessibility validation (reusing checkContrast)
    if (checks.has('accessibility')) {
      const a11yIssues = adapter.extractA11yIssues(file.content);
      for (const issue of a11yIssues) {
        if (issue.kind === 'contrast' && issue.fgHex && issue.bgHex) {
          const contrast = checkContrast(issue.fgHex, issue.bgHex);
          const minRatio = complianceLevel === 'AAA' ? 7.0 : 4.5;
          if (contrast.ratio >= minRatio) continue;

          const suggestedFg = suggestAccessibleColor(issue.fgHex, issue.bgHex, minRatio);
          const severity = resolveSeverity(
            'DM-A11Y-001',
            'error',
            strictness,
            exceptions.severityOverrides
          );

          pushFinding(
            {
              rule_id: 'DM-A11Y-001',
              severity,
              file: file.path,
              line: issue.line,
              column: issue.column,
              message: `Contrast ratio ${contrast.ratio}:1 (${issue.fgHex} on ${issue.bgHex}) is below WCAG ${complianceLevel} minimum (${minRatio}:1).`,
              detected_value: issue.detectedValue,
              suggestion: `Adjust foreground colour to ${suggestedFg} or use an accessible DesignMint semantic token pair.`,
            },
            suppressions
          );
        } else {
          const severity = resolveSeverity(
            'DM-A11Y-001',
            'warning',
            strictness,
            exceptions.severityOverrides
          );
          pushFinding(
            {
              rule_id: 'DM-A11Y-001',
              severity,
              file: file.path,
              line: issue.line,
              column: issue.column,
              message: issue.message,
              detected_value: issue.detectedValue,
              suggestion: issue.suggestion,
            },
            suppressions
          );
        }
      }
    }
  }

  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.filter((f) => f.severity === 'warning').length;

  return {
    summary: {
      files_scanned: filesScanned,
      files_skipped: filesSkipped,
      violations: findings.length,
      errors,
      warnings,
      suppressed: suppressedFindings.length,
      passed: findings.filter((f) => f.blocking).length === 0,
      platform,
      strictness,
    },
    findings,
    suppressed_findings: suppressedFindings,
  };
}
