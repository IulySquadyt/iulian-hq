# Iulian HQ

A personal planner app that runs on its own, without Claude: web, Android, iPad/iPhone and Windows, all built from the same code in `web/`. Your data stays on each device and syncs through your private repository **iulian-hq-data**.

| Part | What it is |
| --- | --- |
| `web/` | The app (plain HTML, CSS and JavaScript). Every version below wraps this folder. |
| `capacitor.config.json` | Turns `web/` into the Android and iOS apps (Capacitor). |
| `electron/` | Turns `web/` into the Windows app (Electron). |
| `.github/workflows/build.yml` | Builds everything on GitHub and attaches the install files to a Release. |
| `toolkit/` | The PC-only tools: Blender add-on, asset budget checker, credits auditor, folder cleanup. See `toolkit/README.md`. |
| `extras/course-collector/` | The Chrome extension that collected your GameDev.tv course list. |

## One-time setup

1. **Turn on the web version.** In this repository: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. **Run the build.** Actions → **Build apps** → Run workflow (it also runs on every push). It takes about 15 minutes.
3. **Get the install files** from the newest release: the **Releases** section on the right of this repository's main page.
4. **Make a sync token** (once, used on every device):
   - GitHub → your picture → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
   - Repository access: **Only select repositories** → `iulian-hq-data`.
   - Permissions → Repository permissions → **Contents: Read and write**. Nothing else.
   - Pick an expiry date you'll remember, generate it, and copy it. Never paste it into a chat or a file.
5. **On each device:** open the app → Settings → paste the token → **Save and sync**. Your courses and settings appear.

## Installing on each device

**Android phone:** download `IulianHQ-android.apk` from the release on the phone, open it, and allow installing from that source when Android asks. To update, install the newer APK over it; your data stays.

**Windows PC:** download the `…Setup….exe` (installs it with a Start-menu icon) or the `…portable….exe` (runs without installing). Windows SmartScreen will warn because the app isn't signed with a paid certificate: click **More info → Run anyway**.

**iPad / iPhone (native app):** Apple only lets self-built apps on a device through a signing tool.
- Free route (needs your Windows PC): install **Sideloadly** or **AltStore (with AltServer for Windows)**, connect the iPad by cable, drag in `IulianHQ-ios-unsigned.ipa` and sign in with your Apple ID. With a free Apple ID the app has to be re-signed every 7 days; AltStore can do that over Wi-Fi while your PC is on.
- Paid route: an Apple Developer membership removes the 7-day limit.
- No-hassle route: use the **web version** below and add it to the home screen. Same app, same data.

**Web (any device):** `https://iulysquadyt.github.io/iulian-hq/`. On iPad: Safari → Share → Add to Home Screen. On Android: Chrome → ⋮ → Add to home screen / Install app. It works offline after the first visit.

## Research jobs

They run in `iulian-hq-data` (GitHub Actions → **Research**), weekly on Sundays and monthly on the 1st, and their reports appear in the app's Research section after a sync. You can run one any time with **Run workflow**. What they track is set in the app: Research → What to track. Optional: add a free YouTube Data API key as the secret `YT_API_KEY` in `iulian-hq-data` (Settings → Secrets and variables → Actions) to include YouTube in the weekly trends.

## Changing the app

Edit files in `web/` and push: the build makes new versions of everything. If you change files the web version caches, raise `VERSION` in `web/sw.js`.
