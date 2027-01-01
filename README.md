# CommitCity

**Turn your code into a city.**

CommitCity replaces Chrome's new tab with a private, local-first developer workspace. Your GitHub contribution calendar becomes a miniature architectural model rather than another flat chart.

![CommitCity dashboard](https://github.com/user-attachments/assets/95de6433-89f1-4478-87aa-a6fab4671146)


## Install the packaged extension

1. Extract `CommitCity-extension-v1.0.0.zip` to a permanent folder. The extracted folder contains `manifest.json` directly.
2. Open **chrome://extensions** in Chrome.
3. Enable **Developer mode** in the upper-right corner.
4. Click **Load unpacked** and choose the extracted folder.
5. Open a new tab to explore the demo city. Select **Connect GitHub** to create your own.

The extension is not published to the Chrome Web Store. Chrome may show an unpacked-extension notice. To remove it, use the extension manager.

## GitHub connection

1. Sign in to GitHub and open [classic personal access token creation](https://github.com/settings/tokens/new).
2. Choose a short expiration period and select `read:user`. For private repository metadata, classic tokens require the broader `repo` scope; grant this only if you need it and understand its breadth. Private organization resources may additionally require SSO authorization or policy approval. Fine-grained tokens can be tried with the required repository/account permissions, but access varies.
3. Generate a token and paste it into CommitCity's **Connect GitHub** dialog. No token is bundled with this project, and none is sent to a third-party service.
4. CommitCity fetches the authenticated viewer, calendar, contribution categories, visible repositories and recent Events API activity directly from `api.github.com`. Disconnect in Settings → Account; revoke the token separately in GitHub.

GitHub API calls are read-only, but the token itself may be more powerful depending on scopes. Do not share it, commit it to Git, or use a non-expiring token. Local extension storage is not an encrypted secrets vault. In plain web development mode the token is session-only; use an unpacked extension for regular use.

### Data semantics

- Calendar days and totals come from GitHub GraphQL, not estimates. Missing dates in the requested range are normalized to zero, and the current year is truncated to local today. Future city plots are empty.
- Recent events are limited by GitHub's REST Events API visibility, retention, and event-page limits. A push event is not a complete commit history. A selected day lists only available recent events, never invented repository details or per-day category counts.
- Restricted contributions may appear in aggregate only, depending on GitHub profile visibility and permissions. Repository cards reflect accessible metadata, up to 500 repositories. Language statistics are a count of each repository's primary language, not lines of code.
- The current streak counts consecutive active dates ending today or yesterday. Historical longest streaks are based on the selected calendar year and do not span outside it.
- Demo mode uses clearly labeled deterministic example data, not the user's GitHub activity.
- Date comparisons use local calendar dates; GitHub's contribution calendar is the authoritative source for eligible counts. The dashboard shows cached data and sync failures, rather than replacing them with demo data.

## Features

- Seven city themes, deterministic architecture, parks, roads, windows, rooftop details, canal and bridges.
- Isometric/low-angle perspective/top-down views, orbit, pan, zoom, reset, fullscreen, auto-rotation, day/night lighting and adjustable height and display colors.
- Day-level calendar inspection, 2D heatmap fallback, reduced motion, graphics presets and demand-driven rendering.
- Pinned repository cards, reordering, filters, repo links, recent events, activity summary.
- Calendar analytics, category totals, monthly/weekly trends, repository language distribution, year-over-year comparison.
- Daily/weekly/monthly/yearly goals, seven milestones, milestone history and rooftop cosmetic beacons.
- Optional notification permission, daily/streak/goal/weekly/inactive-repository reminders delivered by Chrome alarms. Chrome must be running; alarms are approximate and notifications may be suppressed by OS settings.
- Command palette (Ctrl/Cmd+K), search provider, local notes/tasks, quick links, bookmarks (optional permission), time display and focus timer. Timer currently runs while the tab is open.
- PNG/transparent city export, yearly city poster, shareable summary card and count-only JSON/CSV exports. On devices in 2D fallback the export is a contribution summary, not a 3D render.
- Local settings, data deletion and account disconnection.

## Development

Requires Node.js 20+ (tested using Node 24) and npm.

```bash
npm ci
npm run dev
npm test
npm run lint
npm run build
# Optional browser smoke test
npx playwright install chromium
npm run test:browser
```

Visit the Vite URL for the development preview. Chrome-specific features require loading the production `dist/` directory unpacked, and clicking **Reload** in `chrome://extensions` after rebuilding. The MV3 manifest is copied from `public/manifest.json`. All JS and fonts are bundled locally; no remote executable code is used.

### Architecture

```
src/
  App.tsx           Dashboard, navigation, onboarding, palette
  City.tsx          Lazy-loaded Three/Fiber renderer and camera
  cityLayout.ts    Deterministic day-to-plot mapping
  Heatmap.tsx      Accessible 2D contribution grid
  Views.tsx        Analytics, repos, goals, utilities
  Settings.tsx     Settings, themes, token connection
  github.ts       GraphQL/REST client, response normalization
  store.ts        Zustand state and data lifecycle
  storage.ts      Chrome local storage adapter
  background.ts   MV3 alarms, sync and notification worker
  model.ts        Calendar/streak/goal logic and themes
  export.ts       Count-only summary and city poster export
  ui.tsx          Reusable accessible components
  types.ts        Shared TypeScript contracts
tests/             Calendar, layout and mocked GitHub tests
public/            Manifest and extension icons
```

## Privacy and security

See [PRIVACY.md](PRIVACY.md). Only Chrome local storage and alarms are required. Notifications and bookmarks are optional permissions requested when enabled. GitHub API and avatar hosts are the only host permissions. No backend, telemetry, analytics trackers, or external scripts are used. Opening GitHub or web search links is user initiated.

## Chrome Web Store publishing checklist

1. Review the [Chrome Web Store developer policies](https://developer.chrome.com/docs/webstore/program-policies/), [registration guide](https://developer.chrome.com/docs/webstore/register/), and [publish guide](https://developer.chrome.com/docs/webstore/publish/).
2. Run `npm ci && npm test && npm run lint && npm run build`, inspect the final manifest, and test with a real GitHub account in Chrome.
3. Package the **contents** of `dist/` (manifest at ZIP root). Do not include token files, source maps with secrets, `node_modules`, or development dependencies.
4. Create a Chrome Web Store developer account, enter the listing name and description, and upload the zip. Supply store screenshots, promotional assets if requested, icon and contact information; use the current dashboard requirements.
5. Host the privacy policy publicly. Complete the privacy practices questionnaire accurately, including GitHub profile/contribution and optional bookmark access. Explain the narrow host permissions and new-tab override.
6. Submit for review. Nothing here guarantees store approval.

## Verification and limitations

The automated tests exercise date normalization, leap years, streaks, deterministic city layout, height scaling, appearance mode, safe URLs, and mocked GitHub success, expiration and rate-limit behavior. A compiled UI was exercised in Chromium using software-rendered WebGL, with passing tests for theme changes, camera controls, analytics, heatmap day selection, mobile overflow, mocked GitHub connection and import, pinning, cached data on failure, and disconnection. Real authenticated GitHub data, unpacked Chrome installation, OS-level notifications and performance on physical low-powered laptops must be confirmed by the installer. Browser events and GitHub data can change; the API client is designed to show errors and cached data. Chrome Store review and publication are separate.

## References

- [GitHub GraphQL user objects](https://docs.github.com/en/graphql/reference/users)
- [GitHub personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
- [Chrome extension page overrides](https://developer.chrome.com/docs/extensions/develop/ui/override-chrome-pages)
- [Chrome extension permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
