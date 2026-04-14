# Guidelines for Claude

## General
- Follow best practices for security, performance, and maintainability in the code.
- Use descriptive variable and function names to improve readability.
- Follow a consistent coding style and formatting throughout the codebase.

## Important
- Do not add tracking, analytics, or any form of user data collection in the code.
- The web app shall run entirely client-side with no server-side components, and all data must be stored locally in the browser or on the user's device.


A client-side PWA for indoor orienteering athletes to simulate races: load a course, choose staircases per leg while being timed, then analyse results. No backend. No accounts. No telemetry. Fully offline.

## Architecture

- Single-page, client-side, mobile-first PWA
- Next.js 16 with App Router
- React 19 with hooks
- TypeScript strict mode
- Tailwind CSS 4
- shadcn/ui for primitives
- LocalStorage for persistence

The app is a single-page client-side app. All state lives in React hooks (`useState`, `useCallback`, `useEffect`) in `/app/page.tsx`. There is no server-side rendering and no API routes.

## Privacy — Non-Negotiable

This app makes a strong privacy promise. Every change must uphold it.

- **Zero analytics.** No event tracking, session recording, heatmaps, or third-party scripts.
- **No external runtime requests.** No phone-home, no remote API calls, no remote fonts/images. The only URLs the app opens are ones the user explicitly entered themselves (e.g. `mapUrl`).
- **Local-first.** All user data lives in `localStorage` only — never sent to a server.
- **Self-hosted assets.** Fonts (`Geist`, `Geist Mono`) via `next/font` (bundled). Icons via `lucide-react` (bundled). No CDN links.
- **Data minimisation.** Do not add new stored fields without a clear justification. Question every new piece of PII.

### How to audit

1. **No network during use.** DevTools → Network: zero requests after initial page load. Loading of examples are the only exceptions.
2. **No extra localStorage.** DevTools → Application → Local Storage: only the three keys above.
3. **No third-party scripts.** DevTools → Sources: all JS from same origin.
4. **Offline.** Disconnect after first load — all features must still work.
5. **Dependency audit.** `pnpm audit` — address critical/high CVEs before shipping.

---

## Security

- **No XSS.** Never use `dangerouslySetInnerHTML` with user-supplied content. The HTML export uses a controlled template — keep it that way.
- **No command injection.** Shell scripts: quote all variables, use `set -euo pipefail`.
- **CSP-compatible.** No inline event handlers (`onclick="…"`), no `javascript:` URLs.
- **Input validation at boundaries.** Validate all data when loaded from JSON, URL params, or QR scan. Use `CourseModel.migrate()` and `ResultModel.migrate()` as the pattern.
- **Least privilege.** No new browser permissions. Camera is used only for QR scanning, triggered explicitly by the user.
- **Dependency hygiene.** Keep deps up to date, remove unused packages.

---

## Code Quality

- **Strict TypeScript** — no `any`, no type assertions without justification.
- **pnpm** — never `npm` or `yarn`.
- **Biome** for formatting/linting: `biome check --apply`.
- Follow the naming conventions and patterns already in the codebase.
- Keep functions small and single-purpose.
- No premature abstractions — three similar lines is better than a utility used once.
- No backwards-compatibility shims for code that isn't shipped yet.

---

## UX Principles

- **Keyboard-first on race screen.** Stairwell shortcuts (A–Z), Space/Enter to advance, Backspace to undo — do not break these.
- **Progressive disclosure.** Show only what is needed at each phase. The race screen is intentionally minimal.
- **Mobile-first.** The primary use case is a phone in hand during a race. Touch targets must be large enough.
- **Clear feedback.** Every action needs a loading, error, or success state. Use `sonner` for toast notifications.
- **No zoom on race screen.** `viewport: { maximumScale: 1, userScalable: false }` is intentional — do not remove.
- **Dark mode default.** The app is used in low-light stairwells. Respect the default dark theme.
- **Offline-first.** The app must function fully after first load with no network. PWA install prompt is supported.

---

## Before Adding a Feature

1. Read `docs/PRD.md` — the feature may already be specified or explicitly excluded.
2. Check if new data fields are strictly necessary (privacy).
3. Verify the race screen still works offline after your change.
4. Test keyboard shortcuts on the race screen.
5. Run `pnpm build` — zero type errors, zero lint warnings before committing.
