import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateCodeCompliance } from '../dist/index.js';

describe('DesignMint Code Compliance Validator', () => {
  it('1. Detects hard-coded colours in Compose and maps exact/nearest tokens', () => {
    const report = validateCodeCompliance({
      platform: 'compose',
      primaryColor: '#2563EB',
      files: [
        {
          path: 'LoginScreen.kt',
          content: `
            @Composable
            fun LoginScreen() {
              Box(modifier = Modifier.background(Color(0xFF2563EB))) {
                Text("Sign In", color = Color(0xFF2F7E47))
              }
            }
          `,
        },
      ],
      checks: ['colors'],
    });

    assert.equal(report.summary.files_scanned, 1);
    assert.equal(report.summary.errors, 2);
    assert.equal(report.summary.passed, false);
    assert.equal(report.findings[0].rule_id, 'DM-COLOR-001');
    assert.equal(report.findings[0].recommended_token, 'primary.500');
    assert.equal(report.findings[0].blocking, true);
    assert.equal(report.findings[1].rule_id, 'DM-COLOR-001');
  });

  it('2. Detects hard-coded spacing, radius, and typography tokens (DM-TOKEN-001)', () => {
    const report = validateCodeCompliance({
      platform: 'compose',
      files: [
        {
          path: 'CardView.kt',
          content: `
            Box(
              modifier = Modifier
                .padding(16.dp)
                .clip(RoundedCornerShape(12.dp))
            ) {
              Text("Title", fontSize = 16.sp)
            }
          `,
        },
      ],
      checks: ['tokens'],
    });

    assert.equal(report.summary.warnings, 3);
    assert.equal(report.findings[0].rule_id, 'DM-TOKEN-001');
    assert.equal(report.findings[0].recommended_token, 'spacing.space-4');
    assert.equal(report.findings[1].recommended_token, 'borders.radii.lg');
    assert.equal(report.findings[2].recommended_token, 'typography.sizes.base');
  });

  it('3. Detects duplicated component patterns (DM-COMP-001) and respects approvedComponents', () => {
    const code = `
      export function CustomAction() {
        return <div onClick={() => alert('hi')}>Submit</div>;
      }
    `;

    const flagged = validateCodeCompliance({
      platform: 'web',
      files: [{ path: 'CustomAction.tsx', content: code }],
      checks: ['components'],
    });

    assert.equal(flagged.findings.length, 1);
    assert.equal(flagged.findings[0].rule_id, 'DM-COMP-001');
    assert.equal(flagged.findings[0].recommended_component, 'Button');

    const approved = validateCodeCompliance({
      platform: 'web',
      files: [{ path: 'CustomAction.tsx', content: code }],
      checks: ['components'],
      exceptions: { approvedComponents: ['Button'] },
    });

    assert.equal(approved.findings.length, 0);
    assert.equal(approved.summary.passed, true);
  });

  it('4. Reuses WCAG 2.2 contrast validation for accessibility checks (DM-A11Y-001)', () => {
    const report = validateCodeCompliance({
      platform: 'web',
      files: [
        {
          path: 'Banner.tsx',
          content: `
            <div style={{ color: '#9CA3AF', backgroundColor: '#FFFFFF' }}>Low contrast</div>
            <img src="logo.png" />
          `,
        },
      ],
      checks: ['accessibility'],
    });

    assert.equal(report.findings.length, 2);
    assert.equal(report.findings[0].rule_id, 'DM-A11Y-001');
    assert.equal(report.findings[0].severity, 'error');
    assert.equal(report.findings[0].blocking, true);
    assert.equal(report.findings[1].rule_id, 'DM-A11Y-001');
    assert.equal(report.findings[1].severity, 'warning');
  });

  it('5. Supports SwiftUI and Flutter platform adapters', () => {
    const swiftReport = validateCodeCompliance({
      platform: 'swiftui',
      files: [
        {
          path: 'ProfileView.swift',
          content: `
            Text("Hello")
              .padding(16)
              .foregroundColor(Color(hex: "#2563EB"))
          `,
        },
      ],
    });
    assert.ok(swiftReport.findings.some((f) => f.rule_id === 'DM-COLOR-001'));
    assert.ok(swiftReport.findings.some((f) => f.rule_id === 'DM-TOKEN-001'));

    const flutterReport = validateCodeCompliance({
      platform: 'flutter',
      files: [
        {
          path: 'home_screen.dart',
          content: `
            Container(
              padding: EdgeInsets.all(16),
              color: Color(0xFF2563EB),
            )
          `,
        },
      ],
    });
    assert.ok(flutterReport.findings.some((f) => f.rule_id === 'DM-COLOR-001'));
    assert.ok(flutterReport.findings.some((f) => f.rule_id === 'DM-TOKEN-001'));
  });

  it('6. Supports inline suppressions, excludePaths, approvedColors, and token definition files', () => {
    const report = validateCodeCompliance({
      platform: 'compose',
      files: [
        {
          path: 'Theme.kt',
          content: `val Primary = Color(0xFF2563EB)`,
        },
        {
          path: 'generated/Icons.kt',
          content: `val Chart = Color(0xFF123456)`,
        },
        {
          path: 'Chart.kt',
          content: `
            // designmint-ignore DM-COLOR-001: Platform-specific chart colour
            val seriesColor = Color(0xFF2F7E47)
            val white = Color(0xFFFFFFFF)
          `,
        },
      ],
      exceptions: {
        excludePaths: ['generated/'],
        approvedColors: ['#FFFFFF'],
      },
    });

    assert.equal(report.summary.files_skipped, 2);
    assert.equal(report.summary.files_scanned, 1);
    assert.equal(report.summary.suppressed, 1);
    assert.equal(report.suppressed_findings[0].reason, 'Platform-specific chart colour');
    assert.equal(report.summary.violations, 0);
    assert.equal(report.summary.passed, true);
  });

  it('7. Ignores comments to prevent false positives', () => {
    const report = validateCodeCompliance({
      platform: 'web',
      files: [
        {
          path: 'styles.css',
          content: `
            /* Example hex #FF0000 and padding: 20px; */
            // Another comment #123456
            .btn { color: var(--dm-primary-500); }
          `,
        },
      ],
    });

    assert.equal(report.summary.violations, 0);
    assert.equal(report.summary.passed, true);
  });

  it('8. Handles large files and malformed source input deterministically', () => {
    const largeContent = Array.from({ length: 1500 }, (_, i) => `val x${i} = ${i}`).join('\n');
    const report = validateCodeCompliance({
      platform: 'compose',
      files: [
        { path: 'Large.kt', content: largeContent },
        { path: 'Broken.kt', content: 'fun Broken( {{{ Color(' },
      ],
    });

    assert.equal(report.summary.files_scanned, 2);
    assert.equal(report.summary.passed, true);
  });

  it('9. Registry recommends NumberInput, SearchBar, Skeleton, and CircularTimer', async () => {
    const { defaultRegistry } = await import('../dist/index.js');
    assert.equal(defaultRegistry.recommend('quantity stepper').recommendedComponent.name, 'NumberInput');
    assert.equal(defaultRegistry.recommend('search bar').recommendedComponent.name, 'SearchBar');
    assert.equal(defaultRegistry.recommend('loading skeleton').recommendedComponent.name, 'Skeleton');
    assert.equal(defaultRegistry.recommend('otp countdown timer').recommendedComponent.name, 'CircularTimer');
  });
});
