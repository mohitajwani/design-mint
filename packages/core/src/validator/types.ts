/**
 * Types and contracts for the DesignMint Code Compliance Validator
 */

export type SupportedPlatform = 'compose' | 'swiftui' | 'flutter' | 'web';

export type ComplianceCheckCategory = 'colors' | 'tokens' | 'components' | 'accessibility';

export type StrictnessLevel = 'relaxed' | 'standard' | 'strict';

export type RuleId = 'DM-COLOR-001' | 'DM-TOKEN-001' | 'DM-COMP-001' | 'DM-A11Y-001';

export type FindingSeverity = 'error' | 'warning' | 'info';

export interface SourceFileInput {
  path: string;
  content: string;
}

export interface ComplianceExceptionConfig {
  /** Glob-like substrings or path prefixes to skip (e.g. "generated/", ".g.kt", "Theme.kt") */
  excludePaths?: string[];
  /** Approved hex colors that should not be flagged (e.g. ["#FFFFFF", "#000000"]) */
  approvedColors?: string[];
  /** Approved custom component names that should not trigger DM-COMP-001 */
  approvedComponents?: string[];
  /** Override default severity per rule ID */
  severityOverrides?: Partial<Record<RuleId, FindingSeverity>>;
}

export interface ValidateCodeComplianceInput {
  platform: SupportedPlatform | string;
  files: SourceFileInput[];
  checks?: ComplianceCheckCategory[];
  strictness?: StrictnessLevel;
  /** Optional primary brand hex to build the active DesignMint token set (defaults to #2563EB) */
  primaryColor?: string;
  /** Target WCAG compliance level (defaults to AA) */
  compliance?: 'AA' | 'AAA';
  /** Exception and suppression configuration */
  exceptions?: ComplianceExceptionConfig;
}

export interface ComplianceFinding {
  rule_id: RuleId;
  severity: FindingSeverity;
  file: string;
  line: number;
  column?: number;
  message: string;
  detected_value: string;
  recommended_token?: string;
  recommended_component?: string;
  suggestion: string;
  blocking: boolean;
  metadata?: Record<string, unknown>;
}

export interface SuppressedFinding {
  rule_id: RuleId;
  file: string;
  line: number;
  reason: string;
  detected_value: string;
}

export interface ComplianceSummary {
  files_scanned: number;
  files_skipped: number;
  violations: number;
  errors: number;
  warnings: number;
  suppressed: number;
  passed: boolean;
  platform: SupportedPlatform;
  strictness: StrictnessLevel;
}

export interface ComplianceReport {
  summary: ComplianceSummary;
  findings: ComplianceFinding[];
  suppressed_findings: SuppressedFinding[];
}

export interface ExtractedColorLiteral {
  line: number;
  column: number;
  raw: string;
  hex: string;
  context: string;
}

export interface ExtractedTokenLiteral {
  line: number;
  column: number;
  category: 'spacing' | 'radius' | 'typography' | 'elevation';
  raw: string;
  numericValue: number;
  unit: string;
  context: string;
}

export interface ExtractedComponentPattern {
  line: number;
  column: number;
  detectedPattern: string;
  recommendedComponent: string;
  reason: string;
  confident: boolean;
  context: string;
}

export interface ExtractedA11yIssue {
  line: number;
  column: number;
  kind: 'contrast' | 'missing_label' | 'color_only_status';
  detectedValue: string;
  fgHex?: string;
  bgHex?: string;
  message: string;
  suggestion: string;
}

export interface InlineSuppression {
  line: number;
  ruleId: RuleId | 'ALL';
  reason: string;
}

export interface PlatformAdapter {
  readonly platform: SupportedPlatform;
  isTokenDefinitionFile(filePath: string, content: string): boolean;
  extractColors(content: string): ExtractedColorLiteral[];
  extractTokenLiterals(content: string): ExtractedTokenLiteral[];
  extractComponentPatterns(content: string): ExtractedComponentPattern[];
  extractA11yIssues(content: string): ExtractedA11yIssue[];
}
