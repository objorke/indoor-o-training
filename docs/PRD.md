# Product Requirements Document — Indoor Orienteering Training

## 1. Overview

Indoor Orienteering Training is a progressive web app (PWA) that helps orienteers drill stairwell selection decisions during indoor races. The core problem it solves: in a multi-storey building race the critical skill is instantly choosing the right stairwell for each leg. This app simulates that decision loop with a printed map, a timer, and a touch/keyboard interface for entering chosen routes.

The app is entirely client-side. No account, no backend, no telemetry. All data lives in `localStorage`.

---

## 2. User Stories

- As a runner, I want to practice stairwell selection on a specific course so I can improve decision speed.
- As a coach, I want to define courses with valid routes and distribute them via QR code.
- As a runner, I want to see how much time I lose from suboptimal route choices.
- As an event organiser, I want to export a multi-course TrainingEvent file for athletes to import.
- As a runner, I want to back up my courses and results so I can move to a new device.

---

## 3. Screens & Features

### 3.1 Courses Overview (Home)

Default screen. Shows all saved courses.

**Course row** displays:
- Course name (wraps if too long)
- Event name (wraps if too long)
- Event date
- Gold star — shown only when the runner has at least one race where every leg used the minimum-length valid route (no running time loss)

**Row actions** (right-aligned, always visible, never clipped):
- Play — start a race
- Results (with race count badge) — open results history
- Map pin — open `mapUrl` in new tab (only shown if `mapUrl` is set)
- Pencil — edit course

**Header actions:**
- Scan QR — import course or result via device camera
- Import — import JSON file (course or TrainingEvent) or load an example URL
- + — create new blank course

**Footer:**
- "About the app" link
- GitHub icon link
- Version string
- "Backup" link — downloads `indoor-o-training-backup-YYYY-MM-DD.json` containing all courses and race history

---

### 3.2 Edit Course

Tabbed editor for a course configuration.

**Details tab:**
- Course name (text input)
- Event name (text input)
- Event date (date input)
- Map URL (text input — used for the map pin link)
- Controls (number input, 1–99, number of control points, determines number of legs = controls + 1)
- Stairwells (A–Z, skipping I) — add/remove individual letters; next available letter suggested automatically

**Routes tab (Valid routes):**
- Leg-by-leg list (Start→1, 1→2 … N→Finish)
- Each leg has one or more route entries: route string + optional length in metres
- Route strings encode direction: uppercase letter = going up that stairwell, lowercase = going down, `-` = stay on same floor
- Route badges displayed visually (red = up, blue = down, grey = flat)
- Add / edit / remove routes

**Routes tab (Invalid routes):**
- Same structure as valid routes; routes marked invalid disqualify a race result

**Actions:**
- Save (persists to `localStorage` under `STORAGE_COURSES`)
- Delete course + cascade-delete all associated race results (with confirmation)
- Export JSON — downloads TrainingEvent format (filename: `indoor-o-training-export-YYYY-MM-DD.json`)
- Export Report — downloads HTML report with course details
- Start race — saves and transitions to race screen

---

### 3.3 Start Race

Pre-race screen shown before timing begins.

- Displays course name (large) and event name
- Runner name input (persisted to `STORAGE_RUNNER_NAME` across sessions)
- Audio selection: None / Random / The Annoying Orange / Ylvis – The Fox
- Start button

---

### 3.4 Race Screen

Full-screen, viewport-locked (no page scroll). The race timer begins when the runner taps Start.

**Header (shrink-0):**
- Home/cancel button (with "Leave Race?" confirmation)
- Leg title: "Start → 1", "1 → 2", ..., "N → Finish"
- Mute/unmute button (only if audio is playing)
- Current floor indicator — large circle showing estimated current floor (only if floors configured on course)

**Route display (shrink-0, max 3 rows before scrolling, no visible scrollbar):**
- Badges for each step selected this leg (red = up, blue = down, grey = flat)
- Undo button right-aligned, yellow background (`bg-yellow-400`), always visible
- "No stairs selected" placeholder when empty

**Stairwell buttons (flex-1, scrollable, no visible scrollbar):**
- 4-column grid
- Each stairwell: red UP button + blue DOWN button stacked, large letter overlay
- Dimmed and non-interactive while paused

**Navigation buttons (shrink-0):**
- Previous (only shown after first leg; disabled while paused)
- Pause / Resume icon button
- Next / Finish (disabled while paused; label changes on last leg)

**Timers (shrink-0):**
- Race Time — total elapsed time excluding pauses
- Leg Time — time on current leg excluding pauses
- Format: `MM:SS.CS` (centiseconds)

**Keyboard shortcuts:**
| Key | Action |
|-----|--------|
| Uppercase letter | Add stairwell going UP |
| Lowercase letter | Add stairwell going DOWN |
| `-` | Add "same floor" step |
| `Backspace` | Undo last step |
| `Enter` | Next leg |
| `Shift+Enter` | Previous leg |
| `Space` | Toggle pause |

**Pause behaviour:**
- Timer (race + leg) freezes
- Audio pauses
- Stair buttons disabled
- Pause time stored per leg in `LegResult.pauseTime`; subtracted from both timers on resume

