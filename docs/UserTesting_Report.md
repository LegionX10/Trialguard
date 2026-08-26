# User Testing Report — TrialGuard

**Module:** Mobile Applications (UFCF7H-15-3)
**Assessment Component:** User Testing (25%)
**Student Name:** [FILL: your name]
**Student Number:** [FILL: your number]
**App Title:** TrialGuard — Free-Trial & Subscription Expiry Tracker
**Repository:** [FILL: GitHub URL]
**Date of Testing:** [FILL: date range]
**Word Count:** [FILL: final count — target 1,000–1,500]

> **How to use this document.** Everything that could be written before the sessions has
> been written. Fields marked **[FILL: …]** can only be completed from real sessions —
> replace every one of them, then delete this box and the indented guidance boxes.
> The companion file `UserTesting_Evidence.md` contains the blank logs, interview script
> and survey needed to run the sessions.

---

## 1. Overview

TrialGuard is a React Native (Expo SDK 57) mobile application that tracks free trials and
recurring subscriptions and warns the user with a local notification **48 hours before
each charge**, so there is still time to cancel. It stores everything on-device, has no
account and no bank connection, and converts multi-currency spending into a single home
currency using a public exchange-rate API.

This report documents user testing of that application. The purpose was to establish
whether the app's central promise — *"you will be warned in time"* — is actually
understood and trusted by real users, and whether the supporting flows (adding a
subscription, interpreting the reminder, reading the spending totals) are usable without
explanation.

The assessment brief's suggested scenarios (activity tracking, goal setting, social
features) describe a fitness application. These have been adapted to the equivalent core
journeys in this app's domain: subscription entry, reminder comprehension, spend analysis
and cancellation. The testing *method* prescribed by the brief — task-based scenarios,
20–45 minute sessions, interviews and a satisfaction survey — is followed unchanged.

---

## 2. Testing Design & Methodology

### 2.1 Objectives

1. Determine whether users can add a free trial without guidance, and whether the
   distinction between **Free trial**, **Paid** and **Cancelled** is understood.
2. Test whether users can correctly state **when** they will be warned about a given
   charge — the app's core value proposition.
3. Evaluate whether the urgency signalling on the Home list (colour bar plus countdown)
   communicates priority at a glance.
4. Assess comprehension of the Insights screen, particularly totals that mix currencies.
5. Identify confusing controls, missing feedback and unmet expectations.
6. Measure overall satisfaction quantitatively using the System Usability Scale (SUS).

### 2.2 Test Environment

| Item | Detail |
| --- | --- |
| App version | v1.0.0 (commit [FILL: short SHA]) |
| Build type | **Development build** — not Expo Go (see note below) |
| Devices | [FILL: e.g. Samsung A52 (Android 14), Pixel 6 emulator, iPhone 12] |
| Network | Wi-Fi, plus airplane mode for the offline resilience task |
| Session length | 20–30 minutes |
| Location | [FILL: e.g. quiet room on campus] |
| Recording | [FILL: screen recording / written observation log / both] |
| Facilitator | [FILL: your name], acting as observer only |

> **Technical constraint affecting the environment.** Testing had to be conducted on an
> Android **development build** rather than Expo Go. `expo-notifications` registers a
> device-push-token listener at module scope, and that listener throws inside Expo Go on
> Android because remote push was removed from Expo Go in SDK 53. The app now loads the
> module lazily and degrades gracefully rather than crashing, but reminders genuinely
> cannot fire in Expo Go on Android — so testing the headline feature there would have
> produced invalid results. This was discovered during development and is documented in
> the project README.

### 2.3 Participant Recruitment & Demographics

Participants were recruited to vary along the two axes that plausibly affect performance
in this app: **technical confidence** and **number of subscriptions currently held**.
All data is anonymised; participants are referred to as P1–P5.

| ID | Age band | Occupation | Tech familiarity | Subscriptions held | Prior tracker use |
| --- | --- | --- | --- | --- | --- |
| P1 | [FILL] | [FILL] | [FILL: Low/Med/High] | [FILL] | [FILL: Y/N] |
| P2 | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| P3 | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| P4 | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| P5 | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |

**Recruitment rationale.** [FILL: 2–3 sentences — why these people, and what spread you
were deliberately trying to achieve. State honestly if it is a convenience sample.]

### 2.4 Methodology

A **mixed-methods, task-based usability test** was used, structured in four stages:

