# Dicta Desktop App — Design System & Product Specification

> Extracted from the 6-screen **Saydraft Desktop App** reference (`01 / 06` – `06 / 06`), adapted for **Dicta** (powered by Groq Whisper + Groq Chat Completions).

---

## 1. Visual Identity & Color Tokens

### Light Theme (Primary App Shell)
| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#F3F2EE` | Outer warm stone canvas |
| `--surface` | `#FAF9F6` | Main content cards, active nav pill, inputs |
| `--surface-card` | `#FFFFFF` | Elevated inner cards, keycap badges, language tiles |
| `--sidebar-bg` | `#EFEEE9` | Left navigation rail |
| `--ink` | `#181818` | Primary charcoal black text, primary buttons, active pins |
| `--ink-2` | `#52524E` | Secondary body text |
| `--mute` | `#8A8983` | Section headers (`PERSONALIZE`), timestamps, metadata |
| `--border` | `#E3E1DA` | Hairline 1px card & divider borders |
| `--accent` | `#E85535` | Signal orange — brand asterisk, live mic button, active recording badge, `LABS` dot |
| `--accent-soft` | `rgba(232, 85, 53, 0.12)` | Labs pill & recording keycap tint |
| `--ok` | `#16A34A` | `READY` / `GROQ READY` status dot & pill (`#E6F4EA` bg, `#1E7E34` text) |
| `--diff-del-bg` | `#FDE8E6` | Removed word chip background (`#B42318` text) |
| `--diff-add-bg` | `#E3F5EA` | Added/corrected word chip background (`#166534` text) |

### Graphite Floating Pill (Always-On-Top Bar)
| Token | Hex | Usage |
|---|---|---|
| `--pill-bg` | `#1A1A19` | Dark graphite capsule (high contrast on any wallpaper) |
| `--pill-border` | `#2E2E2C` | Subtle 1px inner border |
| `--pill-ink` | `#F5F5F3` | Waveform bars, timer, status text |
| `--pill-orange` | `#E85535` | Active microphone / hands-free lock circle (appears **only** while mic is open) |

---

## 2. Typography & Scale

- **Primary UI Sans:** `-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', system-ui, sans-serif`
- **Dot-Matrix / Display Numerals (Home Stats):** `'Doto', 'Space Mono', ui-monospace, monospace` with `tabular-nums` for `1,284`, `148`, `2h 14m`.
- **Keycap & Technical Labels:** `ui-monospace, SFMono-Regular, Menlo, monospace` (`11px`, `font-weight: 500`, uppercase tracking `0.06em` for section eyebrows like `PERSONALIZE`, `WORDS THIS WEEK`, `WHY THIS RESULT`, `ACTIONS`).

---

## 3. Layout & Navigation Architecture

- **Window:** `1080 × 720` (min `780 × 560`), clean light shell (`#F3F2EE`).
- **Left Sidebar (`220px` fixed):**
  - **Brand Header:** Signal orange 8-point asterisk (`*`) + `Dicta` wordmark.
  - **Top Navigation:**
    - `Home`
    - `History`
    - `Notes` (Scratchpad / quick voice notes)
  - **Section `PERSONALIZE`:**
    - `Dictionary`
    - `Snippets`
    - `Style`
  - **Bottom Utility:**
    - `Settings`
    - **Status Card:** `● Ready to dictate`, `Hold [Ctrl] [Space]` keycap badges, and `WHISPER V3 · GROQ` caption.

---

## 4. Screen-by-Screen Feature & Component Spec

### Screen `01 / 06` — Home
1. **Header:** Dynamic greeting (`Good morning/afternoon/evening`) + shortcut hint (`Hold [Ctrl] [Space] in any app to dictate. Release to insert.`) + top-right status pill (`● GROQ READY` or `● KEY NEEDED`).
2. **3-Column Stats Row:**
   - `WORDS THIS WEEK`: Dot-matrix numeral + `words` + delta subtext (`+N compared with last week` or total count).
   - `SPEAKING PACE`: Dot-matrix numeral + `wpm` + `Measured on speaking time only`.
   - `TIME SAVED`: Dot-matrix numeral (`Xh Ym`) + `Estimated against typing at 40 wpm`.
3. **2-Column Lower Grid (`1.45fr 1fr`):**
   - **Left — `Recent dictations` Card (`View all` link):**
     - Interactive list of recent dictations with mode/app icon, single-line truncated preview, metadata (`Clean · 2 min ago · 9 words`), and Copy icon button.
   - **Right Stack:**
     - **Engine Card (`● READY`):** Key-value rows for `Speech model` (`Whisper v3 Turbo`), `Tier` (`Groq Cloud`), `Cleanup` (`AI Polish · Auto` / `Raw`), `Languages` (`Pinned count / Auto`).
     - **Meeting notes / Scratchpad Card (`● LABS`):** `"Capture a call or quick thought and get clean notes afterwards."` + `→ Try it` button (opens Notes view).

