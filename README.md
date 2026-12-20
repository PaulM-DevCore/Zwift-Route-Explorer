# 🚴 Zwift Route Explorer

**Explore Zwift routes, discover new challenges and plan your next ride.**

🌐 **[Launch Zwift Route Explorer](https://paulm-devcore.github.io/Zwift-Route-Explorer/)**

Zwift Route Explorer is a free, independent route browser designed to help Zwift cyclists explore routes and plan their rides.

Accessible from your phone, tablet or desktop, with no Zwift login, API key or database required.

## 🚴 Plan a Ride

Explore available Zwift routes and find your next cycling adventure.

### Features

- 🗺️ **Interactive Route Maps** - Explore routes visually.
- 🔎 **Search Routes** - Quickly find routes by name.
- 🌍 **Explore Zwift Worlds** - Browse routes across different Zwift worlds.
- ⛰️ **Elevation Profiles** - Understand the climbs and terrain.
- 📏 **Route Information** - View distance, elevation gain and route details.
- 🎯 **Route Discovery** - Find routes that suit your next ride.
- 📱 **Mobile Friendly** - Use the explorer on your phone, tablet or computer.

## 🌐 Open the Explorer

### [🚀 Launch Zwift Route Explorer](https://paulm-devcore.github.io/Zwift-Route-Explorer/)

No installation or account required.

## 🔄 Updates

Zwift Route Explorer is hosted using GitHub Pages.

Updates are automatically published through GitHub Actions when changes are committed to the main branch.

## ⚙️ Technology

Built using:

- JavaScript
- Node.js
- zwift-data
- D3 Contour
- Lucide Icons
- GitHub Pages

## ⚠️ Disclaimer

Zwift Route Explorer is an independent project and is not affiliated with, endorsed by or officially connected to Zwift.

Zwift and associated trademarks belong to their respective owners.

- Search for a route, world or segment. Choose the sliders icon and set **Activity** to **Cycling** to see the 317 cycling routes.
- Combine a world with distance and elevation filters. Hide event-only routes or rides you’ve already completed.
- Select a route, then drag across its elevation profile to see your position on the map. Pinch to zoom or use the map buttons. The chequered marker is the finish. On loops it also marks the start.
- Tap **Est. time** to set your average speed. The initial cycling estimate uses 28 km/h. The total includes the lead-in. The route figures show one lap or one trip from start to finish.
- Use the bookmark and tick to save routes and log completions manually. This browser stores those lists, your speed, map settings and unit preference locally. Clearing site data removes them.

## Catalogue

The December 2026 snapshot of [zwift-data 2.2.1](https://github.com/andipaetzold/zwift-data) contains 380 entries across 12 worlds. Of these, 63 are running-only. The app generates maps and elevation profiles from the 365 available track streams. Three cycling routes and 12 running-only routes lack tracks and show their catalogue figures instead. Rotating Climb Portal climbs can add extra distance and elevation.

The builder simplifies tracks for display and aligns their distance axis with the listed length. The background relief is illustrative. White lines show nearby routes, and labels can include segments on those roads. Use the orange line to follow the selected route. This is a static snapshot and has no live connection to Zwift.

## Build and test

Use Node.js 22 or newer with npm. The commands can run in a GitHub Codespace. Python 3 is only needed for the example preview server.

```sh
npm ci
npm run build
npm test
python3 -m http.server 8000 --directory dist
```

Open the forwarded port 8000 in Codespaces or [localhost](http://localhost:8000/) on the development machine. Keep the port private. Serve the entire generated `dist/` directory over HTTP or HTTPS so the browser can fetch the JSON tracks. Opening the HTML directly as a local file will block those requests in most browsers.

- `src/index.html`, `src/style.css` and `src/app.js` contain the interface and browser-local preferences.
- `src/map.js` draws the route map and interactive elevation profile.
- `build.mjs` generates route data, thumbnails, road networks, terrain layers and third-party licence notices.
- `check.mjs` checks coverage, unique route identifiers, track coordinates and distance alignment.

To update the catalogue, pin a newer version of `zwift-data`, rebuild and review coverage changes before updating the expected counts in the tests and documentation. Publishing the private app is separate from committing changes to GitHub.

Data from zwift-data, icons from Lucide and the Inter font are bundled with their notices in `dist/credits.txt`. Zwift Ride Atlas is unaffiliated with Zwift.