1. **Briefing and consent (3 min).** Participants were told they were testing the app,
   not being tested themselves, and were asked to think aloud. Consent was recorded on
   the form in the evidence pack.
2. **Task scenarios (12–18 min).** Seven scenarios (Section 3), given as goals rather
   than instructions — e.g. *"You have just started a Netflix free trial that ends in a
   week. Set things up so you don't get charged by accident."* The facilitator did not
   intervene unless a participant was stuck for more than 90 seconds, at which point the
   task was recorded as **Assisted**.
3. **Semi-structured interview (5–8 min).** Prompts covering expectations, trust in the
   reminder, and comparison with how they currently manage subscriptions.
4. **Survey (3 min).** The 10-item System Usability Scale plus four app-specific Likert
   items.

**Measures collected per task:** completion status (Success / Assisted / Fail), time on
task, number of errors or wrong taps, and verbatim think-aloud comments.

Sessions were kept structurally identical so results could be compared fairly across
participants, as the brief recommends.

---

## 3. Test Scenarios and Tasks

Scenarios were derived from the app's core journeys and deliberately target the areas
identified during development as most likely to confuse — particularly the reminder edge
case in T3 and the mixed-currency total in T5.

| # | Scenario given to participant | Expected outcome | Feature under test |
| --- | --- | --- | --- |
| T1 | "You've started a Netflix free trial ending in 7 days; it will cost £10.99/month. Add it." | Subscription saved with status *Free trial* | Add form, presets, date shortcuts, validation |
| T2 | "When will the app warn you about it? Show me." | Reads reminder time from Detail or Upcoming | Reminder card, Upcoming timeline |
| T3 | "This other trial charges you in 40 hours. Will you get a warning? Why not?" | Recognises the charge is inside the 48-hour window, so no reminder is possible | Edge-case messaging |
| T4 | "Which subscription charges you soonest?" | Identifies top item / red urgency bar | List sorting, urgency colour + countdown |
| T5 | "How much are you spending per month in total?" | Reads the converted total on Insights | Insights, FX conversion |
| T6 | "You've cancelled your gym. Record that, then tell me how much you're saving a year." | Marks cancelled, reads "Saved by cancelling" | Status change, Insights |
| T7 | "You want a full 3 days' warning instead of 2, for everything." | Changes default warning time in Settings | Settings, reschedule behaviour |

**Optional resilience task (T8).** With the device in airplane mode, open Insights.
Expected: cached rates shown with a "stale" warning, or a clear message that only
home-currency subscriptions are counted — not a crash or a blank screen.

---

## 4. Execution & Evidence

Five sessions were conducted between [FILL: dates]. Full observation logs, the interview
script, completed surveys and screenshots are in `UserTesting_Evidence.md` and the
`docs/screenshots/` folder.

### 4.1 Task completion summary

Legend: **S** = success unaided · **A** = assisted · **F** = failed

| Task | P1 | P2 | P3 | P4 | P5 | Success rate | Mean time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 Add trial | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T2 Find reminder time | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T3 Explain no-reminder case | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T4 Identify soonest charge | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T5 Read monthly total | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T6 Cancel + read savings | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T7 Change warning time | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |

**Overall task success rate:** [FILL]% · **Mean SUS score:** [FILL] / 100
*(SUS interpretation: 68 is average; above 80 is good; below 50 is poor.)*

### 4.2 Key observations

[FILL: 4–6 bullets of what you actually saw. Write behaviour, not opinion — "three of five
participants tapped the price before the row itself", not "the layout was confusing".
Include at least one thing that went well, and note where participants disagreed with
each other.]

- [FILL]
- [FILL]
- [FILL]
- [FILL]

---

## 5. Analysis & Findings

### 5.1 Usability issues identified

Severity: **High** = blocks the core promise · **Medium** = causes hesitation or error ·
**Low** = cosmetic or preference.

| # | Issue | Evidence (participant + verbatim quote) | Frequency | Severity | Proposed fix |
| --- | --- | --- | --- | --- | --- |
| 1 | [FILL] | [FILL: "…" — P?] | [FILL]/5 | [FILL] | [FILL] |
| 2 | [FILL] | [FILL] | [FILL]/5 | [FILL] | [FILL] |
| 3 | [FILL] | [FILL] | [FILL]/5 | [FILL] | [FILL] |
| 4 | [FILL] | [FILL] | [FILL]/5 | [FILL] | [FILL] |
| 5 | [FILL] | [FILL] | [FILL]/5 | [FILL] | [FILL] |

