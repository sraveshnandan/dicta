'use strict';

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version;

const checks = [];
function check(label, ok, detail = '') {
  checks.push({ label, ok: Boolean(ok), detail });
}

// 1. macOS Hardened Runtime & Entitlements
const entPath = path.join(rootDir, 'scripts', 'entitlements.mac.plist');
const entExists = fs.existsSync(entPath);
const entXml = entExists ? fs.readFileSync(entPath, 'utf8') : '';
check('macOS entitlements plist exists', entExists);
check(
  'macOS entitlements include JIT, unsigned-exec-memory, audio-input, apple-events',
  [
    'com.apple.security.cs.allow-jit',
    'com.apple.security.cs.allow-unsigned-executable-memory',
    'com.apple.security.device.audio-input',
    'com.apple.security.automation.apple-events'
  ].every((key) => entXml.includes(key))
);
check(
  'package.json build.mac configures hardenedRuntime & entitlements',
  pkg.build?.mac?.hardenedRuntime === true &&
    pkg.build?.mac?.entitlements === 'scripts/entitlements.mac.plist' &&
    pkg.build?.mac?.entitlementsInherit === 'scripts/entitlements.mac.plist'
);

check(
  'package.json build.appx configures Microsoft Store Product Identity (XML-safe)',
  pkg.build?.appx?.identityName === 'SraveshNandan.DictaVoiceDictation' &&
    pkg.build?.appx?.publisher === 'CN=C97B1F01-67E1-4BAA-9CF3-553918FC56C8' &&
    pkg.build?.appx?.publisherDisplayName === 'Sravesh Nandan' &&
    ![pkg.description, pkg.productName, pkg.build?.appx?.displayName, pkg.build?.appx?.publisherDisplayName]
      .some((v) => /[&<>]/.test(String(v || '')))
);

// 2. GitHub Actions Release Workflow (Checksums + Provenance + Signing)
const wfPath = path.join(rootDir, '.github', 'workflows', 'release.yml');
const wf = fs.existsSync(wfPath) ? fs.readFileSync(wfPath, 'utf8') : '';
check(
  'release.yml grants id-token & attestations write permissions',
  wf.includes('id-token: write') && wf.includes('attestations: write')
);
check(
  'release.yml generates SHA256SUMS and runs actions/attest-build-provenance@v2',
  wf.includes('SHA256SUMS-') && wf.includes('actions/attest-build-provenance@v2')
);
check(
  'release.yml passes signing/notarization secrets safely (no empty CSC_LINK env footgun)',
  ['CSC_LINK', 'WIN_CSC_LINK', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'].every((s) =>
    wf.includes(s)
  ) && !/^\s+CSC_LINK:\s*\$\{\{\s*secrets\.CSC_LINK\s*\}\}/m.test(wf)
);

// 3. Packaging Manifests Match package.json Version
const pkgbuild = fs.readFileSync(path.join(rootDir, 'scripts', 'packaging', 'PKGBUILD'), 'utf8');
const cask = fs.readFileSync(path.join(rootDir, 'scripts', 'packaging', 'dicta.rb'), 'utf8');
const winget = fs.readFileSync(path.join(rootDir, 'scripts', 'packaging', 'dicta.winget.yaml'), 'utf8');

check(`PKGBUILD pkgver matches ${version}`, pkgbuild.includes(`pkgver=${version}`), `expected pkgver=${version}`);
check(`dicta.rb version matches ${version}`, cask.includes(`version "${version}"`), `expected version "${version}"`);
check(
  `dicta.winget.yaml PackageVersion matches ${version}`,
  winget.includes(`PackageVersion: ${version}`),
  `expected PackageVersion: ${version}`
);

let failed = 0;
for (const c of checks) {
  if (c.ok) {
    console.log(`✔ ${c.label}`);
  } else {
    failed += 1;
    console.error(`✖ ${c.label}${c.detail ? ` (${c.detail})` : ''}`);
  }
}

if (failed > 0) {
  console.error(`\nRelease readiness check failed (${failed} issue${failed === 1 ? '' : 's'}).`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} Phase 3 release readiness checks passed for v${version}.`);
