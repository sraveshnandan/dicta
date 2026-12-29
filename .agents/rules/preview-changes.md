# Preview UI Changes in Browser

Whenever you make UI, website (`web/`), or visual changes:

1. **Build First**: Run `cd web && npx tsc --noEmit && npm run build` (or the relevant build step) so the static output in `web/out` is up to date.
2. **Serve & Open in Browser**: Ensure the local preview server is running on port `4174` (`python3 -m http.server 4174 -d /home/sarvesh/.t3/projects/voxa-2/web/out`), then use `preview_open` / `preview_navigate` to open the changed page(s) in the T3 Code preview browser and scroll to the modified section so the user can inspect it immediately.
3. **Do Not Push Until Approved**: Keep local changes uncommitted/unpushed until the user explicitly asks to stage, commit, and push.
