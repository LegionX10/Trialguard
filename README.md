# TrialGuard — Free-Trial & Subscription Expiry Tracker

A React Native (Expo) mobile app that stops free trials and recurring subscriptions
charging you by surprise.

**The problem.** People sign up for a free trial, forget about it, and get charged
weeks later for something they never used. The same happens with subscriptions that
quietly renew.

**The solution.** TrialGuard is a clean checklist of everything you pay for. You enter
the service, the cost and the renewal date; the app schedules a local push notification
**48 hours before the charge** (configurable per subscription) so there is still time to
cancel. Everything is stored on the device — there is no account, no bank connection and
no server.

Built for the *Mobile Applications (UFCF7H-15-3)* Practical Skills Assessment.

---

## Download and run it

**[⬇ Download the Android APK](https://expo.dev/artifacts/eas/NIgTmP4cQom-TYZtM8wz-ueY8l7J--9yOgsKrQYcjK4.apk)**
— install on any Android device and everything works immediately, including the 48-hour
reminders. No dev server, no build step, no account.

Android will warn about installing from an unknown source; allow it. On first launch the
app asks for notification permission — grant it, then use **Settings → Diagnostics → Send
a test** to see a real notification arrive in about five seconds.

> **Please do not evaluate reminders in Expo Go on Android.** They cannot work there, for
> a platform reason explained in [the notifications section](#important-reminders-need-a-development-build-on-android).
> The app detects this and says so rather than failing silently, but only the APK above
> demonstrates the feature.

Build details: EAS `preview` profile · commit `8ba7e6f` · Expo SDK 57 ·
[build log](https://expo.dev/accounts/legionx11/projects/trialguard/builds/fd37527b-e7b0-4968-b92c-04d6381c67e4)

To run from source instead, see [Installation & running](#installation--running).

---

## Table of contents

- [Download and run it](#download-and-run-it)
- [Screenshots](#screenshots)
- [Installation & running](#installation--running)
- [Features](#features)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [Testing](#testing)
- [Accessibility](#accessibility)
- [Known issues & future improvements](#known-issues--future-improvements)
- [Reflection](#reflection)
- [Licence](#licence)

---

## Screenshots

| Home — the checklist | Upcoming — time horizon |
| --- | --- |
| ![Home screen](docs/screenshots/01-home.png) | ![Upcoming charges](docs/screenshots/02-upcoming.png) |
| Summary tiles, search, status filters and colour-coded urgency. The red bar and “in 2 days” mark anything inside the 48-hour window. | Charges grouped by horizon, each showing the exact moment its reminder will fire. |

| Insights — what it costs | Settings |
| --- | --- |
| ![Spending insights](docs/screenshots/03-insights.png) | ![Settings](docs/screenshots/04-settings.png) |
| Monthly/yearly totals with mixed currencies converted via a live exchange-rate API, plus a per-category breakdown. | Reminder lead time, delivery hour, theme, home currency, diagnostics and data erasure. |

| Detail | Add / edit |
| --- | --- |
| ![Subscription detail](docs/screenshots/05-detail.png) | ![Add subscription form](docs/screenshots/06-add-form.png) |
| Everything about one service, including a plain-language statement of when the reminder arrives. | Quick-start presets, validated inputs, native date picker and per-subscription reminder override. |

| Dark mode — Home | Dark mode — Insights |
| --- | --- |
| ![Home in dark mode](docs/screenshots/07-home-dark.png) | ![Insights in dark mode](docs/screenshots/08-insights-dark.png) |
| Full dark palette, following the system setting by default. | Every screen is themed from one token set, so light and dark stay consistent. |

> Screenshots were captured from the running app at a 390×844 mobile viewport.

---

## Installation & running

### Prerequisites

- **Node.js 22.13 or newer** (Expo SDK 57 requirement)
- **npm** (ships with Node)
- The **Expo Go** app on your phone, or an Android emulator / iOS simulator

### Steps

```bash
git clone <your-repository-url>
```

```bash
cd trialguard
```

```bash
npm install
```

```bash
npm start
```

Then scan the QR code with Expo Go (Android) or the Camera app (iOS). To launch straight
onto a connected device or emulator:

```bash
npm run android
```

```bash
npm run ios
```

### Other scripts

| Command | What it does |
| --- | --- |
| `npm test` | Runs the Jest unit-test suite |
| `npm run test:coverage` | Runs the tests with a coverage report |
| `npm run typecheck` | Type-checks the whole project with `tsc --noEmit` |
| `npm run web` | Runs the app in a browser (used for the screenshots above) |

### Important: reminders need a development build on Android

TrialGuard only ever schedules **local** notifications — there is no push server and no
device token. Even so, `expo-notifications` **cannot be used in Expo Go on Android**.

The reason is not the feature, it is the import. `expo-notifications/build/index.js`
re-exports `DevicePushTokenAutoRegistration.fx`, which registers a device-push-token
listener at module scope, and that helper `throw`s on Android inside Expo Go (remote push
was removed from Expo Go in SDK 53). The throw happens while the module is being
evaluated, so a plain top-level `import` crashes the app on launch regardless of which
APIs you actually call.

The app handles this rather than crashing: `expo-notifications` is `require`d lazily and
only on builds that can load it. In Expo Go on Android everything else works normally —
navigation, state, persistence, currency conversion — and the UI states plainly that
reminders are unavailable instead of showing an alert time that will never fire.

| Where you run it | Reminders |
| --- | --- |
| **Development build** (Android or iOS) | Full functionality — this is the intended target |
| Expo Go on **iOS** | Works (local notifications only) |
| Expo Go on **Android** | Unavailable; the app runs and says so |
| Web (`npm run web`) | Unavailable; used for preview and screenshots only |

**A ready-built APK with working reminders is linked at the top of this README** — install
that and everything works, with no build step and no dev server.

To rebuild it yourself:

```bash
npx eas-cli@latest build --profile preview --platform android
```

Or, for a development build that connects to Metro with hot reload:

```bash
npx eas-cli@latest build --profile development --platform android
```

```bash
npx expo start --dev-client
```

On any of these builds, the first save asks for notification permission. Use
**Settings → Diagnostics → Send a test** to confirm delivery in about five seconds rather
than waiting 48 hours, and the counter above it shows how many alerts are genuinely queued
with the OS.

---

## Features

### Core

- **Track trials and subscriptions.** Name, cost, currency, billing cycle
  (weekly / monthly / quarterly / yearly / custom interval), renewal date, category and
  free-text notes.
- **Automatic 48-hour reminder.** Saving a subscription schedules a local notification
  48 hours before the charge. The lead time is configurable app-wide and can be
  overridden per subscription (12h, 24h, 48h, 3 days, 7 days).
- **Reminders you can verify.** The Upcoming screen and the detail screen both state the
  exact date and time each alert will arrive, so you never have to take it on trust.
- **Quiet-hours delivery.** Optionally pin reminders to a fixed time of day (default
  09:00) so a 48-hour offset never wakes you at 3am. The app will never move a reminder
  past the charge it is warning about.
- **Recurring renewals roll forward.** A monthly subscription added in January shows its
  *next* charge, not a stale one — month arithmetic is day-clamped, so 31 January plus one
  month is 28 February, not 3 March.
- **Cancel, don't delete.** Marking a subscription cancelled stops its reminders but
  keeps it in history, which feeds the "saved by cancelling" figure on Insights.
- **Undo delete.** Deleting shows a snackbar with an Undo action that also restores the
  cancelled reminder.

### Organising

- **Search** across names, categories and notes.
- **Status filters** — Active, Trials, Paid, Cancelled, each with a live count.
- **Urgency colour-coding** on every row (overdue / within 48h / this week / later),
  always paired with a text countdown so colour is never the only signal.
- **Nine categories** with distinct colours and icons.
- **Quick-start presets** for common services, and `+7d / +14d / +30d` date shortcuts for
  typical trial lengths.

### Insights

- **Monthly and yearly totals** normalised across every billing cycle.
- **Multi-currency support.** Subscriptions billed in other currencies are converted into
  your home currency using live rates from a free public API, with a 12-hour cache.
- **Trial exposure** — how much money is committed to trials that will convert unless you
  cancel.
- **Saved by cancelling** — annualised value of everything you have cancelled.
- **Category breakdown** with proportional bars.

### Quality of life

- **Light / dark / system theme**, applied from a single token set.
- **Pull-to-refresh** on Home rebuilds the OS reminder queue from current data.
- **Diagnostics** showing how many reminders are actually queued, plus a five-second test
  notification.
- **Erase all data** with a confirmation dialog.
- **About & licences** screen listing every dependency and its licence.

---

## Technologies used

| Technology | Version | Why |
| --- | --- | --- |
| React Native | 0.86 | Cross-platform UI runtime |
| Expo SDK | 57 | Native module layer, tooling, Expo Go delivery |
| TypeScript | 6.0 (strict) | Compile-time safety across the whole codebase |
| React Navigation | 7 | Bottom tabs + native stack, typed route params |
| Context API + `useReducer` | React 19.2 | State management |
| AsyncStorage | 2.2 | Local persistence |
| expo-notifications | 57 | Local reminder scheduling |
| @react-native-community/datetimepicker | 9.1 | Native date and time pickers |
| @expo/vector-icons (Ionicons) | 15 | Iconography |
| Jest + jest-expo | 29 / 57 | Unit testing |
| [ExchangeRate-API](https://www.exchangerate-api.com) (`open.er-api.com`) | v6 | Public, key-less currency rates |

---

## Architecture

```
trialguard/
├── App.tsx                      Provider composition and entry point
├── src/
│   ├── components/              Reusable presentational UI
│   │   ├── Banner.tsx           Inline error / warning / info messages
│   │   ├── Button.tsx           Four themed variants
│   │   ├── Card.tsx             Rounded surface
│   │   ├── ChipGroup.tsx        Selectable pills with radio semantics
│   │   ├── EmptyState.tsx       Illustrated placeholders
│   │   ├── ErrorBoundary.tsx    Top-level crash recovery
│   │   ├── Screen.tsx           Page shell with safe-area handling
│   │   ├── SettingRow.tsx       Settings list row
│   │   ├── Snackbar.tsx         Transient toast with Undo
│   │   ├── StatTile.tsx         Figure + caption tile
│   │   ├── SubscriptionCard.tsx List row
│   │   └── TextField.tsx        Labelled input with inline validation
│   ├── constants/               Storage keys, categories, currencies, config
│   ├── hooks/
│   │   └── useNow.ts            Shared ticking clock for countdowns
│   ├── navigation/
│   │   ├── RootNavigator.tsx    Tabs + stack graph
│   │   └── types.ts             Typed route params
│   ├── screens/                 One file per screen
│   ├── services/
│   │   ├── fx.ts                Exchange-rate fetch, cache, conversion
│   │   ├── notifications.ts     Permission, channel, schedule/cancel
│   │   └── storage.ts           AsyncStorage repository
│   ├── state/
│   │   ├── SettingsContext.tsx      Preferences provider
│   │   ├── SubscriptionsContext.tsx Collection provider + side effects
│   │   └── subscriptionsReducer.ts  Pure state machine
│   ├── theme/                   Design tokens + ThemeProvider
│   ├── types/                   Domain types
│   └── utils/                   Pure logic: billing, format, selectors, validation
├── __tests__/                   Six Jest suites
└── docs/screenshots/            README screenshots
```

### Navigation

```
NavigationContainer
└── RootStack (native stack)
    ├── Tabs (bottom tabs) ── Home · Upcoming · Insights · Settings
    ├── SubscriptionDetail    pushed from any tab
    ├── EditSubscription      modal presentation, serves both add and edit
    └── About                 pushed from Settings
```

Detail and Edit live on the *root* stack rather than inside per-tab stacks, so they cover
the tab bar and can be opened from more than one tab without duplicating routes.

### State management

Two Context providers, each backed by a `useReducer`:

- **`SettingsContext`** — preferences. Separate from the list because it is read almost
  everywhere but changes rarely, so a subscription edit does not re-render every consumer
  of settings.
- **`SubscriptionsContext`** — the collection, plus the side effects that keep
  AsyncStorage and the OS notification queue in step with it.

Every mutation follows the same path:

1. `dispatch` — state updates immediately, so the UI feels instant
2. a persistence effect writes the list to AsyncStorage
3. the action handler schedules or cancels the matching notification and writes the
   returned notification id back into state

The reducer itself is a pure module with no React imports, which is what makes the state
machine directly unit-testable.

### Persistence

All reads and writes go through `services/storage.ts`, so no screen touches an
AsyncStorage key directly. Reads are deliberately defensive — every stored subscription is
re-validated field by field on load, unreadable rows are dropped rather than failing the
whole load, and settings are merged over the defaults so data written by an older version
still opens.

### Notification lifecycle

Scheduled notifications do not survive an app reinstall, and a recurring renewal may roll
over while the app is closed. TrialGuard therefore rebuilds the entire queue on cold start
(and after any global reminder setting changes): one bulk cancel, then one fresh
`scheduleNotificationAsync` per schedulable subscription. That is the only reliable way to
guarantee what the OS will deliver matches what the app is showing.

---

## Testing

```bash
npm test
```

**147 tests across 6 suites, all passing.** `npm run typecheck` is also clean under
TypeScript strict mode.

| Suite | Covers |
| --- | --- |
| `billing.test.ts` | Date arithmetic: month clamping (31 Jan → 28/29 Feb), cycle advance, roll-forward, reminder computation, urgency bucketing, cost normalisation |
| `reducer.test.ts` | Every reducer action, the undo path, and immutability of previous state |
| `storage.test.ts` | Round trips, corrupt payloads, missing fields, unknown enum values, settings migration, erase |
| `notifications.test.ts` | What date is handed to the OS, notification wording, and every case where the app correctly declines to schedule |
| `fx.test.ts` | Currency conversion plus each network failure mode: timeout, non-200, malformed JSON, offline-with-cache, offline-without-cache |
| `selectors.test.ts` | Filtering, searching, sorting, grouping, spend aggregation, formatting, form validation |

Tests pin an explicit `now` wherever "today" matters, so results never depend on when the
suite runs. `expo-notifications` and AsyncStorage are mocked in `jest.setup.js`; the
AsyncStorage mock is a real in-memory store, so the persistence layer is exercised for
real rather than stubbed.

### Error handling verified by the tests

- Corrupt or partially written storage degrades to defaults instead of crashing on launch
- Notification failures return `null` and surface as "no reminder scheduled" in the UI
- FX failures fall back to cached rates and label them as stale; with no cache at all,
  Insights still renders using only home-currency entries and says so
- A render error anywhere in the tree is caught by `ErrorBoundary` and offers a retry

---

## Accessibility

- Every interactive element has an `accessibilityRole` and a descriptive
  `accessibilityLabel` — list rows announce the service, price, cycle and countdown in one
  sentence.
- Colour is never the sole carrier of meaning: urgency is stated in text alongside the
  colour, and the selected tab uses a filled icon as well as a tint.
- Minimum 44–46pt touch targets on buttons and rows; `hitSlop` on small icon buttons.
- Chip groups expose `radiogroup` / `radio` semantics with correct selected state.
- Error banners use `accessibilityRole="alert"` with a polite live region.
- Validation messages are folded into the input's accessible name, so a screen reader
  announces the problem and not just the field.
- Full light and dark palettes with text/background pairs checked against WCAG AA.

---

## Known issues & future improvements

### Known issues

- **Expo Go on Android cannot schedule reminders.** `expo-notifications` throws while its
  module is being evaluated inside Expo Go on Android, so the app loads it lazily and
  disables reminders there rather than crashing. This is a limitation of Expo Go, not of
  the app: the [APK linked above](#download-and-run-it) runs the same code with reminders
  fully working, verified on a physical Android device.
- **Web is for preview only.** The app runs in a browser (that is how the screenshots were
  taken), but `expo-notifications` has no web implementation, so reminders do not fire and
  the diagnostics counter reads `0`. The native date picker is also unavailable on web.
- **Force-stopping the app on Android** can cause the OS to drop pending alarms. The queue
  is rebuilt on next launch, but a reminder could be missed in the meantime.
- **Currency conversion needs one online moment.** With no network and no cached rates,
  Insights totals only include subscriptions already in your home currency. This is stated
  on screen rather than hidden.
- **Exchange rates are cached for 12 hours,** so totals can lag intraday moves slightly.
- **No automated UI tests.** Coverage is unit-level; screens were tested manually.
- **iOS has not been tested on a physical device** — no Mac hardware was available. The
  code paths are platform-guarded and the iOS bundle builds, but real-device verification
  is outstanding.

### Future improvements

- Home-screen widget showing the next charge
- Import from an emailed receipt or a bank CSV, to remove manual entry
- Shared/household subscriptions with a second person notified
- Per-service cancellation deep links ("Cancel Netflix" opening the right settings page)
- Cloud backup and restore, opt-in and end-to-end encrypted
- Detox end-to-end tests for the add → remind → cancel flow
- Localisation; currently English-only with a 24-hour clock

---

## Reflection

**Planning navigation first paid off.** Deciding early that Detail and Edit belong on the
root stack rather than inside each tab avoided duplicated routes when the second tab also
needed to open a subscription. Typing the route params up front turned what are usually
runtime navigation bugs into compile errors.

**The hardest part was not the UI — it was time.** Billing dates are full of edge cases:
adding a month to 31 January, a subscription whose renewal passed while the app was
closed, a 48-hour reminder for a charge that is only 40 hours away. Pulling all of it into
pure functions in `utils/billing.ts` with an injectable `now` made the behaviour testable
and turned vague bugs into failing assertions. That module has the densest test coverage
in the project for exactly that reason.

**Notifications forced a design decision.** The OS owns the queue, not the app, and the
two can drift — after a reinstall, after a settings change, after a renewal rolls over.
Trying to patch individual notifications was fragile, so the app instead rebuilds the
whole queue whenever it might have drifted. It does slightly more work than strictly
necessary, and in exchange the state can never be subtly wrong. Showing the user the exact
reminder time on two screens came out of the same instinct: the promise is only worth
anything if it is verifiable.

**Choosing Context over Redux** was the right call at this size. Two providers, one pure
reducer, no extra dependency. Splitting settings from the list was a deliberate
performance choice rather than an organisational one.

**On licensing and best practice** (MO4): every dependency is MIT-licensed and listed both
in this README and inside the app on the About screen; the exchange-rate provider's
attribution requirement is honoured with a visible credit and link. The wider trend the
app leans on is local-first design — on-device storage and local notifications deliver the
whole feature set with no server, no account and no personal data leaving the phone, which
is simultaneously cheaper to run, more private, and fully functional offline.

**The platform bites in places the docs don't warn you about.** The Expo documentation says
local notifications remain available in Expo Go, which is true of the *feature* — but
`expo-notifications` still crashes on import inside Expo Go on Android, because a
push-token listener runs at module scope and throws before any of your code executes.
Reading the documentation was not enough; I only found it by running the app on a real
phone and then reading the library's own source. The fix — loading the module lazily and
letting the app degrade with an honest message instead of a red screen — is better
engineering than the version that "worked" on paper.

**What I would do differently.** I would test on a physical device far earlier, and add
Detox end-to-end tests. The unit tests caught every logic bug, but each of the three real
defects I shipped and then fixed was invisible to them: the notification import crash,
bottom tab labels being flex-shrunk and clipped on any device reporting no bottom
safe-area inset, and a truncated button label. None of those are logic errors, and none
would ever fail an assertion — they needed the app in front of me on a real screen.

---

## Licence

Released under the MIT Licence — see [LICENSE](LICENSE).

Exchange rates provided by [ExchangeRate-API](https://www.exchangerate-api.com).
