# Contributing to Dicta

Thank you for your interest in contributing to **Dicta**! Whether you are fixing a bug, improving platform compatibility (Linux Wayland/X11, Windows, macOS), or proposing a new feature, your help is welcome.

## Prerequisites

- **Node.js** 20+ and **pnpm** (or `npm`)
- **Electron** dependencies installed via `pnpm install` (or `npm install`)
- Optional for local offline tests: `whisper-cli` (`whisper.cpp`)

## Local Development

### Desktop App (Electron)

```bash
git clone https://github.com/sraveshnandan/dicta.git
cd dicta
pnpm install        # or npm install
pnpm dev            # starts Electron in dev mode
```

### Website (`web/` - Next.js + TypeScript)

```bash
cd web
npm install
npm run dev         # http://localhost:3000
```

## Verification Checklist

Before opening a Pull Request, please verify both the desktop app and the website pass cleanly:

```bash
# Desktop unit & syntax tests
npm test

# Website typecheck & production build
cd web && npx tsc --noEmit && npm run build
```

## Pull Request Guidelines

1. **Branch from `main`:** Create a descriptive feature or fix branch (e.g. `feat/voice-variables` or `fix/wayland-paste`). Do not push feature work directly to `main`.
2. **Keep changes focused:** Match existing patterns in `src/main/`, `src/preload/`, `src/renderer/`, and `web/src/`.
3. **Security & Privacy:** Never commit API keys, tokens, or personal data. All user keys must stay encrypted locally via Electron `safeStorage`.
4. **Changelog rule:** Only add an entry to `web/src/app/changelog/page.tsx` when shipping user-facing product features, bug fixes, or major changes. Skip changelog updates for docs-only or repository-hygiene PRs.

## Questions or Ideas?

Open an issue using the [Feature Request](.github/ISSUE_TEMPLATE/feature_request.md) or [Bug Report](.github/ISSUE_TEMPLATE/bug_report.md) templates.
