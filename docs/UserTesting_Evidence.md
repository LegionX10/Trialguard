# User Testing Evidence Pack — TrialGuard

**Module:** Mobile Applications (UFCF7H-15-3)
**Assessment Component:** User Testing (25%)
**Student Name:** [FILL: your name]
**App Title:** TrialGuard — Free-Trial & Subscription Expiry Tracker
**Companion document:** `UserTesting_Report.md`

> **How to use this pack.** Sections 1–4 are prepared *before* the sessions: print or
> open them on a laptop and use them live. Sections 5–8 are filled in *during and after*
> each session and become the evidence the brief requires (observation logs, transcripts,
> survey results). Five blank session logs are provided (P1–P5).

---

## 1. Participant Consent & Briefing

### 1.1 Briefing script (read aloud, verbatim)

> "Thank you for helping me. I'm testing a mobile app I built called TrialGuard. It keeps
> track of free trials and subscriptions and warns you before you get charged.
>
> Two important things. First, **I'm testing the app, not you** — if something is
> confusing, that's a problem with my design, and it's exactly what I need to find out.
> Second, please **think out loud** as you go: say what you're looking at, what you expect
> to happen, and anything that surprises you.
>
> I'll give you some things to try. I won't help unless you're really stuck, because I
> need to see where people get stuck. You can stop at any time, and you don't have to give
> a reason.
>
> The app holds no real data about you — everything is sample data on my device. I'll
> record [screen only / written notes], and nothing identifying you will appear in my
> report. Any questions before we start?"

### 1.2 Consent record

| Participant | Date | Verbal consent given | Recording consented | Signature / initials |
| --- | --- | --- | --- | --- |
| P1 | [FILL] | [FILL: Y/N] | [FILL: screen / notes / none] | [FILL] |
| P2 | [FILL] | [FILL] | [FILL] | [FILL] |
| P3 | [FILL] | [FILL] | [FILL] | [FILL] |
| P4 | [FILL] | [FILL] | [FILL] | [FILL] |
| P5 | [FILL] | [FILL] | [FILL] | [FILL] |

---

## 2. Facilitator Setup Checklist

Complete **before every session** so conditions stay identical across participants — the
brief explicitly asks for consistency to allow fair comparison.

- [ ] Development build installed (**not** Expo Go — reminders cannot fire in Expo Go on Android)
- [ ] App data erased: **Settings → Erase all data**, then force-close and reopen
- [ ] Seed data loaded (Section 2.1) — identical for every participant
- [ ] Notification permission **granted** before the session starts
- [ ] Default warning time confirmed at **48 hours**; theme set to **System**; home currency **GBP**
- [ ] Device brightness up, auto-lock extended, Do Not Disturb **off**
- [ ] Wi-Fi on (needed once so Insights can fetch exchange rates)
- [ ] Screen recording armed
- [ ] Stopwatch ready for time-on-task
- [ ] Blank observation log (Section 5) open

### 2.1 Standard seed data

Every participant must see the same starting list, otherwise task times are not
comparable. Enter these before the session:

| Service | Cost | Currency | Cycle | Renews in | Status | Category |
| --- | --- | --- | --- | --- | --- | --- |
| ChatGPT Plus | 20.00 | USD | Monthly | 40 hours | Free trial | AI tools |
| Spotify Premium | 11.99 | GBP | Monthly | 6 days | Paid | Music |
| Adobe Creative Cloud | 19.97 | GBP | Monthly | 12 days | Paid | Software |
| PureGym | 26.99 | GBP | Monthly | 19 days | Paid | Fitness |
| Financial Times | 39.00 | EUR | Quarterly | 27 days | Paid | News |

The USD and EUR entries exist so that T5 (mixed-currency total) is meaningful. ChatGPT
Plus is deliberately set **inside** the 48-hour window so that T3 exercises the
"no reminder possible" edge case.

---

## 3. Pre-Session Questionnaire

Ask before the tasks; keeps demographics anonymous.

