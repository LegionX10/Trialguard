# TrialGuard - Free-Trial & Subscription Expiry Tracker

A React Native (Expo) app that stops free trials and subscriptions charging you by surprise.

People sign up for a trial, forget it, and get billed weeks later for something they never
used. I thought of this idea after a friend of mine got charged 100$ repeatedly without his knowledge. TrialGuard is a checklist of everything you pay for: enter the service, cost and
renewal date, and it schedules a local notification **48 hours before the charge** so there
is still time to cancel. Everything stays on the device — no account, no bank connection,
no server.

**Repository:** https://github.com/LegionX10/Trialguard
**Module:** Mobile Applications (UFCF7H-15-3) — Practical Skills Assessment
**Student:** Lujain Shakeeb

---

## Download

**[⬇ Download the Android APK](https://github.com/LegionX10/Trialguard/releases/download/v1.0.0/application-fd37527b-e7b0-4968-b92c-04d6381c67e4.apk)** (79 MB)
— installs on any Android device with reminders fully working. No dev server, no account.

Allow the "unknown source" warning, then grant notification permission on first launch.
**Settings → Diagnostics → Send a test** fires a real notification in about five seconds.

> Reminders cannot be evaluated in **Expo Go on Android** — see
> [Known issues](#known-issues--future-improvements). The app says so rather than failing
> silently, but only the APK above demonstrates the feature.

Also on the [releases page](https://github.com/LegionX10/Trialguard/releases/tag/v1.0.0).
Built with EAS (`preview` profile) from commit `8ba7e6f`, Expo SDK 57 ·
[build log](https://expo.dev/accounts/legionx11/projects/trialguard/builds/fd37527b-e7b0-4968-b92c-04d6381c67e4)

---

## Screenshots

| Home | Upcoming | Insights | Settings |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/01-home.png) | ![Upcoming](docs/screenshots/02-upcoming.png) | ![Insights](docs/screenshots/03-insights.png) | ![Settings](docs/screenshots/04-settings.png) |
| Urgency-coded list, search, filters | Charges by horizon, each with its reminder time | Totals across mixed currencies | Lead time, theme, currency, diagnostics |

| Detail | Add / edit | Dark — Home | Dark — Insights |
| --- | --- | --- | --- |
| ![Detail](docs/screenshots/05-detail.png) | ![Add](docs/screenshots/06-add-form.png) | ![Home dark](docs/screenshots/07-home-dark.png) | ![Insights dark](docs/screenshots/08-insights-dark.png) |
| States exactly when the alert arrives | Presets, validation, native date picker | Follows the system theme | One token set drives both themes |

---

## Installation & running

Requires **Node.js 22.13+** and the **Expo Go** app or an Android/iOS emulator.

```bash
git clone https://github.com/LegionX10/Trialguard.git
cd Trialguard
npm install
npm start
```

Scan the QR code with Expo Go, or use `npm run android` / `npm run ios` to launch straight
onto a device. Other scripts: `npm test`, `npm run typecheck`, `npm run web`.

To rebuild the standalone APK yourself:

```bash
npx eas-cli@latest build --profile preview --platform android
```

---

## Features

**Tracking**

- **Trials and subscriptions** name, cost, currency, billing cycle (weekly to yearly, or
  a custom day interval), renewal date, category and notes.
- **48-hour reminder**, scheduled locally on save. Configurable app-wide and overridable
  per subscription (12h, 24h, 48h, 3 days, 7 days).
- **Verifiable reminders** — Upcoming and Detail both state the exact date and time the
  alert will arrive, so the promise never has to be taken on trust.
- **Quiet-hours delivery** — optionally pin alerts to a fixed hour (default 09:00) so a
  48-hour offset never wakes you at 3am; never moved past the charge itself.
- **Renewals roll forward** — month arithmetic is day-clamped, so 31 Jan + 1 month is
  28 Feb, not 3 Mar.
- **Cancel, don't delete** — cancelled entries stop alerting but stay in history, feeding
  the "saved by cancelling" figure. Deletes offer Undo.

**Organising and insight**

- **Search** across names, categories and notes; **filters** for Active / Trials / Paid /
  Cancelled with live counts.
- **Urgency colour-coding** on every row, always paired with a text countdown so colour is
  never the only signal.
- **Monthly and yearly totals** normalised across billing cycles, with **multi-currency
  conversion** via a free public API (12-hour cache, offline fallback).
- **Trial exposure** — money committed to trials that convert unless cancelled — plus a
  per-category breakdown.

**Quality of life** - light/dark/system theme · pull-to-refresh rebuilds the OS reminder
queue · diagnostics showing how many alerts are genuinely queued · erase-all-data · an
in-app licences screen.

---

## Technologies used

| Technology | Version | Why |
| --- | --- | --- |
| React Native / Expo SDK | 0.86 / 57 | Cross-platform runtime and native module layer |
| TypeScript | 6.0 (strict) | Compile-time safety across the codebase |
| React Navigation | 7 | Bottom tabs + native stack, typed route params |
| Context API + `useReducer` | React 19.2 | State management |
| AsyncStorage | 2.2 | Local persistence |
| expo-notifications | 57 | Local reminder scheduling |
| @react-native-community/datetimepicker | 9.1 | Native date and time pickers |
| Jest + jest-expo | 29 / 57 | Unit testing |
| [ExchangeRate-API](https://www.exchangerate-api.com) | v6 | Public, key-less currency rates |

---

## Architecture

```
src/
├── components/   Reusable UI (cards, chips, banners, error boundary)
├── constants/    Storage keys, categories, currencies, config
├── hooks/        Shared ticking clock for countdowns
├── navigation/   Tab + stack graph with typed routes
├── screens/      One file per screen
├── services/     storage · notifications · fx (all side effects live here)
├── state/        Two context providers + a pure reducer
├── theme/        Design tokens and ThemeProvider
└── utils/        Pure logic: billing, format, selectors, validation
```

**Navigation.** A root native stack holds the bottom-tab navigator (Home · Upcoming ·
Insights · Settings) plus Detail, the add/edit modal and About. Detail and Edit sit on the
*root* stack rather than inside per-tab stacks, so they cover the tab bar and can be opened
from more than one tab without duplicating routes.

**State.** Two `useReducer`-backed context providers: `SettingsContext` for preferences
(read everywhere, changes rarely) and `SubscriptionsContext` for the collection. Splitting
them stops a subscription edit re-rendering every settings consumer. Every mutation
dispatches, persists to AsyncStorage, then schedules or cancels the matching notification
and writes the returned id back into state. The reducer is a pure module with no React
imports, which is what makes it directly unit-testable.

**Persistence.** All access goes through `services/storage.ts`. Reads are defensive: every
stored record is re-validated field by field, unreadable rows are dropped rather than
failing the whole load, and settings merge over defaults so older data still opens.

**Notification lifecycle.** The OS owns the queue, and it can drift from the app after a
reinstall, a settings change, or a renewal rolling over while the app was closed. So the
whole queue is rebuilt on cold start and after any global reminder change - one bulk
cancel, then one fresh schedule per subscription. Slightly more work, but the state can
never be subtly wrong.

---

## Testing

```bash
npm test
```

**147 tests across 6 suites, all passing**; `npm run typecheck` is clean under strict mode.

| Suite | Covers |
| --- | --- |
| `billing` | Month clamping, cycle advance, roll-forward, reminder computation, urgency, cost normalisation |
| `reducer` | Every action, the undo path, immutability of prior state |
| `storage` | Round trips, corrupt payloads, missing fields, settings migration |
| `notifications` | The date handed to the OS, alert wording, every case where scheduling is correctly declined |
| `fx` | Conversion plus each network failure: timeout, non-200, bad JSON, offline with and without cache |
| `selectors` | Filtering, sorting, grouping, aggregation, formatting, validation |

Tests pin an explicit `now` wherever "today" matters, so results never depend on when they
run. The AsyncStorage mock is a real in-memory store, so persistence is exercised rather
than stubbed. Failure paths are covered too: corrupt storage degrades to defaults, FX
failures fall back to cached rates labelled as stale, and a render error anywhere is caught
by `ErrorBoundary` with a retry.

---

## Accessibility

- Every interactive element has an `accessibilityRole` and descriptive label - list rows
  announce service, price, cycle and countdown in one sentence.
- Colour is never the sole signal: urgency is stated in text, and the active tab uses a
  filled icon as well as a tint.
- 44pt minimum touch targets; `radiogroup` semantics on chip groups; error banners as
  polite live regions; validation folded into the input's accessible name.
- Light and dark palettes with text/background pairs checked against WCAG AA.

---

## Known issues & future improvements

**Known issues**

- **Expo Go on Android cannot schedule reminders.** `expo-notifications` throws while its
  module is being evaluated there, so the app loads it lazily and disables reminders rather
  than crashing. A limitation of Expo Go, not the app — the [APK](#download) runs the same
  code with reminders working, verified on a physical device.
- **Web is preview only** - no notification or native date-picker support.
- **Force-stopping on Android** can drop pending alarms; the queue rebuilds on next launch.
- **Currency conversion needs one online moment.** With no network and no cache, Insights
  counts only home-currency entries, and says so on screen.
- **iOS untested on hardware** - no Mac available. Code paths are platform-guarded and the
  bundle builds, but real-device verification is outstanding.
- **No automated UI tests** - coverage is unit-level; screens were tested manually.

**Future improvements** - home-screen widget · import from receipts or bank CSV · shared
household subscriptions · per-service cancellation deep links · encrypted cloud backup ·
Detox end-to-end tests · localisation.

---

## Reflection

**The hard part was time, not UI.** Billing dates are all edge cases: adding a month to
31 January, a renewal that passed while the app was closed, a 48-hour warning for a charge
only 40 hours away. Pulling that into pure functions with an injectable `now` made it
testable and turned vague bugs into failing assertions — which is why `utils/billing.ts`
has the densest coverage in the project.

**Notifications forced a design decision.** The OS owns the queue and the two can drift.
Patching individual notifications was fragile, so the app rebuilds the whole queue whenever
drift is possible. It does more work than strictly necessary in exchange for never being
subtly wrong. Showing the exact reminder time on two screens came from the same instinct:
the promise is only worth something if the user can check it.

**The platform bites where the docs don't warn you.** Expo's documentation says local
notifications remain available in Expo Go, which is true of the *feature* - but the library
still crashes on import on Android, because a push-token listener runs at module scope and
throws before any of your code executes. Reading the docs wasn't enough; I found it by
running on a real phone and then reading the library's source. Loading the module lazily
and degrading with an honest message is better engineering than the version that worked
on paper. Choosing Context over Redux was similarly the right call at this size: two
providers, one pure reducer, no extra dependency.

**What I would do differently.** Test on a physical device far earlier, and add Detox
tests. The unit tests caught every logic bug, but all three defects I actually shipped were
invisible to them - the notification import crash, tab labels being flex shrunk and clipped
on devices reporting no bottom safe-area inset, and a truncated button label. None are
logic errors, they needed the app in front of me on a real screen.

On licensing : every dependency is MIT, listed here and in-app on the About screen,
and the exchange-rate provider's attribution is honoured with a visible credit. The app
leans on local-first design — on-device storage and local notifications deliver the whole
feature set with no server and no personal data leaving the phone.

---

## Licence

MIT — see [LICENSE](LICENSE). Exchange rates by
[ExchangeRate-API](https://www.exchangerate-api.com).
