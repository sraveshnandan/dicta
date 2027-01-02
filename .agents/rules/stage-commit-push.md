---
trigger: always_on
description: Standard workflow whenever the user asks to stage, commit, and push changes.
---

# Stage, Commit, Push & Release Workflow

Whenever the user asks to **"stage commit and push"** (or equivalent), ALWAYS perform these steps in order before/during the push:

1. **Update `README.md`**: Add or update feature descriptions, screenshots (if UI changed), download table versions, and badges to reflect the changes.
2. **Update Changelog (Features / Major Changes Only)**: Only add or update a release entry in `web/src/app/changelog/page.tsx` when shipping user-facing product features, bug fixes, or major changes. Skip changelog updates for docs-only or repository-hygiene PRs.
3. **Update Landing Page (`web/`)**: Check `web/src/components/Footer.tsx`, `web/src/app/page.tsx`, `web/src/components/EcosystemSections.tsx`, and `web/src/components/stages/`—update version labels or feature highlights if the changes affect user-facing product capabilities.
4. **Verify**: Run `npm run verify:release`, `npm test`, and `cd web && npx tsc --noEmit && npm run build` so the release workflow config, desktop app, and static website pass with zero errors. Before tagging or pushing changes to `.github/workflows/release.yml`, validate the workflow YAML locally (syntax + `npm run verify:release` + local `electron-builder` dry-run/package check if workflow build steps changed).
5. **New Branch, Commit, Push & New PR**: Create a new feature branch (do not push feature work directly to `main`), stage all changes (`git add -A`), commit with a clear message, push to `origin`, open a new Pull Request against `main` (`gh pr create`), and link the PR in T3 Code.
6. **Release (when required)**: Bump `package.json` `version` if cutting a new release, and once the PR is merged into `main`, tag `v<version>` and push the tag to trigger `.github/workflows/release.yml` for Linux, Windows, and macOS.