| Question | P1 | P2 | P3 | P4 | P5 |
| --- | --- | --- | --- | --- | --- |
| Age band (18–24 / 25–34 / 35–44 / 45+) | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Occupation (general) | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Phone platform (Android / iOS) | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Confidence with new apps (1–5) | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Roughly how many subscriptions do you pay for? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Have you ever been charged for a trial you forgot to cancel? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Do you currently track subscriptions anywhere? How? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |

---

## 4. Task Script

Read each scenario as a **goal**, never as instructions. Do not name buttons or screens.
Start the stopwatch when you finish speaking; stop when the participant says they are
done or clearly succeeds.

**Intervention rule:** if stuck for **90 seconds**, give one hint and mark the task
**Assisted**. If still stuck 60 seconds after the hint, mark **Failed** and move on.

| # | Say this | Task is complete when… |
| --- | --- | --- |
| T1 | "You've just started a Netflix free trial. It ends in a week and then costs £10.99 a month. Set it up here so you don't get charged by accident." | A Netflix entry exists with status *Free trial* |
| T2 | "When will this app warn you about that Netflix charge? Show me where you found that." | Participant states the reminder date/time |
| T3 | "Look at ChatGPT Plus. That one charges you in about 40 hours. Will you get a warning for it? Why do you think that is?" | Participant explains the charge is inside the warning window |
| T4 | "Out of everything in this list, which one takes money from you soonest?" | Participant names ChatGPT Plus |
| T5 | "How much is all of this costing you per month, in total?" | Participant reads the monthly total from Insights |
| T6 | "You've just cancelled your gym membership. Record that here, then tell me how much you're saving per year." | Gym marked cancelled; savings figure read |
| T7 | "You'd rather have three full days' warning before anything charges you, for everything — not just two." | Default warning time set to 3 days |
| T8 *(optional)* | *(Turn on airplane mode first.)* "You're on a train with no signal. Can you still see what you're spending?" | Participant reaches Insights and describes what they see |

### 4.1 Post-task interview prompts

Ask after all tasks. Follow up with *"what made you say that?"* rather than accepting the
first answer.

1. What do you think this app is for, in your own words?
2. Would you trust it to stop you being charged for something you didn't want? What would
   make you trust it more?
3. Was 48 hours' warning the right amount? Too much, too little?
4. When you looked at the list, how did you know which ones were urgent?
5. Was anything confusing, or did anything not do what you expected?
6. Was there anything you expected to be able to do that you couldn't?
7. You have to type every subscription in by hand — the app never sees your bank or your
   email. How do you feel about that trade-off?
8. Would you actually use this? What would have to change first?

---

## 5. Observation Logs

One per participant. Record **behaviour and verbatim quotes**, not interpretation.

### 5.1 Session — P1

| Field | Value |
| --- | --- |
| Date / time | [FILL] |
| Device | [FILL] |
| Session length | [FILL] |
| Recording ref | [FILL] |

| Task | Result (S/A/F) | Time | Errors / wrong taps | Verbatim quotes & observed behaviour |
| --- | --- | --- | --- | --- |
| T1 | [FILL] | [FILL] | [FILL] | [FILL] |
| T2 | [FILL] | [FILL] | [FILL] | [FILL] |
| T3 | [FILL] | [FILL] | [FILL] | [FILL] |
| T4 | [FILL] | [FILL] | [FILL] | [FILL] |
| T5 | [FILL] | [FILL] | [FILL] | [FILL] |
| T6 | [FILL] | [FILL] | [FILL] | [FILL] |
| T7 | [FILL] | [FILL] | [FILL] | [FILL] |
| T8 | [FILL] | [FILL] | [FILL] | [FILL] |

**Notable moments:** [FILL: hesitations, backtracking, surprise, frustration, delight]

**Facilitator hints given:** [FILL: exact wording of any hint, and at which task]

---

### 5.2 Session — P2

| Field | Value |
| --- | --- |
| Date / time | [FILL] |
| Device | [FILL] |
| Session length | [FILL] |
| Recording ref | [FILL] |