**Validation on Next:**
1. If floor tracking is configured and current floor ≠ expected floor: "Wrong Floor?" dialog
2. If route not in `validRoutes` for this leg: "Invalid Route?" dialog
3. Both dialogs offer "Let me correct it" (dismiss) or "Continue" (proceed)
4. Continue warning: "If you continue, your route may not be valid and you may get disqualified."
5. Invalid route dialog also notes the app may sometimes be wrong but there is likely a shorter route.

---

### 3.5 Results History

Table of all races for a course, sorted: verified fastest first, then unverified, then disqualified.

**Columns:**
- Rank
- Runner name + timestamp
- Time breakdown: thinking time (🧠), running time (🦶), total
- Δ vs. personal best (thinking / running / total)
- Status badge: Verified / Unverified / Disqualified

**Actions:**
- Click row → Detailed Results
- Export Report (HTML)
- Export JSON (course + all results, filename: `indoor-o-training-export-…`)
- Import JSON results (validates against current course)
- Back to courses

---

### 3.6 Detailed Results

Single-race deep-dive. 3-column table (no horizontal scroll):

**Columns:**
- Leg (Start → 1 etc.)
- Route — your route badges + distance; below it: best route + distance/time saved (if you took a longer route)
- Time — 🧠 thinking / 🦶 running / total; below: Δ from personal best per sub-time (stacked, separated by divider)

**Summary section:**
- Runner name (inline editable)
- Course name / event name / date
- Total thinking time, running time, total time with diffs

**If pause was used:**
- "Race was paused for X:XX (not counted in total time)" notice

**Actions:**
- Verify / approve / disapprove individual leg routes (updates course `validRoutes`/`invalidRoutes`)
- Edit runner name
- Delete result
- New race
- Race again
- Back to results history
- Share result (QR code dialog)

---

### 3.7 QR Code

Generates a shareable URL encoding the full course definition.

- Compressed (`z` parameter, zlib) or uncompressed query params
- Shows byte savings percentage
- Copy URL button
- QR image for scanning with another device

---

### 3.8 About

Documentation screen covering:
- How to use the app
- Installing as PWA (iOS/Android/Desktop)
- Data storage model
- Privacy statement
- Source code link

---

## 4. Data Model

### Course
```typescript
{
  id: string                     // UUID
  courseName: string
  eventName?: string
  eventDate?: string             // YYYY-MM-DD
  mapUrl?: string
  controls: number               // number of control points
  stairs: string[]               // e.g. ["A","B","C"]
  floors?: number[]              // floor number per control (index 0 = start)
  validRoutes?: Route[][]        // [legIndex][routeIndex]
  invalidRoutes?: Route[][]
}
```

### Route
```typescript
{ route: string; length?: number; difficulty?: number }  // length in metres
```

Route string encoding: uppercase = up, lowercase = down, `-` = same floor.
Example: `"Ab"` = stair A up, then stair B down.

### LegResult
```typescript
{
  route: string[]     // e.g. ["A↑","B↓"]
  thinkingTime: number  // ms, excludes pause time
  pauseTime?: number    // ms paused on this leg (informational)
}
```

### Result
```typescript
{
  legs: LegResult[]
  courseId: string
  date: string        // ISO timestamp
  runnerName?: string
}
```

---

## 5. Timing Model

- Timer uses `performance.now()` + `requestAnimationFrame` for centisecond precision.
- `raceTime = now − raceStartTime − totalPausedMs`
- `legTime  = now − legStartTime  − legPausedMs`
- Running time = `(routeLengthMetres / 4) × 1000` ms (fixed speed: 4 m/s).
- Total leg time = thinkingTime + runningTime.
- Pause time is stored per leg but **never** included in any reported time.

---

## 6. Storage

All keys defined in `lib/constants.ts`:

| Constant | Key | Content |
|----------|-----|---------|
| `STORAGE_COURSES` | `io-trainer-courses` | `Course[]` |
| `STORAGE_HISTORY` | `io-trainer-history` | `Result[]` (max 100) |
| `STORAGE_RUNNER_NAME` | `io-trainer-runner-name` | string |
| `STORAGE_CONFIG` | `io-trainer-config` | legacy config |

---

## 7. Sharing & Import

- **QR code** — encodes full course definition as compressed URL parameter `z`
- **JSON export** — `TrainingEvent` format supports multiple courses in one file
- **JSON import** — file picker or URL fetch; handles single course or multi-course events
- **Backup** — full dump of courses + history as `indoor-o-training-backup-YYYY-MM-DD.json`
- **URL import** — visiting a share URL auto-imports the course (with update-or-add confirmation)

---

## 8. PWA Requirements

- `manifest.json` with `display: standalone`, dark theme colours
- Service worker for offline capability
- `viewport` meta: `maximumScale=1, userScalable=false` (prevents accidental zoom during race)
- Race screen uses `fixed inset-0` overlay to prevent any page scroll

---

## 9. Non-Requirements

- No user accounts
- No backend or API
- No analytics, tracking, or telemetry of any kind
- No social features
- No map rendering (runners use a printed map)