### Screen `02 / 06` — History ("Every edit, on the record.")
- **Top Bar:** `History` title + subtitle (`Every dictation lands here first, before it's typed.`) + `Search history` input + `Export` button (downloads JSON/TXT).
- **Split-Pane Layout (`280px` list | `1fr` detail inspector):**
  - **Left Pane:** Chronological date groups (`TODAY`, `YESTERDAY`, earlier dates), selectable items showing `Mode · HH:MM · N words` + preview, and pagination footer (`1–24 of N`, `<` `>`).
  - **Right Pane (Detail Inspector):**
    - Header with mode icon, timestamp, word count, and **3-way Segmented Control:** `Cleaned | Raw | Changes`.
    - **`Changes` Diff View:** Word-level diff highlighting removed filler/backtracked words in red chips (`#FDE8E6`) and corrected/added words in green chips (`#E3F5EA`).
    - **`WHY THIS RESULT` Table:** Structured explanation rows (`Removed filler`, `Kept your correction`, `Casing and punctuation`).
    - **Footer Actions:** `Paste` (charcoal primary pill), `Copy`, `Add a word` (opens quick-add to Dictionary), `Re-polish` (regenerate), `Delete`.

### Screen `03 / 06` — Shortcuts ("Press it. Don't type it.")
- Inside **Settings → Shortcuts** (and accessible from Home):
- **`ACTIONS` Grouped Card:**
  - `Dictate (Toggle / Hold)` — live keycap recorder
  - `Paste last dictation` (default `Shift + Alt + Z`)
  - `Open Notes / Scratchpad` (default `Ctrl + Shift + N`)
  - `Show last changes` (default `Ctrl + Shift + D`)
  - `Command Mode (Ask about selected text)` (`● LABS`, default `Ctrl + Shift + A`)
  - `Cancel recording` (`Esc`)
- **Live Keycap Recorder:** Clicking `Change` turns the keycap area into `● Press the new keys...` (signal orange outline).
- **Unsaved Changes Bar:** Floating charcoal pill (`N unsaved change | Discard | Save changes`) appears at the bottom when shortcuts are edited.

### Screen `04 / 06` — Languages ("Native names, three pins.")
- Inside **Settings → Languages** (and Setup Wizard):
- **`YOUR LANGUAGES · N OF 3 PINNED`** 4×3 grid of 12 language cards with native script + English sublabel:
  1. `English` (`ENGLISH`)
  2. `বাংলা` (`BENGALI`)
  3. `Español` (`SPANISH`)
  4. `Français` (`FRENCH`)
  5. `Deutsch` (`GERMAN`)
  6. `Português` (`PORTUGUESE`)
  7. `हिन्दी` (`HINDI`)
  8. `العربية` (`ARABIC`)
  9. `中文` (`CHINESE`)
  10. `日本語` (`JAPANESE`)
  11. `한국어` (`KOREAN`)
  12. `ไทย` (`THAI`)
- Up to 3 languages can be pinned (charcoal border + checkmark circle); **`English-only accuracy boost`** toggle below.

### Screen `05 / 06` — Floating Pill ("One Bar, thirteen states.")
- Compact dark graphite capsule (`#1A1A19`) centered near bottom of primary display:
  1. **Idle:** Minimal thin capsule indicator (optional)
  2. **Hover / Ready:** `Hold [Ctrl] [Space] to dictate`
  3. **Preparing:** Mic icon + dotted line + `Getting ready`
  4. **Listening:** Signal orange mic circle + 16-bar live waveform + `00:07` timer
  5. **Hands-free:** Signal orange lock circle + waveform + timer + stop button
  6. **Long Recording:** Timer + amber `1 min left` warning
  7. **Transcribing:** `Writing it down`
  8. **Tidying:** Sparkle icon + `Tidying up GROQ`
  9. **Command Mode:** `⌘ Command` + waveform
  10. **Delivered:** `✓ Inserted N WORDS` (auto-hides after 1.6s)
  11. **Mic Error:** `No microphone found` + `Fix` button
  12. **Model/Key Error:** `Groq key missing or invalid` + `Open` button
  13. **Not Inserted:** `Couldn't type into that app · Saved. [Shift][Alt][Z] to paste`

### Screen `06 / 06` — Setup Wizard ("Set up in three minutes.")
- 6-step onboarding modal/overlay (launchable on first run or from Settings → `Run Setup Wizard`):
  1. **Welcome** — Product overview & privacy note
  2. **Microphone** — Live mic picker & level test
  3. **Groq API Key** — Paste & verify `gsk_...` key (`whisper-large-v3-turbo` + auto-detected chat models)
  4. **Shortcut** — Live keycap recorder
  5. **Try it** — Interactive practice box (`Chat | Email` toggle, live `WHAT CHANGED` pills)
  6. **Style** — Choose default dictation style (`Clean`, `Email`, `Code`, `Notes`, `Raw`, `Custom`)