| Task | Result (S/A/F) | Time | Errors / wrong taps | Verbatim quotes & observed behaviour |
| --- | --- | --- | --- | --- |
| T1 | [FILL] | [FILL] | [FILL] | [FILL] |
| T2 | [FILL] | [FILL] | [FILL] | [FILL] |
| T3 | [FILL] | [FILL] | [FILL] | [FILL] |
| T4 | [FILL] | [FILL] | [FILL] | [FILL] |
| T5 | [FILL] | [FILL] | [FILL] | [FILL] |
| T6 | [FILL] | [FILL] | [FILL] | [FILL] |
| T7 | [FILL] | [FILL] | [FILL] | [FILL] |
| T8 | [FILL] | [FILL] | [FILL] | [FILL] |

**Notable moments:** [FILL]

**Facilitator hints given:** [FILL]

---

### 5.3 Session — P3

| Field | Value |
| --- | --- |
| Date / time | [FILL] |
| Device | [FILL] |
| Session length | [FILL] |
| Recording ref | [FILL] |

| Task | Result (S/A/F) | Time | Errors / wrong taps | Verbatim quotes & observed behaviour |
| --- | --- | --- | --- | --- |
| T1 | [FILL] | [FILL] | [FILL] | [FILL] |
| T2 | [FILL] | [FILL] | [FILL] | [FILL] |
| T3 | [FILL] | [FILL] | [FILL] | [FILL] |
| T4 | [FILL] | [FILL] | [FILL] | [FILL] |
| T5 | [FILL] | [FILL] | [FILL] | [FILL] |
| T6 | [FILL] | [FILL] | [FILL] | [FILL] |
| T7 | [FILL] | [FILL] | [FILL] | [FILL] |
| T8 | [FILL] | [FILL] | [FILL] | [FILL] |

**Notable moments:** [FILL]

**Facilitator hints given:** [FILL]

---

### 5.4 Session — P4

| Field | Value |
| --- | --- |
| Date / time | [FILL] |
| Device | [FILL] |
| Session length | [FILL] |
| Recording ref | [FILL] |

| Task | Result (S/A/F) | Time | Errors / wrong taps | Verbatim quotes & observed behaviour |
| --- | --- | --- | --- | --- |
| T1 | [FILL] | [FILL] | [FILL] | [FILL] |
| T2 | [FILL] | [FILL] | [FILL] | [FILL] |
| T3 | [FILL] | [FILL] | [FILL] | [FILL] |
| T4 | [FILL] | [FILL] | [FILL] | [FILL] |
| T5 | [FILL] | [FILL] | [FILL] | [FILL] |
| T6 | [FILL] | [FILL] | [FILL] | [FILL] |
| T7 | [FILL] | [FILL] | [FILL] | [FILL] |
| T8 | [FILL] | [FILL] | [FILL] | [FILL] |

**Notable moments:** [FILL]

**Facilitator hints given:** [FILL]

---

### 5.5 Session — P5

| Field | Value |
| --- | --- |
| Date / time | [FILL] |
| Device | [FILL] |
| Session length | [FILL] |
| Recording ref | [FILL] |

| Task | Result (S/A/F) | Time | Errors / wrong taps | Verbatim quotes & observed behaviour |
| --- | --- | --- | --- | --- |
| T1 | [FILL] | [FILL] | [FILL] | [FILL] |
| T2 | [FILL] | [FILL] | [FILL] | [FILL] |
| T3 | [FILL] | [FILL] | [FILL] | [FILL] |
| T4 | [FILL] | [FILL] | [FILL] | [FILL] |
| T5 | [FILL] | [FILL] | [FILL] | [FILL] |
| T6 | [FILL] | [FILL] | [FILL] | [FILL] |
| T7 | [FILL] | [FILL] | [FILL] | [FILL] |
| T8 | [FILL] | [FILL] | [FILL] | [FILL] |

**Notable moments:** [FILL]

**Facilitator hints given:** [FILL]

---

## 6. Interview Notes

Capture answers close to verbatim. Short direct quotes are what the report's findings
table needs as evidence.

| Prompt | P1 | P2 | P3 | P4 | P5 |
| --- | --- | --- | --- | --- | --- |
| Q1 What is this app for? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q2 Would you trust it? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q3 Is 48h right? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q4 How did you spot urgency? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q5 Anything confusing? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q6 Anything missing? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q7 Manual entry vs privacy | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Q8 Would you use it? | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |

