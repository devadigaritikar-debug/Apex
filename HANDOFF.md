# CivicLens engineering handoff

## Start here

The project lives in D:\apexx. The intended remote is the private devadigaritikar-debug/Apex repository on main. Read README.md, inspect git status and git log, then run the checks below. Preserve the user’s local settings. Never display the key document, .env.local, credentials, request bodies or Gemini errors. Only push after reviewing the staged paths and scanning history. No paid services are authorized.

The design direction is an immersive navy and teal 3D Karnataka map with a desktop panel and mobile sheet. No reference image was supplied. Maintain accessible paths through the report list. Human decisions control severity, assignment, completion and reopening. Never imply safety certification.

## Code map

- app/page.tsx coordinates navigation, filters, role state, report deep links, notifications and language selection. app/style.css and app/map.css define responsive tokens and controls. The components use custom Tailwind CSS and Radix Dialog with Framer Motion.
- app/Map.tsx is client-only. MapLibre 6 requires scripts/map.cjs to copy its worker and shared module. Keep the explicit map container height or deck.gl can collapse to zero pixels. lib/geo.ts holds illustrative paths and a distance-based impact calculation.
- app/Report.tsx, Authority.tsx, Detail.tsx and Services.tsx are the main flows. lib/ui.ts holds client helpers and next-intl messages. lib/workflow.ts holds transitions, jurisdiction hints, comparison scoring and verification checks.
- app/api/civic/route.ts handles report creation, roles, review, support and moderation. app/api/media/route.ts restricts original evidence to its owner and staff. lib/session.ts signs cookies and limits requests per process. lib/store.ts contains SQLite and Prisma implementations with optimistic version checks. prisma/spatial.sql creates the generated PostGIS location column.
- app/api/ai/[task]/route.ts uses the official SDK, task-specific Zod schemas in lib/prompts.ts, an explicit retry and manual fallback. Tasks are report, service, translate, compare and brief. External model output cannot change a record automatically. The browser submits an editable draft, so treat stored AI text as untrusted.
- guides/services.json contains ten sample cards. scripts/smoke.mjs starts an isolated server with a disabled key. scripts/check.cjs guards staged content. scripts/audit.cjs scans history and built browser assets without printing secrets.

## Checks and known limits

Run npm run lint, npm run typecheck, npm run build, npm test and node scripts/audit.cjs. The smoke test checks 360 records, consent, masking, review restrictions, independent proof, support and fallback. Browser checks covered map loading, incident selection and the mobile reporting sheet. No live Gemini request, production PostgreSQL instance, measured 60 fps, WCAG audit or real government integration was tested. No deployment is configured.

## Recommended continuation order

1. **Before real data** replace the demo role picker and shared PIN with per-person authentication, scoped queues and durable distributed rate limits. Secure demo mode is a local-only operational choice. Staff can currently see all evidence. Add upload quarantine, stronger type validation, metadata stripping for derivatives, consent retention, redaction review and deletion policies. Regex masking cannot catch all personal data. Keep originals private. Anonymous session loss means loss of reporter access.
2. **Data quality** replace synthetic line segments, traffic, routing, facilities and IoT with validated public data where permitted. The map uses a time-driven sample adapter and straight-line route estimates. No road-network routing, government API or live traffic provider is connected. Inspection dates are recorded manually. Fleet and drone attachments use the report location and caption. Add structured capture metadata, per-road maintenance histories and evaluated forecasting.
3. **Workflow** extend the duplicate score beyond location, time, category, token overlap and exact file hashes. Add perceptual matching and a reversible staff merge. Linking is available now. Add durable escalation settings, a dedicated moderation and appeals queue, detailed trends and population impact. In-app updates refresh every 45 seconds. PDFs currently use browser printing. Public reports show evidence receipt events without public media derivatives.
4. **Guidance and languages** replace the ten summaries with reviewed official documents, versioned citations, retrieval and verified contact information. Current guidance uses one selected card plus optional uploaded content. Scheme matching is indicative. Expand partial Kannada and Hindi translations to all form labels, notices, errors and officer messages. Validate voice support and captions across devices. The sign-language entry links to ISLRTC only.
5. **Reliability** check live Gemini against a confirmed free-tier project using synthetic input. Review SDK schema compatibility and quota behavior. Exercise PostGIS, add migrations, scale queries beyond whole-queue reads, test offline behavior and improve small landscape screens. The service worker caches a shell only. The AI fallback preserves manual work and does not fabricate observations.
