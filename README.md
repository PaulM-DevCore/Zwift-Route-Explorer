# Route Explorer *for Zwift*

Explore Zwift routes, discover new challenges and plan your next ride.

**[Launch Route Explorer for Zwift](https://paulm-devcore.github.io/Zwift-Route-Explorer/)**

A free, independent route browser for phone, tablet and desktop. This community app is not affiliated with, endorsed by or sponsored by Zwift, Inc. No installation, account or API key is required.

## Features

- Search route names, worlds and segments; filter by activity, distance, elevation, event availability, maps and completed routes.
- Explore interactive maps and elevation profiles. Drag across the elevation chart to see your position; pinch or use map buttons to zoom. The chequered marker is the finish. A single marker denotes the start/finish of a loop when the endpoints are nearby.
- View distance, climbing, lead-in and estimated ride time. Tap **Est. time** to estimate by average speed or (cycling) target W/kg and rider weight. The estimate includes the lead-in. Power mode uses a simplified steady-power solo road-bike model with smoothed route gradients (where mapped), typical rolling resistance and drag, and no drafting or stops. Approaches and unmapped routes use distance and climbing approximations. Actual Zwift times will vary.
- Bookmark routes and mark or unmark them completed manually using the circle beside each route in the list, or from its details. Your ride progress, speed, power/weight, units and map settings are stored in this browser.
- Use **Settings & about** (the information button) to export a JSON backup and import it on another browser or device. Import merges saved and completed route IDs and restores the backup's other settings. Keep copies somewhere safe; clearing browser data removes local progress.
- Open **Progress** to view completed route counts, progress by world, total route distance and elevation, and unfinished saved routes. Choose an activity and tap a world to explore its remaining routes. Counts use unique manually completed routes and do not represent actual ride telemetry.
- On phones, the bottom navigation keeps Explore, Saved, Completed and Progress accessible without crowding the header; desktop retains the top navigation.
- Automatically follow your device’s light or dark appearance, including the interactive maps and elevation profiles.
- Switch between kilometres/metres and miles/feet. Changing units clears distance and elevation range filters to avoid ambiguous converted ranges.

## Install on iPhone or iPad

Mobile browser visitors see a dismissible Add to Home Screen quick tip. It opens device-specific install instructions, including Android Chrome guidance, and is hidden when the app runs in standalone mode.

1. Open the [live explorer](https://paulm-devcore.github.io/Zwift-Route-Explorer/) in Safari.
2. Open the Share menu, then choose **Add to Home Screen**.
3. Turn on **Open as Web App** if offered and tap **Add**.
4. Launch Route Explorer using its home-screen icon.

No App Store, iTunes or developer membership is needed. The Progressive Web App uses a manifest, platform icons and a scoped service worker. After offline support is ready, the catalogue and previously opened maps can be used offline. Maps not yet cached require internet; the cache can be cleared by the browser or operating system. The app checks for updates on launch, when returning to the foreground and periodically while open. When a release is ready, select **What’s New** to read its notes before updating, tap **Update now**, or select **Tomorrow** to hide the reminder for 24 hours. The reminder returns while the app is open or on the next visit if the update is still waiting. You can also use **Settings & about → Check for updates** at any time. Open Explorer tabs reload to use the new shell; saved routes, completion history and settings are preserved. The first upgrade from the older offline cache may require a normal refresh once. Don't clear app or browser data to update.

The installed rider-facing version and release history are shown under **Settings & about → What’s New**. When a significant rider-facing change is shipped, add a new version, date and concise change descriptions to `src/releases.js` (newest first). The build generates matching release metadata and the waiting service worker supplies the notes for the exact cached update. Routine maintenance builds can retain the same displayed version; they still receive normal update prompts. Update reminders are in-app only, not background push notifications.

Existing Home Screen installations may keep the former name and icon after an update, particularly on iPhone or iPad. To refresh the icon, export a backup from the installed app before removing it, open the same URL in Safari, add it to the Home Screen, then import that backup if needed. The app URL, install identity, local storage key and backup format are unchanged.

Progress stays local to the browser or installed app. If the installed app does not share your existing Safari data, export a JSON backup in Safari before installing and import it using Settings & about in the home-screen app. This is not cross-device automatic synchronisation.

## Privacy and website analytics

The published app uses Cloudflare Web Analytics to measure aggregate visits and page performance. The browser loads the analytics beacon asynchronously; the app does not depend on it and works without it. No saved routes, manual completions, backup contents or preferences are sent by Route Explorer to the analytics service. These remain stored locally. Visit [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) for details. Counts are website visits, not confirmed installations or distinct people. Browser tests stub the beacon so they never send analytics traffic.

## Catalogue and maps

The reviewed December 2026 snapshot of [zwift-data 2.2.1](https://github.com/andipaetzold/zwift-data) contains 380 entries across 12 worlds (317 cycling routes, 63 running-only). It provides 365 track streams; routes without available tracks display catalogue statistics instead. Rotating Climb Portal climbs may add extra distance and elevation.

The current installed catalogue version and counts appear in **Settings & about** and the build output, so new releases do not require editing those figures in the interface.

The builder simplifies supplied track coordinates for display and aligns the distance axis with the listed length. Background relief is illustrative, not surveyed terrain. White lines show nearby route tracks and labels include segments on those roads. Follow the orange line for the selected route.

This is a static snapshot, not a live connection to Zwift or Strava. Accounts and cross-device automatic completion synchronisation are not implemented.

## Build and test

Use Node.js 22 or newer and Python 3 for the local preview server.

```sh
npm ci
npm run build
npm test
npx playwright install chromium webkit
npm run test:browser
```

To preview the app without running tests:

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000/) in a browser. In Codespaces, use the forwarded port and keep it private. Serve the entire generated `dist/` directory over HTTP or HTTPS; opening its HTML directly as a local file does not support the modules and data requests.

## Source layout

- `src/index.html`, `src/style.css` and `src/app.js`: interface and application controller.
- `src/estimate.js`: power-to-speed model, grade profiles and ride-time estimates.
- `src/preferences.js`: validation, browser persistence and portable backups.
- `src/filters.js`: independent route search, filtering and sorting.
- `src/navigation.js`: host-independent hash route links.
- `src/map.js`: route map and interactive elevation profile.
- `src/progress.js`: testable route and world completion summaries.
- `src/pwa.js`, `src/sw.js`, `src/manifest.webmanifest` and icons: installation and versioned offline app shell.
- `build.mjs`: route data, thumbnails, road networks, illustrative terrain and third-party notices.
- `check.mjs`: full upstream coverage and output validation, with regression floors based on the reviewed snapshot.
- `tests/`: unit tests and automated desktop Chromium/iPhone WebKit browser tests.

## Updates and publishing

GitHub Actions builds and tests pull requests without deploying them. Commits to `main` are deployed to GitHub Pages only after the build, catalogue checks, unit tests and browser tests succeed. Enable GitHub Pages using GitHub Actions as the publishing source.

A scheduled workflow checks the latest published `zwift-data` version weekly. Dependabot proposes npm and GitHub Actions dependency updates for review. When a new catalogue version is available, review the proposed changes, route counts, missing tracks and maps before merging. The tests compare the generated data to the pinned upstream package and guard against unexpectedly reduced coverage. Deliberate upstream removals require reviewing and adjusting the regression floors. Updates depend on availability in the independent data package; they are not a live scan of official Zwift releases.

## Licence and credits

The application's own source code uses the MIT licence; see [LICENSE](LICENSE). Third-party data and dependencies retain their respective licences. Notices for zwift-data, Lucide, the Inter font, D3 Contour and its dependencies are bundled in `dist/credits.txt`.

Route Explorer for Zwift is independent and is not affiliated with, endorsed by or officially connected to Zwift. Zwift trademarks belong to their respective owners.
