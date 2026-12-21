# Security Policy

## Architecture & Data Handling
- **Bring Your Own Key (BYOK):** Dicta does not operate any backend proxy or store user audio. Audio is buffered in memory and sent directly over HTTPS from the user's device to `https://api.groq.com` using the user's own Groq API key.
- **Local Storage:** Preferences, custom dictionary, snippets, and dictation history are stored locally on the user's machine.
- **Electron Isolation:** Renderer windows run with `contextIsolation: true`, `nodeIntegration: false`, a strict Content Security Policy (CSP), and validated `https://` / `http://` external URL opening.

## Reporting a Vulnerability
If you discover a security issue, please open a private security advisory on GitHub at:
https://github.com/sraveshnandan/dicta/security/advisories/new

Please do not disclose unpatched vulnerabilities in public issues.