> **Candidate issues to watch for.** These were flagged as risks before testing, from
> development and from inspecting the built screens. Confirm or refute each with evidence
> — a refuted hypothesis is a legitimate and markable finding.
>
> - **T3's "no reminder scheduled" state.** When a charge falls inside the warning window
>   the app correctly cannot schedule an alert and says so. Do users understand this, or
>   read it as a bug?
> - **Filter chip labels.** "Active" means *everything not cancelled*, while "Paid" means
>   *not a trial*. Two of these words could reasonably be read as the same thing.
> - **Currency chips scroll horizontally.** Do participants find currencies past AUD?
> - **The floating "+" button overlaps the last list row.** Does anyone try to tap through it?
> - **Mixed-currency totals.** Does anyone notice the "+2 in other currencies" caption on
>   Home, and does the difference between that figure and the Insights total confuse them?

### 5.2 Quantitative results

| Measure | Result |
| --- | --- |
| Mean SUS score | [FILL] / 100 |
| Overall task success (unaided) | [FILL]% |
| Tasks requiring assistance | [FILL] |
| "I would trust this to stop an unwanted charge" (1–5) | [FILL] mean |
| "I could set this up in under two minutes" (1–5) | [FILL] mean |

### 5.3 Patterns across participants

[FILL: 100–150 words. Look for patterns rather than listing incidents — did difficulty
correlate with tech familiarity? Did people who already track subscriptions behave
differently from those who don't? Were failures concentrated in *comprehension*
(understanding what the app was telling them) or in *interaction* (finding the control)?
That distinction matters, because the two need different fixes.]

---

## 6. Reflection & Recommendations

### 6.1 What I learned from users

[FILL: 150–200 words. Be specific and honest about what surprised you. The strongest
material here is anything that contradicted what you assumed while building the app.]

### 6.2 Were user expectations met?

[FILL: 100–150 words. Answer directly. Consider expectations users bring with them —
several will likely assume the app can detect subscriptions automatically from their bank
or email, because commercial apps do. TrialGuard deliberately does not, and manual entry
is the price of that privacy decision. Did participants accept that trade-off?]

### 6.3 How feedback validated or challenged my design assumptions

| Original assumption | Verdict | Evidence |
| --- | --- | --- |
| 48 hours is the right default warning | [FILL] | [FILL] |
| Colour-coded urgency is readable at a glance | [FILL] | [FILL] |
| Users want multi-currency totals | [FILL] | [FILL] |
| Manual entry is an acceptable price for privacy | [FILL] | [FILL] |
| Stating the exact reminder time builds trust | [FILL] | [FILL] |

### 6.4 Recommendations

Prioritised by severity and effort. [FILL: rewrite to match your actual findings — the
rows below show the expected format and level of specificity.]

| Priority | Recommendation | Rationale | Effort |
| --- | --- | --- | --- |
| 1 | [FILL] | [FILL: which finding drives this] | [FILL: S/M/L] |
| 2 | [FILL] | [FILL] | [FILL] |
| 3 | [FILL] | [FILL] | [FILL] |
| 4 | [FILL] | [FILL] | [FILL] |
| 5 | [FILL] | [FILL] | [FILL] |

**Next test cycle.** [FILL: 2–3 sentences — what you would fix first and re-test, and how
you would measure whether the fix worked.]

---

## 7. Conclusion

[FILL: 80–120 words. State plainly whether the app achieves its purpose for real users,
what the single most important improvement is, and what the testing itself taught you
about designing for people other than yourself.]

---

## 8. Appendix — Evidence Index

| Evidence | Location |
| --- | --- |
| Consent forms (×5) | `UserTesting_Evidence.md` §1 |
| Pre-session questionnaires | `UserTesting_Evidence.md` §3 |
| Observation logs (×5) | `UserTesting_Evidence.md` §5 |
| Interview notes | `UserTesting_Evidence.md` §6 |
| Completed SUS + Likert surveys | `UserTesting_Evidence.md` §7 |
| Aggregated results | `UserTesting_Evidence.md` §8 |
| App screenshots | `docs/screenshots/` |
| Session screen recordings | [FILL: link or location] |

---

### Word count guidance

Sections 1–3 as written are ≈750 words. The **[FILL]** prose in §4.2, §5.3, §6 and §7
should add ≈450–700 words, landing the report inside the required 1,000–1,500. Tables,
headings and this box do not count — delete this box before submission.
