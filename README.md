# Zwift Route Explorer

Explore Zwift routes, discover new challenges and plan your next ride.

**[Launch Zwift Route Explorer](https://paulm-devcore.github.io/Zwift-Route-Explorer/)**

A free, independent route browser for phone, tablet and desktop. No installation, account or API key is required.

## Features

- Search route names, worlds and segments; filter by activity, distance, elevation, event availability, maps and completed routes.
- Explore interactive maps and elevation profiles. Drag across the elevation chart to see your position; pinch or use map buttons to zoom. The chequered marker is the finish. A single marker denotes the start/finish of a loop when the endpoints are nearby.
- View distance, climbing, lead-in and estimated ride time. Tap **Est. time** to change your average speed. The estimate includes the lead-in.
- Bookmark routes and mark them completed manually. Your ride progress, speed, units and map settings are stored in this browser.
- Use **Settings & about** (the information button) to export a JSON backup and import it on another browser or device. Import merges saved and completed route IDs and restores the backup's other settings. Keep copies somewhere safe; clearing browser data removes local progress.
- Switch between kilometres/metres and miles/feet. Changing units clears distance and elevation range filters to avoid ambiguous converted ranges.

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
- `src/preferences.js`: validation, browser persistence and portable backups.
- `src/filters.js`: independent route search, filtering and sorting.
- `src/navigation.js`: host-independent hash route links.
- `src/map.js`: route map and interactive elevation profile.
- `build.mjs`: route data, thumbnails, road networks, illustrative terrain and third-party notices.
- `check.mjs`: full upstream coverage and output validation, with regression floors based on the reviewed snapshot.
- `tests/`: unit tests and automated desktop Chromium/iPhone WebKit browser tests.

## Updates and publishing

GitHub Actions builds and tests pull requests without deploying them. Commits to `main` are deployed to GitHub Pages only after the build, catalogue checks, unit tests and browser tests succeed. Enable GitHub Pages using GitHub Actions as the publishing source.

A scheduled workflow checks the latest published `zwift-data` version weekly. Dependabot proposes npm and GitHub Actions dependency updates for review. When a new catalogue version is available, review the proposed changes, route counts, missing tracks and maps before merging. The tests compare the generated data to the pinned upstream package and guard against unexpectedly reduced coverage. Deliberate upstream removals require reviewing and adjusting the regression floors. Updates depend on availability in the independent data package; they are not a live scan of official Zwift releases.

## Licence and credits

The application's own source code uses the MIT licence; see [LICENSE](LICENSE). Third-party data and dependencies retain their respective licences. Notices for zwift-data, Lucide, the Inter font, D3 Contour and its dependencies are bundled in `dist/credits.txt`.

Zwift Route Explorer is independent and is not affiliated with, endorsed by or officially connected to Zwift. Zwift trademarks belong to their respective owners.