---

## 7. Post-Session Survey

### 7.1 System Usability Scale (SUS)

Standard 10-item instrument (Brooke, 1986). Each item scored **1 = strongly disagree** to
**5 = strongly agree**.

| # | Statement | P1 | P2 | P3 | P4 | P5 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | I think that I would like to use this app frequently | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 2 | I found the app unnecessarily complex | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 3 | I thought the app was easy to use | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 4 | I think I would need help from a technical person to use this app | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 5 | I found the various functions in this app were well integrated | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 6 | I thought there was too much inconsistency in this app | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 7 | I would imagine most people would learn to use this app very quickly | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 8 | I found the app very awkward to use | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 9 | I felt very confident using the app | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| 10 | I needed to learn a lot of things before I could get going with this app | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |

**Scoring.** For odd-numbered items subtract 1 from the score. For even-numbered items
subtract the score from 5. Sum the ten adjusted values (0–40) and multiply by 2.5 to get a
score out of 100.

| | P1 | P2 | P3 | P4 | P5 | **Mean** |
| --- | --- | --- | --- | --- | --- | --- |
| SUS score | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | **[FILL]** |

### 7.2 App-specific Likert items

1 = strongly disagree, 5 = strongly agree.

| Statement | P1 | P2 | P3 | P4 | P5 | Mean |
| --- | --- | --- | --- | --- | --- | --- |
| I would trust this app to stop an unwanted charge | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| I could set up all my subscriptions in under two minutes | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| It was clear which subscriptions needed my attention | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| I understood what the spending totals were telling me | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |

**Open comment:** *"One thing you would change about this app?"*

| P1 | [FILL] |
| --- | --- |
| P2 | [FILL] |
| P3 | [FILL] |
| P4 | [FILL] |
| P5 | [FILL] |

---

## 8. Aggregated Results

Transfer these figures into `UserTesting_Report.md` §4.1 and §5.2.

### 8.1 Task success matrix

| Task | S | A | F | Success rate | Mean time |
| --- | --- | --- | --- | --- | --- |
| T1 Add trial | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T2 Find reminder time | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T3 Explain no-reminder case | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T4 Identify soonest charge | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T5 Read monthly total | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T6 Cancel + read savings | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| T7 Change warning time | [FILL] | [FILL] | [FILL] | [FILL]% | [FILL]s |
| **Overall** | | | | **[FILL]%** | |

### 8.2 Issue frequency

An issue reported or observed in 3+ of 5 sessions is treated as a pattern rather than an
individual preference.

| Issue | P1 | P2 | P3 | P4 | P5 | Count | Severity |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]/5 | [FILL] |
| [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]/5 | [FILL] |
| [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]/5 | [FILL] |
| [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]/5 | [FILL] |
| [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] | [FILL]/5 | [FILL] |

---

## 9. Screenshot Evidence Checklist

Capture during sessions where consent allows, or reproduce afterwards on the same build.
Save into `docs/screenshots/` and reference by filename in the report appendix.

- [ ] Home list showing urgency colour-coding and the "charging within 48h" tile
- [ ] Add form part-way through T1 (Netflix entered, date shortcut visible)
- [ ] Detail screen showing a **scheduled** reminder with its exact date and time
- [ ] Detail or Upcoming showing the **"no reminder possible"** state used in T3
- [ ] Upcoming grouped by horizon with per-item reminder times
- [ ] Insights with mixed-currency totals converted to GBP
- [ ] Insights in the offline/stale-rates state (T8)
- [ ] Settings with the default warning time being changed (T7)
- [ ] Dark mode
- [ ] Any screen where a participant became stuck

Already captured and available in `docs/screenshots/`: Home (light + dark), Upcoming,
Insights (light + dark), Settings, Detail, Add form.

---

## 10. Declaration

The sessions recorded in this pack were conducted by [FILL: your name] on the dates shown.
Participant identities have been withheld and replaced with the codes P1–P5. All quotes
are recorded as spoken.

**Signed:** [FILL] **Date:** [FILL]
