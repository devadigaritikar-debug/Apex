# CivicLens · HighwayWatch

A Karnataka civic reporting demo built with Next.js, TypeScript, MapLibre, deck.gl and Gemini. Start with synthetic information. This project is a demo and does not submit complaints to government offices.

## Setup in 3 steps

1. Install Node 24 and Git. In a fresh clone run `cp .env.example .env.local` once. Preserve any existing local configuration. No key is required for the manual demo. Use a free-tier Gemini project only if you want AI. Set SESSION_SECRET to a strong random string for stable sessions.
2. Run `npm install`. The prepare script installs Husky, generates Prisma and places the two MapLibre worker modules in public. If install scripts are disabled run `npm run prepare`.
3. Run `npm run dev` and open [localhost](http://localhost:3000). For a private demo bind to loopback with `npm run dev -- --hostname 127.0.0.1`. Development enables simulated roles by default. The first request inserts 369 reports into an empty database and adds nine Moodbidri records to older demo stores without overwriting reports.

On Windows use npm.cmd if PowerShell blocks npm scripts. The default store is local Node SQLite in uploads. Evidence files are named by their SHA-256 digest. Never publish uploads, your environment file or key documents.

## Commands

- `npm run seed` initializes an empty store without resetting existing records.
- `npm run iot` emits sample JSON readings every five seconds. The map calculates the same simulated waveform independently.
- `npm run lint` and `npm run typecheck` run in the pre-commit hook.
- `npm run build` then `npm test` builds and checks an isolated, keyless localhost instance. Test files remain under ignored .local.
- `npm start` runs the production build. PWA shell caching activates there. API responses and private media stay outside the service worker cache.
- `node scripts/audit.cjs` checks history and compiled client assets against local secret values after a build.
- `npm run autocommit -- "feat: describe the change"` stages all nonignored changes, scans, commits and pushes to origin if configured. Review the diff first.

## Five-minute demo

1. **0–1 min** From Home choose Explore map. Rotate Moodbidri, switch on Traffic and show the three simulated speed readings. Open Layers for the heatmap and day slider. Select a pin and inspect the timeline.
2. **1–2 min** Report an issue. Upload a synthetic road image, speak or enter a description. Gemini suggests a category and drafts the complaint. Choose a location, review the draft and consent. Use manual mode to avoid Gemini. Confirm and copy the ID.
3. **2–3 min** Open a separate browser profile, search the ID and follow it. In Authority select officer. Move the report through Under review, Assigned with a department, In progress and Pending verification. Save each change.
4. **3–4 min** Upload an After photo with a caption from the officer profile. In a third independent browser profile select verifier, open the report, inspect the evidence and record a reason to verify. Switching roles in the same session preserves identity. Return to the first session and refresh the history.
5. **4–5 min** Open Services and select a student guide. Check the linked portal. Try Kannada or Hindi from Settings. Explore the route scenarios and Data & privacy.

## Real and simulated

Real browser map, local persistence, consent flow, signed sessions, staff checks, protected uploads, support and audit history. Gemini requests use server routes when configured. [OpenFreeMap](https://openfreemap.org/quick_start/) provides the OSM-based map. AWS Terrain Tiles supply optional elevation. These require network access. AI failure leaves manual workflows available.

The seeded cases, illustrative Moodbidri buildings, simulated speed readings and traffic animation, water levels, service locations, route paths, ETAs and department workflow are illustrative. GET /api/segments returns sample GeoJSON. Service guides are authored summaries with portal links. They are not official documents. No safety, eligibility or engineering determination should be inferred.

## Deployment notes

The zero-cost deployment is a local demo on an existing computer. A free Node host must support persistent writable storage for uploads and SQLite. Ephemeral serverless filesystems lose data. For PostgreSQL, use a PostGIS-capable database, apply prisma/spatial.sql with psql, set DATABASE_URL and run the seed. Prisma handles reads and writes. Local files still need durable private storage. Check provider limits before using any hosted service.

Keep DEMO_MODE disabled outside isolated demos. Use HTTPS, SESSION_SECRET and STAFF_PIN in production mode. Never expose the role simulator to untrusted users. Replace shared staff access with individual authentication before a public pilot. Check [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and use a project without billing or omit the key. The server defaults to gemini-3.1-flash-lite. GET /api/health/ai reports configuration only. TRAFFIC_KEY and MAP_TILE_KEY are reserved and unnecessary.

Moodbidri highway centerlines in lib/town.ts were simplified from [OpenFreeMap](https://openfreemap.org/) tiles, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Elsewhere the short colored road segments are illustrative. The local 3D buildings are for demonstration, not surveyed footprints. The Traffic switch shows three sample speeds refreshed every 15 seconds around Moodbidri only.

Use localhost or HTTPS for microphone and GPS access. The browser converts voice clips to mono MP3 before transcription. The microphone recorder stops after 30 seconds. Use browser dictation or attach audio if access is unavailable. Mobile browsers vary in supported codecs. Choosing a file or using the recorder in AI mode immediately sends selected input to Gemini. Choose manual mode first for local-only drafting. Confirming a report is always a separate step.

See [HANDOFF.md](HANDOFF.md) for remaining engineering and acceptance work.

## Places and routes
Select Places & routes from Home. Compare the two Thousand Pillar Temple approaches, highlight mapped service roads, then try the 20-second local ambulance alert. Stop demo exits early. Demo only, no public alerts or dispatch. Coordinates and cached driving geometries from [OpenFreeMap](https://openfreemap.org/) and [OSRM](https://project-osrm.org/) use [OpenStreetMap contributors’ data](https://www.openstreetmap.org/copyright) under ODbL. Routes are planning examples with estimated durations and unverified access. A service road may be private.
