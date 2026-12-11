# Backend contract revisions — what this panel is current against

`MY_APP` for this repo is **`admin-panel`**. Backend checkout: **`../Backend`**
(`D:\Projects\ERP-Uyer\Backend` on this machine; `$env:GERMANY_ERP` is unset and the older
`D:\Victus\Projects\Backend\Germany ERP` path does not exist here). **Read it only from the pushed
`origin/main`** (`git fetch`, then `git show origin/main:<path>`): other agents work in that checkout, so its
working tree is not the contract. Never pull, checkout or write there.

This file is **data only**: watermarks, the per-guide table, open work, the pass log, and findings.
**The procedure lives in the `erp-backend-source` skill** (`.claude/skills/erp-backend-source/` in
this repo) — `SKILL.md` for the rules, `references/first-time.md` for a guide never absorbed,
`references/return-pass.md` for the catch-up pass. Two copies of a procedure is the same mistake as two
copies of a contract; where this file and the skill differ, the skill is right.

**Contents:** [1 Watermarks](#1-watermarks) · [2 Guides](#2-guides-this-panel-consumes) ·
[3 Open work](#3-open-work--the-backend-task-list) · [4 Pass log](#4-pass-log--newest-first) ·
[5 Guide bugs to report upstream](#5-guide-bugs-to-report-upstream) ·
[6 Findings in this repo](#6-findings-in-this-repo)

---

## 1. Watermarks

⚠ **`CHANGELOG reviewed through` and `Actioned through` are two different claims.** Collapsing them is
what makes the *next* pass narrow its own delta until a breaking entry is never re-read. Move each one
only for what it says.

| | |
|---|---|
| **Last full pass** | **2026-09-25 — full audit**, every admin-panel guide and every CHANGELOG entry naming one, read at `origin/main` **`692bd26`** ([§4](#2026-09-25--full-audit-of-every-admin-panel-guide)) |
| **Last catch-up pass** | **2026-12-08** — delta only, every CHANGELOG entry after 2026-10-06 read in full at `origin/main` **`5a010ac0`** ([§4](#2026-12-08--catch-up-pass-changelog-2026-10-06--2026-12-07-and-the-live-silent-fixes)); then the one later entry (12-08 worker document types) at **`769e6e04`** ([§4](#2026-12-08--worker-documents-the-residence-permit-and-the-back-of-the-card-d9)) |
| **CHANGELOG reviewed through** | **2026-12-08** — the 12-08 entry (worker document types, breaking, `affects: [worker-app, admin-panel]`) read in full; its live part built, the rest open in §3 D9. Through **2026-12-07**: read in full (31 entries; 26 name `admin-panel`, none lacks `affects:`). ⚠ **Read is not actioned:** only the live-silent items A2–A6 and the matrix chip were built ([§4](#2026-12-08--catch-up-pass-changelog-2026-10-06--2026-12-07-and-the-live-silent-fixes)); everything else from this delta is open in [§3 → 2026-12-08](#2026-12-08-delta--open-work-changelog-2026-10-09--2026-12-07). |
| **Actioned through** | **Per guide, in §2.** A single date would lie: ten guides are fully absorbed (as of 2026-12-08), the rest carry open packages in §3 (WP2–WP18 and D1–D8). |
| **Oldest `Absorbed to`** | **2026-07-01** (`support-ticket-followup-fix`, `worker-doc-approved-delete-guard` — both verified, nothing to build). A return pass starts reading the CHANGELOG here. |
| **Deployed?** | **2026-12-08: yes, all of it.** The live swagger has `/api/nationalities`, `…/availability/edit-access`, `…/grant/bulk`; `AdminOwnerContractDto.isPermanent`, `AdminWorkerContractDto.probation`; `OwnerCompanyDto.vatNumber`; `AdminUpdateOwnerProfileRequest.company`; `WorkerDetailDto.personalDetails` (and no `age`); `WorkerAvailabilityDto.monthlyMaxHours`; `CompanyType` with 14 members; audit actions `NationalityCreated`/`NationalityUpdated`/`WorkerProfessionGranted`. Earlier: the live swagger (`api.uyer.app`, 2026-09-25) matches the guides: `GET /api/admin/owners` takes `CityId`/`CountryId` (no `companyCityId`); `OwnerRowDto` has no `companyCity`; `OwnerCompanyDto` has no city/country names; `AccountStatusFilter` = `Active,Pending,Deleted,Lapsed,Blocked`. ⚠ Swagger's `required` is empty for the whole schema — required-ness comes from source, not swagger. |
| **Last HEAD check** | 2026-12-08, `origin/main` `769e6e04`. Before it, `5a010ac0` — 1,275 commits after `767b3e6`. |
| **`verify-v2.mjs`** | ✅ **0 FAIL / 151 PASS (2026-12-08, after D9: `WorkerDocumentDto`'s six fields, `WorkerDocGroup`)**. Before: ✅ **0 FAIL / 140 PASS (2026-12-08, swagger-only)** after pinning the 11-29 company fields, the 14-member `CompanyType`, the 11-25 availability fields, `AttendanceRowDto`'s refusal fields and the removal of `WorkerDetailDto.age`. ⚠ It was **all green before those pins too**: green does not mean current. 2026-09-25: 0 FAIL / 116 PASS, after WP0–WP2. It was 5 FAIL / 96 PASS before WP0: three were the script's own stale expectations, two were real app bugs (fixed in WP2). The logged-in half needs `ERP_ADMIN_EMAIL`/`ERP_ADMIN_PASSWORD` (WP10). |

---

## 2. Guides this panel consumes

Every guide whose `Consumers:` in `docs/handoff/README.md` → *How they relate* names `admin-panel`
(superseded stubs excluded). Two dates per row, and confusing them defeats the point of this file:

- **Revision** — the date the *guide* carries upstream. Copied from the catalog; refreshing it is safe.
- **Absorbed to** — the date *we* are current to. Moves **only** when every admin-panel obligation up to
  that date is built or checked to need nothing. **`—`** means never absorbed.

**`State`** is the 2026-09-25 audit verdict, updated by the 2026-12-08 catch-up pass: ✅ absorbed · ⚠ open work (packages in §3) · ❌ an
`Absorbed to` claim the audit found **false** — the date is kept so the history stays readable, but the
guide is not current to it. Every row was audited; `—` no longer means "never read".
`Shape` matters: an **extension** omits auth and the scope gate — read the guide it extends first.

| Guide | Shape | Revision | Absorbed to | State | Open packages / note |
|---|---|---|---|---|---|
| `task-lifecycle.md` | companion set | 2026-12-06 | 2026-09-21 | ⚠ | WP6, WP10, **D7**. §0k (10-06) absorbed on Task Detail. 10-21 added §0n/§0o/§5d/§5e/§9/§10/§11 (who may call, field notes, refusal catalogs) — not yet walked against our buttons (D7). One living document for all thirteen F-07 slices; read its delta through CHANGELOG entries, never its own diff. §2 `canJoin`, §3 browse, §4 join, §5 drop are worker-app only. |
| `task-cancel-lifecycle-guards.md` | companion set | 2026-10-26 | 2026-07-01 | ⚠ | WP6 (group-cancel refusals unhandled — they are `400`, not `409`, per 10-15). Only SUPER_ADMIN holds `task_group:cancel_any`; gated at `walk-in-order-sheet.tsx:91` (verified 12-08). |
| `notification-bell.md` | companion set | 2026-12-07 | 2026-09-26 | ⚠ | WP3 built 09-26 (§4). **D6**: kind 88 `UnsignedContractWithdrawn` reaches every admin; `entityType: "Broadcast"` has no route (falls back to non-clickable — harmless). Kinds 84/86/87/`OwnerDetailsCorrected` go to subjects, not admins. |
| `f-02b-6-default-owner-walk-in-orders.md` | companion set | 2026-10-15 | 2026-08-12 | ⚠ | ✅ D4 walk-in pin read back on Task Detail (12-08). 10-09: always send `defaultStartTime` — not re-checked. WP11 (clone) built 09-26. |
| `f-02a-1-admin-task-list-filters.md` | standalone | 2026-10-11 | 2026-08-10 | ⚠ | WP9 (no 500/5,000 cap signal). 10-11: `?status=Rejected` binds too. |
| `f-06-c-checkin-proof.md` | companion set | 2026-10-13 | 2026-09-08 | ⚠ | WP6 (property dialogs skip problem-details — minor). ✅ 10-13 `RemovedFromDay` built 12-08 (§4). Walk-in coordinates are read back on Task Detail (D4, 12-08). |
| `f-02c-property-rework.md` | companion set | 2026-12-06 | 2026-12-06 | ✅ | WP12 built 09-26. 11-18/12-06 (gallery upload rights, media confirm doors) and 10-24 (membership delete) verified N/A 12-08: the panel calls no media confirm door and no membership delete. |
| `fnd-1-configurable-lookups.md` | companion set | 2026-11-29 | **2026-11-29** | ✅ | ✅ WP15 Country/City admin CRUD built 2026-12-09 (§4) — it had been in the guide since 08-03 and was never built. ✅ D3 nationality list (11-25) built 12-08. Category CRUD verified. Guide gaps: §5. |
| `fnd-3-table-query.md` | companion set | 2026-12-03 | 2026-08-12 | ⚠ | WP13 (block), WP14 (owner last-seen + sort), WP18 (exports). 12-03: ending someone's last contract makes them `Lapsed` in both tables (display only, no client change). |
| `f-02-4-owner-table-filters.md` | companion set | 2026-09-07 | 2026-08-12 | ⚠ | WP14 (sort), WP18 (export). The city filter, column and hint were fixed 2026-09-25 (WP2, §4). lastOrdered/neverOrdered/taskCount verified. |
| `owner-location-model.md` | companion set | 2026-11-29 | **2026-11-29** | ✅ | ✅ WP2 remainder: the owner's location on Owner Detail and its correction, built 2026-12-11 (§4). ✅ 11-29 address split (street + postal code + city) shown on the Docs facts rail, 12-08 (§4). |
| `f-02b-7-admin-owner-edit.md` | companion set | 2026-11-29 | **2026-12-08** | ✅ | ✅ D2 the admin's company correction (`PUT /api/owners/{id}` → `company`) and its refusals built 12-08 (§4). Name lock, reason, codes, SUPER_ADMIN gates verified 09-08. |
| `onboarding-and-active-gate.md` | companion set | 2026-12-08 | 2026-08-11 | ⚠ | WP6 (doc reject ≥ 3 chars), WP9 (KYC picker cap), **D1** (permanent contracts, reminders), **D9** (worker document types). ✅ 11-29 legal form / licence no longer watched, 12-08. ✅ 12-08 §5.3 group, names and back side read (D9). |
| `f-04a-worker-location.md` | companion set | 2026-11-25 | **2026-12-08** (§6.2, §7) | ⚠ | ✅ §6.2/§7 the edit form, location on detail and the three personal fields built 12-08 (D3). Filters and row names verified. |
| `f-04b-worker-availability.md` | companion set | 2026-11-25 | **2026-12-08** (§3–§7) | ✅ | ✅ 11-25 read side built on the Matrix 12-08; ✅ WP13 + D5 — the admin's seven writes, the lock and the monthly maximum on Worker Detail's Availability card 12-08 (§4). |
| `f-04c-username-at-setup.md` | companion set | 2026-08-19 | — | ⚠ | WP13 (username on detail). |
| `worker-personal-details.md` | companion set | 2026-11-25 | **2026-12-08** (§3, §4) | ✅ | **New 11-25.** ✅ §3 the nationality list built 12-08; ✅ §4 `personalDetails` and the admin correction built 12-08. `age` removed from our type 12-08. |
| `analytics-and-hours.md` | companion set | 2026-10-26 | 2026-12-09 (§7) | ✅ | **New 10-26.** **D8**: `/api/analytics/admin/hours` unused; admin home's `totals.owners` includes the walk-in owner — check the home tile's wording. |
| `register-merge.md` | companion set | 2026-11-25 | **2026-11-25** | ✅ | `employeeType`/`address` removed, rows keyed on id. 10-09/11-25 sentences are worker-app or carried by `f-04b`/`worker-personal-details` rows. Export half N/A (no export). |
| `deleted-account-email-release.md` | companion set | 2026-09-08 | 2026-09-21 | ✅ | ⚠ **Revision older than absorption on purpose:** the restore doors shipped 2026-09-10 as `Kind: fix` without a Revision bump — watching Revisions alone would never have surfaced them. Both built and gated. |
| `worker-doc-approved-delete-guard.md` | standalone | 2026-12-08 | 2026-07-01 | ✅ | Verified (was "assumed"): the bell row is non-navigable. 10-26: its audit row is `WorkerDocApprovedRemoved`, readable in the audit log. 12-08: the body names the type, `metadata.docTypeId` added — server text, read not checked against the bell. |
| `f-05-0-agency-user-type.md` | companion set | 2026-11-13 | **2026-09-08** | ✅ | Base of the three extensions below. 10-26: eight agency permission codes; delete still on `agency:create`. 11-13: every agency set-password link waiting at that deploy died — an admin re-sends it (operational, no code). |
| `f-05-a-application-review.md` | extension of `f-05-0` | 2026-09-10 | — | ⚠ | WP16 (expired PDF preview), WP6 (upload refusal codes), WP10 (both reason fields). |
| `f-05-b-agency-portal.md` | extension of `f-05-0` | 2026-12-03 | **2026-09-20** | ✅ | Both admin levers (confirm before PUT ends access; reject warns of portal loss). Later moves are agency-side (hours wording, `Unavailable` after a last contract ends). |
| `f-05-c-worker-agency-link.md` | extension of `f-05-0` | 2026-11-25 | **2026-11-25** | ✅ | Dispute queue, overrule, mutual exclusion, reject-then-attach, detail block. 11-25 only renamed what an agency never sees (`age` → personal details). |
| `profession-fnd1-retrofit.md` | companion set | 2026-11-20 | **2026-11-20** | ✅ | `nameEn`/`nameDe`, deactivate-only, `includeInactive`, GENERAL guard. 11-19 `color` required on create and 11-20 bulk grant built in `c7647d9`. |
| `f-06-a-skills-request.md` | companion set | 2026-12-08 | 2026-11-20 | ⚠ | WP17 (certificate preview), WP9 (history cap), WP10 (`history.rating` null). 11-19 single grant + `origin`, 11-20 bulk grant built in `c7647d9`. |
| `contract-lifecycle.md` | companion set | 2026-12-08 | 2026-08-11 | ⚠ | **WP7** (terms read-back, clearing, write gates) + **D1**: ✅ 12-03 permanent, probation, notice, `contract_template_outdated` built 2026-12-08 (template token unverified live); open: 12-07 reminders and auto-withdraw, no contract to a deleted owner. |
| `f-03-1-structured-document-data.md` | companion set | 2026-12-08 | **2026-09-04** | ⚠ | ✅ 11-29 owner company read side (legal form by `typeDisplayName`, VAT, three-part address, licence no longer watched) built 12-08 (§4). ✅ D2 company correction built 12-08. Open: **D3** (worker personal details, §6.2). |
| `f-01-a-broadcast-core.md` | companion set | 2026-10-11 | — | ⚠ | **WP8** (send-now polling, unknown-status crash, selection errors). 10-11: a malformed banner `storageKey` answers `500` **after** saving — send exactly the presign's key; `namedCount` already typed. |
| `fnd-2-admin-initiated-ticket.md` | standalone | 2026-11-21 | **2026-11-21** | ✅ | WP5 (idempotency key) built 09-26 (§4). 11-21: no ticket push to a deactivated admin or one without `conversation:read_any` — no client change. |
| `support-ticket-followup-fix.md` | standalone | 2026-10-15 | 2026-07-01 | ✅ | Verified: no client change required. 10-15: both doors answer `201`, not `200` — axios treats both as success; not re-checked further. |

Deliberately absent — their `Consumers:` do not include `admin-panel`: the four `worker-chat*` guides,
`admin-assigned-group-visibility.md` and `f-06-b-skill-based-task-visibility.md`. `f-04d-completeness-gate.md`,
`who-builds-what.md` and `worker-chat.md` are superseded stubs. Surfaces with **no guide** (admin users,
roles, permissions, audit log, `me/permissions`) are checked against `index/` — WP4, WP5.

---

## 3. Open work — the backend task list

**Everything the 2026-09-25 audit found open lives here, and only here**, grouped into packages by the
files they touch. When a package is built, move it to §4 as a pass and move its guides' `Absorbed to`.

### How the order was chosen (backend-derived)

1. **WP0 first** — it is the regression gate every later package is verified by. ✅ Green since 2026-09-25.
2. **Live now, silent** — wrong today and nothing tells the admin (WP1–WP5).
3. **Live now, loud or data-losing** — a visible error or a write that loses data (WP6, WP7).
4. **Latent** — breaks only on a future backend change or a rare race (WP8).
5. **Silent truncation** (WP9) and **built but unproven live** (WP10, needs a session).
6. **Shipped contract not yet built** (WP11–WP17), then **new features** (WP18).

Status words: BROKEN · PARTIAL · MISSING · NEEDS-LIVE. Evidence is `file:line` at audit time.

**WP0, WP1 and WP2 (except the edit form below) were built 2026-09-25 — see [§4](#2026-09-25--contract-gate-and-two-live-breaks-wp0wp2).**

### 2026-12-08 delta — open work (CHANGELOG 2026-10-09 → 2026-12-07)

Read in the 2026-12-08 catch-up pass and **not built**. The live-silent items of that delta (A2–A6, the matrix
chip) were built the same day ([§4](#2026-12-08--catch-up-pass-changelog-2026-10-06--2026-12-07-and-the-live-silent-fixes)).
Ordered by the scheme above. Every shape below is deployed (checked in the live swagger 2026-12-08).

- **D1 — Contracts** · `contract-lifecycle`, `onboarding-and-active-gate` · 12-03 (breaking), 12-07 (breaking). Goes
  with WP7 (same files).
  - ✅ **12-03 built 2026-12-08** (item #1): the term choice (`ChoiceGroup`, nothing preselected; exactly one of
    a date or `isPermanent: true` on every body, draft edit included), the worker's probation and notice (always
    sent as shown: an empty probation goes as `{ length: 0 }`, an emptied notice on a draft edit as
    `clearNotice: true`), the read-back (`TermFacts`: "No end date", probation with the server's `lastDay`, both
    notice periods and the note), the terminate dialog for a permanent contract, and the four codes
    (`contract_template_outdated` links the template of the side being sent). Logic in `lib/contracts/term.ts`
    with tests. `eligibleTo` is `string | null` everywhere; `SubjectCover.to: null` is muted "Permanent", never
    the red "ends today" that `Date.parse(null)` → 0 days would have produced. verify-v2 pins the shapes.
  - **NEEDS-LIVE, may block:** a worker's **first** contract gets a one-month probation by default (the form now
    shows it), and send answers `409 contract_template_outdated` when the stored template lacks
    `{{contract.probation}}`. Now mapped, with a link to the worker template setting. Still unchecked: whether the
    live template carries the token. One real send settles it; no data to send to yet (2026-12-08).
    A renewal starts the form clean (term and dates cleared), because a successor of a permanent contract must
    start later than it and not in the past (§8.2); `renewNotePermanent` and the `contract_period_overlaps` copy
    say so.
  - Not built from 12-03 (true before it too): an ended contract that is `Terminated` raises no attention chip on
    the owner screen (`lib/owners/attention.ts` flags only `Expired`/`Lapsed`) nor on the property screen (dates
    only, so a permanent one with `eligibleTo: null` is silent); only the worker screen flags `Terminated`.
  - Reminders/auto-withdraw (12-07): settings `contract.signature.remind_days` / `withdraw_days` appear on the
    generic settings page by themselves; ✅ `400 invalid_setting_value` is mapped per key since 2026-12-08
    ([§4](#2026-12-08--a-refused-setting-says-what-it-takes-bell-88-opens-its-subject-d1-d6)). Write/renew/send to a
    deleted owner is now `404 owner_profile_not_found` (already mapped, `lib/onboarding/errors.ts:68`).
- **D2 — Owner company correction** · `f-02b-7`, `f-03-1` · 11-29 (breaking). ✅ Built 2026-12-08
  ([§4](#2026-12-08--owner-detail-the-admins-company-correction-d2)): the company section in Owner Detail's edit
  dialog, every refusal mapped, the facts rail's owner note rewritten. Not read, on purpose: the KYC queue's
  `companyLegalFormDisplayName` and the approval prefill's `companyTypeDisplayName` / `companyVatNumber` /
  `companyPostalCode` / `companyCity` / `companyAddressLine` — no screen shows the queue's legal form or the
  prefill's company, so typing them would add fields nothing reads.
- **D3 — Worker personal details and nationalities** · `worker-personal-details`, `f-04a` §6.2/§7, `fnd-1` ·
  11-25 (breaking). ✅ `WorkerDetailDto.personalDetails` on Worker Detail and the admin correction of
  `dateOfBirth` / `nationalityId` / `socialSecurityNumber` on `PUT /api/admin/workers/{id}`, with the location
  (2026-12-08, [§4](#2026-12-08--worker-detail-personal-details-and-the-admins-correction-d3)); ✅ the nationality list `GET/POST/PUT /api/nationalities` and the audit labels `NationalityCreated`,
  `NationalityUpdated`, `WorkerProfessionGranted` (2026-12-08, [§4](#2026-12-08--settings-the-nationality-list-d3-part)).
- **D4 — Walk-in pin read back** · `f-02b-6`, `f-06-c` §4.2 · 10-06 (additive). ✅ Task Detail shows the site from
  the days' `siteLat`/`siteLng` + `propertyAddress` (2026-12-08, [§4](#2026-12-08--task-detail-the-site-a-check-in-is-tested-against-d4)).
- **D5 — Availability writes, edit lock, monthly maximum** · `f-04b` §7 · 11-25 (breaking). ✅ Built 2026-12-08 with
  WP13 on Worker Detail's Availability card: all seven admin writes with `dayHours`/`hours`, the edit lock and the
  monthly maximum, every `availability_*` code mapped; `weeklyHours`, `monthlyMaxHours`, `workerMayEdit` shown. The
  system setting `availability.worker_edit.enabled` was already editable on Settings. Seen live 12-08: the monthly
  maximum set and cleared ([§4](#2026-12-08--worker-detail-availability-and-the-admins-writes-d5-wp13)).
  - ✅ 2026-12-09: Settings → Availability (`/dashboard/settings/availability`, gate `worker:list`): the
    system-wide switch (confirmed, `system:settings:write`), a roster from `GET /api/admin/workers` (search,
    `?availableOn`, A–Z, 50 a page) and the picked worker's same Availability card. No route reads many workers
    at once, so a roster row shows no days. Seen in the browser at 390, 1250 and 1600px; no write made.
- **D6 — Bell** · `notification-bell` · 10-10, 12-07. ✅ Kind 88 `UnsignedContractWithdrawn` (admins, bell only) is
  routed by `metadata.subjectType`/`subjectId` to the subject's docs workspace and marked `warning` (2026-12-08); every
  other contract kind stays non-clickable. Open: `entityType: "Broadcast"` has no route.
  `type` stays an open set.
- **D7 — Task guide walk** · `task-lifecycle` §5a–§5e, §9–§11 · 10-13, 10-21, 10-22. Walk our task buttons against
  §9 (who may call what); make `TaskItemDto.complaint` and `TaskWorkerDto.agency` optional where typed as always
  present; ~~an unknown day's photo list is now `404 task_not_found`~~ ✅ handled 2026-12-08 on Task Detail's
  team photos ([§4](#2026-12-08--task-detail-the-teams-photos-close-out-d7-day-media)); the outcome door refuses a missing `outcome`; `GET /api/worker-leave-requests/{id}` works for
  admins since 10-13 — ✅ 2026-12-09: the leave screen reads it for a `?request=` its tab does not hold, and moves
  to that request's tab (`lib/leave/selection.ts`); only a dead id is dropped. The bells still point at the ticket
  (`entityType: "SupportTicket"`, no leave id in them), so nothing in the bell links here.
- **D8 — Hours and the admin home** · `analytics-and-hours` · 10-26 (new guide). `/api/analytics/admin/hours` is
  unused (available); admin home `totals.owners` includes the walk-in owner — check the tile's wording. A worker
  marked absent still counts hours (backend gap `G_HoursCountAbsentWorkers`, ruled to change): build nothing on it.
  - ✅ 2026-12-09: the Owners tile subtracts the walk-in owner (`lib/analytics/home.ts`, floor 0, as §7 says); the
    tiles' icons take tokens, numbers mono; the cards say what they count — "Days under way" (`CheckedIn` now),
    "Days by state" (all six, days not bookings), the trend's second line "Handed in".
  - Open, not owed: an hours chart from `/admin/hours` — needs its own spec first.
- **D9 — Worker document types** · `onboarding-and-active-gate` §5.3/§7, `f-03-1`, `worker-doc-approved-delete-guard`,
  `contract-lifecycle`, `f-06-a` · 12-08 (breaking), at `769e6e04`. Every shape live in the swagger 2026-12-08.
  - ✅ **Built 2026-12-08** ([§4](#2026-12-08--worker-documents-the-residence-permit-and-the-back-of-the-card-d9)):
    group by `docTypeGroup` (a residence permit's `type` is `Other`), the server's type names, the back side
    (`backFileUrl`) in the review viewer and on the worker page's card, verify-v2 pins.
  - ✅ 2026-12-09: the review rail's required set also wants one document of each active type an admin marked
    `isRequired` (`GET /api/worker-doc-types`, matched on `docTypeId`) and names the missing ones
    (`lib/onboarding/doc-set.ts`, `files-rail.tsx`).
  - ✅ 2026-12-09 (`ae21e55`, browser check pending): the type list's settings page — `GET/POST/PUT /api/worker-doc-types` (`WorkerDocTypeDto`: `code`,
    `nameDe`, `nameEn`, `group`, `sides`, `isRequired`, `isLocked`, `canBeRequired`, `isActive`; SUPER_ADMIN writes;
    `document_type_locked`, `document_type_cannot_be_required`, `invalid_sides`, `invalid_name`,
    `document_type_not_found`, each with `detail`). ⚠ Making "Other document" two-sided or switching it off refuses
    every old app's `Other` upload — the page must say so. Same shape as the nationalities page (D3).
  - ✅ 2026-12-09: audit labels `WorkerDocTypeCreated`, `WorkerDocTypeUpdated` (new `SuperAdminAuditAction` values).
  - Certificates no longer appear in the worker page's `documents[]`; nothing here read them there.
- **Process.** 10-16/10-19: Swagger is now the source for fields (with `x-permission` per route, `ErrorResponse`
  on refusals), the guide for behaviour, and `index/` is no longer a client route; `client-agent-rules.md` is the
  backend's rules file for client agents. The `erp-backend-source` skill and `AGENTS.md` still describe the older
  split. Every CHANGELOG entry now lists `Types:`/`Routes:` — use them to extend `verify-v2.mjs`.
- **Follow-ups from the 12-08 fixes.** Workers matrix: a removed worker's chip still counts as booked in the
  column's `booked` and in `freeDays` (pre-existing; `lib/workers/matrix.ts`). The worker licence (`WorkerIdentityDto
  .licenseExpiry`, `facts-rail.tsx` worker branch, `workers/hero-card.tsx`, worker-documents queue) still shows
  expiry warnings: 11-29 says no rule reads it, yet `f-03-1` §6.2 still suggests colouring it in the queue — a
  product call. Custom admin roles without `conversation:read_any` / `conversation:message:send_any` lose the chat
  hub since 11-20 (seeded roles hold both).

### WP0 remainder — contract-gate coverage (ongoing)

`scripts/verify-v2.mjs` is green, but it still does not gate: admin users/roles/permissions/audit-log/
me-permissions, broadcasts, agencies + applications + links, skill requests, professions, support tickets,
clone, and `kind`/`cityId` on the task DTOs. Add each one's routes and fields as its package lands.

### WP1/WP2 follow-ups — from the 2026-09-25 final review (minor, deferred)

- `lib/workers/matrix.ts:159` `DEAD_TASK = {"cancelled","completed"}` — `completed` is not a task state,
  so a **Done** day is never treated as dead in the workers matrix. Pre-existing; the last wrong-word
  comparison found. Use `canonicalTaskStatus`.
- `hooks/use-worker-shifts.ts:181-185`: a past day in an **unknown** state with no check-in reads
  *missed* (a no-show on a word the panel does not know). Return `"scheduled"` for `null`.
- `lib/types/task.types.ts:5-10` `TaskItemStatusName` still lists `Active`/`Review` (unused) — update or delete.
- A bookmarked Owners URL with `?companyCityId=` keeps the dead key in the address; map it to `cityId` on
  load and drop it.
- Owners Location cell: a country with no city renders "—" over the country; render the country alone.
- `scripts/verify-v2.mjs` "gone" list for `OwnerCompanyDto` omits `cityNameDe`/`countryNameDe`.
- ✅ `facts-rail.tsx`: "Registered address" (12-08, with the three-part address).

### WP2 remainder — Owner location edit · `owner-location-model` §3 · ✅ done 2026-12-11 ([§4](#2026-12-11--owner-detail-the-owners-location-shown-and-corrected-wp2))

Design `docs/superpowers/specs/2026-12-11-owner-location-edit-design.md`.

### §0k elsewhere — available, not owed (read 2026-10-06)

`day-close-cancel-facts` is absorbed on Task Detail, the complaint page and the walk-in sheet, and it exposed the
register Owner-filter bug, now fixed (§4). Still available, not owed: close/cancel times in register rows.

### WP3 — Notification bell · ✅ done 2026-09-26 ([§4](#2026-09-26--wp3-the-bell-upserts-by-id-dedupes-pages-and-can-delete))

- ✅ Upsert by `id`, count only a real unread change; pages deduped by `id`; `DELETE /api/notifications/{id}` wired.
- ⚠ `lib/notifications/route.ts` branches on `type`, not only `entityType`; 82/83 routing is NEEDS-LIVE (WP10).

### WP4 — Audit log · ✅ done 2026-09-26 ([§4](#2026-09-26--wp4-the-audit-log-filters-on-the-server))

- ✅ `?action=` (C# member name) and a date range sent to the server; capped answers say so; dead `PROPERTY_DOCS_*`
  options removed.

### WP5 — Write safety: idempotency and retry · ✅ done 2026-09-26 ([§4](#2026-09-26--wp5-one-idempotency-key-per-user-intent))

- ✅ One key per intent on every `[Idempotent]` door the panel calls, except group cancel (204, see §4).
- Nothing re-reads after a `500` before a retry — a held key replays a cached 2xx, but a write that committed and then
  answered 500 is not cached and would run again (backend limit, filed).

### WP6 — Errors that are swallowed or generic · live, silent/loud

- **Silent:** per-worker rating `409 task_worker_not_completed` — `app/[locale]/dashboard/tasks/[id]/page.tsx:557-560`
  has `onSuccess` only. Group-cancel 409s — `page.tsx:522-529` (race only).
- **Generic:** `worker_already_assigned_to_task` (09-16 one-day join) missing from `lib/tasks/assign-errors.ts:8-41`;
  upload refusals `raw_body_expected` / `invalid_or_expired_signature` / `unsafe_storage_key` (09-10);
  property dialogs never call `getValidationMessage`, and `city_required` / `country_inactive` are unmapped
  (`lib/onboarding/errors.ts:82-83,156`); 15 callers read only `getApiErrorCode` (settings/professions,
  property-categories, admins, presets, `property-actions.tsx:34`, `leave-decision-pane.tsx:105`,
  `ticket-detail-pane.tsx:155`, …).
- Worker doc reject allows 1–2 characters; the server needs ≥ 3 (`reject-dialog.tsx:61,86`).

### WP7 — Contract edit · live, data loss · `contract-lifecycle` 09-03

- The edit form **starts blank** (`components/docs-workspace/contract-panel.tsx:50-57` `EMPTY`; summary has
  no terms `:34-45`) instead of the stored `generalTerms`/`extraClauses` — render them as form fields.
- Three-state PUT: `""` (clear) is never sent (`owner-documents/[ownerProfileId]/page.tsx:244-245`), so an
  admin cannot clear a term.
- Save / send / recall / renew are **not permission-gated** (only the read is, `use-contracts.ts:79`).
- NEEDS-LIVE: draft edit without a new file sends `fileUrl:""`/`fileName:""` (`page.tsx:238,242`);
  `file_not_found` unmapped.

### WP8 — Broadcasts · latent crash + silent · `f-01-a`

- **Latent crash:** `components/broadcasts/broadcast-detail-rail.tsx:84` switch has five cases and no
  default → `rows` undefined → `rows.map` (`:185`) throws on any new status.
  `broadcast-detail-header.tsx:90`, `broadcast-detail-panels.tsx:149` have no default either.
- **Silent:** send-now sits at `Scheduled` — `hooks/use-broadcasts.ts:40-41` polls only while `Sending`.
- Selection errors (`selection_required`/`too_large`/`recipient_unknown`/`not_allowed`) fall to generic and
  `detail` is never shown (`compose-form.tsx:305-318`); preview maps only `too_large`.

### WP9 — Silent truncation

- Skill-request history: 100 rows per status (`hooks/use-skill-requests.ts:399`; `BACKEND-ASKS.md` #35).
- KYC owner picker capped at 100 with no signal (`lib/services/owner.service.ts:28-36`).
- Deleted-accounts bucket: one page of 100, no signal; null `deletedBy` renders "—" not "unknown"
  (`deleted-accounts-table.tsx:162-165`).
- Admin task list: nothing warns at exactly 500 / 5,000 rows (`f-02a-1` §8).
- Audit log 200 — WP4.

### WP10 — Prove it live (needs an admin session)

Built to the guide, never exercised against production:
- Both create routes (`/admin/single`, `/admin/groups`) with one real order each; the complaint decide door.
- Bell kinds 82/83 carry `entityType: "Task"`; `GET /api/admin/me/permissions` returns the code strings the
  gates compare (app-wide).
- `f-06-a` `history.rating` can be `null` → `worker-panel.tsx:66` `.toFixed` would throw.
- `f-05-a` `review-history.tsx` renders both `infoRequestNote` and `decisionReason`.
- `/api/admin/conversations` excludes worker Contact/Group chat (guidance §5).
- Weekly work card on a sub-account owner: `200 []` shown as "none" (`weekly-work-card.tsx:120`).

### WP11 — F-07 remainder · `task-lifecycle`, `f-02b-6` · ✅ done 2026-09-26

- ✅ BUILT 2026-09-26: **clone** `POST /api/tasks/admin/groups/{id}/clone` — booking page + walk-in sheet ([§4](#2026-09-26--f-07-10-copy-as-new-order)).
- ✅ BUILT 2026-09-26: `kind` label — booking header + walk-in sheet ([§4](#2026-09-26--wp11-an-order-shows-what-it-carries)).
- ✅ BUILT 2026-09-26: `ownerProvidesTools` (null → "Not specified") and `addOnNote` read back ([§4](#2026-09-26--wp11-an-order-shows-what-it-carries)). Walk-in city name **not** shown: no lookup resolves one city by id and the order carries no `countryId`.
- ✅ BUILT 2026-09-26: `closed` counts on the booking page ([§4](#2026-09-26--wp11-an-order-shows-what-it-carries)).
- ✅ BUILT 2026-09-26: team rating `PUT /api/tasks/{taskId}/rating` — "Rate the team" on a Done day ([§4](#2026-09-26--f-07-4-rate-the-whole-team)).
- ✅ BUILT 2026-09-26: the critical staffing list, `?staffing=Warning|Critical` — home-page card ([§4](#2026-09-26--f-07-8-the-short-handed-card-and-the-staffing-rungs-in-the-bell)).

### WP12 — Property location · `f-02c` §4.1a, 09-23 ·9b

✅ BUILT 2026-09-26 ([§4](#2026-09-26--f-07-9b-property-country-and-city)): optional `countryId`/`cityId` on property
create/edit, `PropertyDto.country`/`city` on the detail page, the six location codes mapped.

### WP13 — Worker Detail completion · `f-04a`, `f-04b`, `f-04c`, `fnd-3`

- ✅ admin worker edit `PUT /api/admin/workers/{id}` and location on detail — built with D3 on 2026-12-08
  ([§4](#2026-12-08--worker-detail-personal-details-and-the-admins-correction-d3)), on the Personal details card.
- ✅ availability writes — base, day, day reset (`DELETE` with `{reason}` body), exception PUT/DELETE, edit lock,
  monthly maximum; `source` badge and reset on Worker Detail; error mapping — built with D5 on 2026-12-08
  (`components/workers/availability/`, `lib/workers/availability-edit.ts`).
- MISSING: `username` read-only on detail (`f-04c` §6).
- MISSING: block/unblock (`worker:block` 80046, SUPER_ADMIN, reason both ways; `blockedAt`/`blockedReason`).
- PARTIAL: Worker Detail → Tickets filters by requester client-side (`use-subject-tickets.ts:45-54`) —
  send `?requesterUserId=` (08-27); the comment at `:26-30` calling it an open ask is stale.
- ✅ (2026-12-08, `workers.filters.availableOnHint` reworded in both locales) Copy: `messages/en.json:940` "it does not gate" misleads since 09-16 — the filter still recommends, but
  availability now gates worker joins. (The `availability.types.ts` header comment was corrected 12-08.)

### WP14 — Owners table completion · `fnd-3`, `f-02-4`

MISSING: owner `lastSeenFrom`/`lastSeenTo`/`neverLoggedIn` + `lastSeenAt`/`lastLoginAt` columns
(`owner.types.ts:85` still says "no login-recency data"); owner server sort, seven keys — reuse
`lib/ui/server-sort.ts` (default branch already there).

### WP15 — Country/City management · `fnd-1` §6.3-6.5 · ✅ done 2026-12-09 ([§4](#2026-12-09--settings-countries-and-cities-wp15))

Settings → Countries and a page per country with its cities. Follow-ups closed 2026-12-11 (§6.4). The six guide
gaps are filed in `BACKEND-ASKS.md` (Open — 2026-12-11).

### WP16 — Document previews · `f-05-a` §6.2

PARTIAL: an expired `previewUrl` (~5 min) in a PDF iframe shows the browser's error with no reload
(`components/docs-workspace/detail/file-viewer.tsx:238-249`; images already detect it at `:230`). Shared
by every document viewer.

### WP17 — Smaller shipped surfaces

- `f-06-a` §8: certificate preview on the skill claim (`claim-panel.tsx:20` deliberately unrendered).
- 08-27 F-06 tail: edit-required-skills control on a booking (disable once a day leaves `Pending`,
  `task_group_eligibility_frozen`) — no group PUT exists in this app.
- Render fallbacks: `signatureMethod` is a closed type with no i18n fallback (`contract.types.ts:49`,
  `contract-panel.tsx:329`); a property whose owner was deleted shows blank initials (`properties/page.tsx:351`).

### WP18 — New features (need a spec each)

- **Exports** for the Owners and Workers tables — nothing calls an export route; the workers button is
  disabled and not permission-gated (`workers/page.tsx:574`). Read **by header name, never position**: the
  owner export went 9 → 10 → 13 → 15 → 16 → 18, the worker one 16 → 18 → 17 → 18-but-different → 20.
- Contract registry with `partyLegalName` (render nothing when null) — `lib/contracts/registry-row.ts:53,73`.
- The five new `KycProfileSummaryDto` fields (09-08) — a product decision.

---

## 4. Pass log — newest first

The record of what each pass **built** or **established**. What a pass read and did not build is in §3.

### 2026-12-11 — Owner Detail: the owner's location, shown and corrected (WP2)

`owner-location-model.md` §3, §6 and `f-02b-7-admin-owner-edit.md` §7, at `origin/main` `94167e4c`. Design
`docs/superpowers/specs/2026-12-11-owner-location-edit-design.md` (approach A, the user's pick). Branch
`feat/owner-location`.

| What changed | Where |
|---|---|
| `OwnerSummaryDto.countryId/cityId`, `AdminOwnerProfileDto.countryId/cityId`; pinned with the edit request's pair | `lib/types/owner.types.ts`, `verify-v2.mjs` |
| `buildOwnerLocationEdit`: both ids on any change; a country without a city, and blanking a stored pair, refused. `ownerLocationErrorKey`: the five location refusals. `ownerLocationLine`: "City, Country", what resolves. `ownerDetailActions.locationOnly`: Edit opens on the location alone when the KYC read is absent or refused, never when the walk-in account cannot be ruled out. `buildOwnerUpdateBody` carries the pair | `lib/owners/location-edit.ts`, `detail-actions.ts` (+ tests) |
| The header's info line: "Munich, Germany · registry · Joined on …", resolved from the inclusive lists | `components/owners/hero-card.tsx` |
| Edit dialog: a Location section (`CountryCityField`, stored pair kept, no clear), editable when the names are locked and the whole form in location-only mode; the reason and Save always offered; refusals beside the field; a save updates the summary's ids and refreshes the Owners table | `owner-edit-dialog.tsx`, `owner-actions.tsx`, `hooks/use-owners.ts`, messages |

**Not seen:** the browser check was paused by the user and no live save was approved, so this rests on `tsc`, the
suite, lint, `build` and `verify:api`.

**Review (fresh reviewer):** fixed — Edit hidden for a possible walk-in account when the KYC read is refused; the
self-edit lock note no longer says admin edits are refused. **Deferred minors:** the dialog compares against live
props seeded once (a refetch mid-edit could send a stale name, or revert another admin's location change); a
deactivated stored pair may show a raw id in the picker for an admin without `country:update`/`city:update`;
`use-owners.ts` and `hero-card.tsx` comments now out of date; no test for a stored country with no city.

### 2026-12-11 — WP15 follow-ups: Settings link, location filters, review minors

Backend `origin/main` `94167e4c`; nothing under `docs/handoff/` changed since `769e6e04`. Plan
`docs/superpowers/plans/2026-12-11-countries-follow-ups.md`. Branch `feat/countries-follow-ups`.

| What changed | Where |
|---|---|
| A refusal (`code_exists`, `name_exists`, `country_not_found`, a bodiless 404) refetches the lists it names; one name never shows twice; `–` in the actions cell without the grant | `lib/countries/countries.ts` (`refetchAfterRefusal`, `nameLines`, tested), `hooks/use-lookups.ts`, `components/countries/lookup-parts.tsx` |
| One list of settings pages: the sub-nav draws it, the sidebar's Settings entry opens on the union of its grants, General sends an admin who cannot read it to the first page they can open. A `worker:list` holder (MODERATOR) now sees Settings and lands on Availability | `lib/settings/settings-pages.ts` (+ test), `lib/nav-items.ts`, `settings-nav.tsx`, `settings/page.tsx` |
| Owners, Workers, Agency requests: country and city filters list deactivated rows after the active ones, marked "(inactive)"; options in the reading locale's order | `locationFilterOptions` (tested), the three pages, messages |
| Audit labels `PROPERTY_CATEGORY_CREATED/UPDATED`, `PROFESSION_CREATED/UPDATED` | `lib/audit/filters.ts` (+ test), messages |
| The six `fnd-1` guide gaps as one open ask | `BACKEND-ASKS.md` |

**Not seen in a browser:** the session had no connected Chrome, so neither the phone-width row-cards nor a filter
showing a deactivated row were checked. The deactivate/reactivate needed for the second was not approved.

### 2026-12-09 — Settings: countries and cities (WP15)

`fnd-1-configurable-lookups.md` §5–§8 (Revision 2026-11-29), read at `origin/main` `769e6e04`, with the
`PUT /api/countries/{id}` body from the live swagger and `contract-fields.txt` (the guide only names it).
Design `docs/superpowers/specs/2026-12-09-countries-cities-design.md`, order
`docs/superpowers/plans/2026-12-09-countries-cities.md`. Branch `feat/countries-cities`.

| What changed | Where |
|---|---|
| `Create/UpdateCountryRequest`, `Create/UpdateCityRequest`; the four writes; `includeInactive` on both reads; `CountryDto`/`CityDto` comments say the reads are public | `lib/types/lookup.types.ts`, `lib/services/lookup.service.ts` |
| Query keys `["countries", inc]` and `["cities", countryId, inc]`: the screens' inclusive lists never reach a picker; country writes invalidate the prefix, city writes that country's lists, so every picker (owner/worker/agency-request filters, property and walk-in location, agency forms) refreshes | `hooks/use-lookups.ts` |
| Codes upper-cased, letters only as typed (2 / 3 — letters-only is our call, the server checks length); names required and ≤ 100 on create **and** edit (a blank edit would be stored); edits send changed fields only; reading-locale order; `code_exists` / `name_exists` / `country_not_found` and the **bodiless 404** of a `PUT` on an unknown id | `lib/countries/countries.ts` (+ 21 tests) |
| `/dashboard/settings/countries` on the nationality screen's `DataTable` shell (row opens the country); `/dashboard/settings/countries/[id]` — header found in the countries list (there is no `GET /api/countries/{id}`), a not-found state, the cities table. Deactivate copy: records keep it, **its cities stay active**, **sign-up does not check the flag** (`fnd-1` §7.2, §9.3) | pages, `components/countries/*`, messages (en, de) |
| Both pages and the settings nav entry open to any of `country:create`/`country:update`/`city:create`/`city:update`; `DETAIL_ROUTE_GATES` and `SettingsNavItem` accept `anyOf` | `lib/nav-items.ts`, `settings-nav.tsx`, `lib/route-access.test.ts` |
| Audit labels `COUNTRY_CREATED`, `COUNTRY_UPDATED`, `CITY_CREATED`, `CITY_UPDATED` (members in the live swagger's `SuperAdminAuditAction`) | `lib/audit/filters.ts` (+ test), messages |
| `verify-v2.mjs`: the six DTOs and five routes — ALL PASS | `scripts/verify-v2.mjs` |

`tsc` clean, the full suite (2023) green, lint (the one older warning), `verify:api` ALL PASS, `npm run build` green
— after `npm ci`: the local `node_modules` held Next 16.2.9 against the lockfile's 16.4.5, which failed `tsc` and
`build` on `next.config.ts` (`experimental.agentUpgrade`), not on this work. **Seen in a browser** (production API,
the user's session): both pages beside Nationalities (same header, card and row style); a row opening its country;
the not-found guard not reached; German order (Köln after Hamburg, München last) and copy; blank city names and a
two-letter currency refused beside their fields with no request; the country deactivate dialog's copy (cancelled).
**Seen live (the user approved edit-and-revert only):** Berlin's English name → "Berlin (check)" → refused as
"Cologne" (`400 name_exists`, our message) → back to "Berlin"; Germany's English name → "Germany (check)" → back
to "Germany"; each save refreshed the list and header at once. The audit log shows the four rows as "changed a
city" / "changed a country". **Not seen:** a create (no live create, by the user's word), a deactivate or
reactivate, the row-cards below 768px (the browser window would not resize), a city-only admin.

### 2026-12-08 — Worker Detail: availability and the admin's writes (D5, WP13)

Read at `769e6e04`: `f-04b-worker-availability.md` §3–§7 (2026-11-25) and the live swagger's eight admin routes and
`AdminSetAvailability*Request` / `AdminAvailabilityReasonRequest` / `AvailabilityEditAccess` (matching the guide).

| What | Where |
|---|---|
| The admin write bodies and `AVAILABILITY_EDIT_ACCESS`; seven service calls (the two `DELETE`s carry `{reason}` as axios `data`); one write hook that re-reads the `["worker-availability", id]` prefix and the audit Log on settle — never `setQueryData`, since a write's exceptions are the default window, not a Matrix week | `lib/types/availability.types.ts`, `lib/services/availability.service.ts`, `hooks/use-worker-availability.ts`, `verify-v2.mjs` (routes, bodies, enum) |
| Builders refuse what §5/§7 refuses: hours 1–12 in half steps (a comma is a decimal point), window both-or-neither, `HH:mm` → `HH:mm:ss`, end after start, 1–12 h long; an off day sends no hours or times; a date today (UTC) or later and no hours; monthly maximum 1–400 in half steps, empty clears; a reason. A no-op is `nothing` (a schedule write pushes the worker). The base fills from `base`, never `days`; an all-unticked base is left to the server (§5: checked after the skip rule); the hand-set days a base save will skip are named. 17 codes placed beside their field or form-wide | `lib/workers/availability-edit.ts` (tested, 25) |
| Availability card under the shifts card: weekly hours, monthly maximum and the worker's lock (with `workerMayEdit` as a dot) as one strip; the effective week with a `source` badge on a hand-set day and its reset; the next 90 days' date overrides with add and remove. Seven dialogs, `worker:profile:update_any`, hidden on a deleted worker; each says whether the worker is notified | `components/workers/availability/*`, page, messages (en, de) |
| `FormField` moved to `components/ui/form-field.tsx` for its second user; the Workers filter hint no longer says availability does not gate | `worker-edit-dialog.tsx`, messages |

Commits `8869bc3`, `0f35f17`, `9337686`. `tsc`, the full suite (1968), lint (the one older warning), `verify:api`
green. **Seen in a browser:** the card on `[DEMO] Piotr Nowak` (Mon–Sun 07:00–19:00, 12 h, 84 h a week, follows the
setting, no dates); the base dialog filled from the template, an unchanged save saying so with no request; the lock
dialog. **Seen live (the user approved it):** Piotr Nowak's monthly maximum `–` → 160 → cleared. Both saves closed
their dialog, the strip took the new value with no reload, and the Log tab showed two "Schedule changed by an admin"
rows with their reasons. Two permanent audit rows remain. **Not seen:** a base, day or date write (each pushes the
worker), the reset, a server refusal.

### 2026-12-08 — Worker Detail: personal details and the admin's correction (D3)

Read at `769e6e04`: `worker-personal-details.md` §2.1, §2.4, §4; `f-04a-worker-location.md` §6.2, §7; the C#
`WorkerPersonalDetailsDto`, `AdminUpdateWorkerProfileRequest` (the three personal fields are `DateOnly?`, `Guid?`,
`string?`), `WorkerDetailDto` (`PersonalDetails` nullable, last) and the controller (`{error, detail}` for the
four personal-details codes, `404` only for `worker_not_found`).

| What | Where |
|---|---|
| `personalDetails`, `countryId`/`cityId`/`country`/`city`, `deletedAt` on `WorkerDetailDto`; `WorkerPersonalDetailsDto`, `WorkerNationalityDto`, `MaritalStatus` (widened), `AdminUpdateWorkerProfileRequest` | `lib/types/worker.types.ts`, `verify-v2.mjs` (the three schemas, six new detail fields, the `PUT` route) |
| Only changed fields sent; a no-change save refused ("nothing to save": the server would log nothing); nothing can be cleared (blank is "unchanged" on the wire); the location as a pair through `buildEditLocation`; the date of birth a plain `YYYY-MM-DD` (a `DateOnly`), a real day between 1900-01-01 and today UTC; the number ten digits, spaces ignored, compared without them; reason required; the 12 codes placed beside their field | `lib/workers/profile-edit.ts` (tested) |
| Personal details card under the week: date of birth (read in UTC), nationality, number `NNNN DDMMYY`, service location, home address, IBAN in groups of four, account holder, marital status, children (`0` reads "None"); `–` for empty. Correct on the card, `worker:profile:update_any`, hidden on a deleted worker. Nationality picker: active entries plus the worker's own | `components/workers/personal-details-card.tsx`, `worker-edit-dialog.tsx`, messages (en, de) |
| `Fact` moved to `components/ui/fact.tsx` for its second user | `application-facts.tsx` |

Commit `7847e30`. `tsc`, the full suite (1943), lint (the one older warning), `verify:api` green. **Seen in a
browser:** the card on a demo worker (`[DEMO] Piotr Nowak`) beside the shifts card; the dialog pre-filled with
Germany/Berlin and the stored date; a save with nothing changed says so; `1999-02-30` and an emptied number refused
beside their fields with no request sent; the nationality picker listing the five entries. **Seen live (the user
approved it):** Piotr Nowak's date of birth `1999-02-27` → `1999-02-28` → back. Both `PUT`s answered `200`; the card
took the answer with no follow-up `GET`; each audit row's `changedFields` holds `dateOfBirth` alone, with old and new
values, and the reason. The first save's Log tab did not refresh because that page was loaded before `7466c68`; on
the revert, after a reload, the Log refetched at once and showed the row. Two permanent audit rows remain.
**Not seen:** a server refusal (the client checks catch the ones it can reach), a nationality or number save.

### 2026-12-08 — Settings: the nationality list (D3, part)

`worker-personal-details.md` §3 (2026-11-25). The list starts empty, so until it is filled no worker can pick a
nationality and #4's picker has nothing to offer.

| What changed | Where |
|---|---|
| `NationalityDto`, `CreateNationalityDto`, `UpdateNationalityDto`; the three routes | `lib/types/nationality.types.ts`, `lib/services/nationality.service.ts`, `hooks/use-nationalities.ts` (`includeInactive` in the key), `verify-v2.mjs` |
| The code normalised as typed (upper case, A–Z, ≤ 3) and checked for 2–3 letters; names required and ≤ 100 on create **and** edit (a blank edit would be stored, `G_LookupUpdateAcceptsBlankName`); an edit sends only the changed name, none closes; the reading locale's order; `invalid_code` / `code_exists` / `not_found` mapped, then problem-details, the bare 403, generic | `lib/nationalities/nationality.ts` (tested) |
| `/dashboard/settings/nationalities` on the skills screen's `DataTable` shell (client mode, search over both names and the code, state filter, row-cards below 768px, empty state with the one action), a form dialog, deactivate/reactivate through `ConfirmDialog` | page, `components/nationalities/*`, messages (en, de) |
| Settings nav entry on `nationality:update`; route gate `anyOf` create/update (tested) | `settings-nav.tsx`, `lib/nav-items.ts`, `lib/route-access.test.ts` |
| Audit labels `NATIONALITY_CREATED`, `NATIONALITY_UPDATED`, `WORKER_PROFESSION_GRANTED` (members checked in `AuthorizationEnums.cs` at `769e6e04`); `OwnerProfileModified` reads "legal details", since #3 corrects the company too | `lib/audit/filters.ts` (+ test), messages |

Commit `38d0314`. `tsc`, the full suite (1927), lint (the one older warning), `verify:api` green. **Seen in a
browser:** the empty production list and its empty state beside the skills screen; `a1t ` typed as `AT`; blank
names refused beside their fields with no request sent. **Seen live (the user approved the writes):** five creates
through the form — `AT` Österreich/Austria, `DE` Deutschland/Germany, `PL` Polen/Poland, `TR` Türkei/Türkiye,
`UA` Ukraine/Ukraine — each closing the dialog and listing Active in English order; the density toggle on Compact.
These five are now what every worker's picker offers. Uzbekistan was left out at the user's word. **Not seen:**
an edit or deactivate.

### 2026-12-08 — Owner Detail: the admin's company correction (D2)

`f-02b-7-admin-owner-edit.md` §4.1, §5, §7 (2026-11-29).

| What changed | Where |
|---|---|
| `AdminCorrectOwnerCompanyRequest`; `company` on the request and on `AdminOwnerProfileDto` | `lib/types/owner.types.ts`, `verify-v2.mjs` |
| The correction: only changed fields go out, dates compared by day and sent as `T00:00:00Z`; an emptied stored value is refused locally (the server keeps it); postal code 4–5 digits, city ≤ 100, tax/VAT ≤ 50; the registration-date rule checked on the company after the edit. The ten Austrian forms plus `Other` offered; a stored legacy form stays selectable under its own `typeDisplayName` | `lib/owners/company-edit.ts` (tested) |
| `buildOwnerUpdateBody` leaves out a name equal to the stored one, so a company-only correction is just that, and "nothing to save" means nothing differs | `lib/owners/detail-actions.ts` (tested) |
| A `Sent` contract blocks the company section with the recall → correct → resend note. Read from every owner row, not `indexCover`'s governing one (which ranks `InForce` above `Sent`); unknown blocks nothing | `ownerHasContractOutForSignature` in `lib/onboarding/subject-row.ts` (tested), `useOwnerContractCover().outForSignature` |
| Refusals in the repo order: company codes beside their field (`field_too_long` placed by its `detail`), the name codes, problem-details (an unknown form name), the bare 403, generic | `owner-actions.tsx`, `getApiErrorDetail` in `lib/http/api-error.ts` (tested) |
| The edit dialog: a company section (overline, two-column grid, mono numbers, `DayControl` dates, base-ui `Select`), hidden for a private person and under the name lock; the action is now "Edit legal details". The KYC cache takes the response's `company` | `owner-edit-dialog.tsx`, `hooks/use-owners.ts`, messages (en, de) |
| The facts rail's note is per subject: an owner's legal name and company are corrected on Owner Detail; a worker's note is unchanged. `docsWorkspace.identity.readOnlyNote` (unused) reworded to match | `facts-rail.tsx`, messages |

Commit `c3f7181`. `tsc`, the full suite (1915), lint (one older warning in the worker documents page),
`verify:api` green. **Seen in a browser:** Felix Wolf's GmbH prefilled; an emptied VAT number and `12a` as postal
code refused beside their fields with no request sent; the legal-form list; Hans Schmidt and Paul Hartmann (no
company) show the names only. **Seen live (with the user's yes):** two saves on
[DEMO] Felix Wolf — the VAT number to `…000001`, then back to `…000000`. Each `PUT` was `200`, and each
`OwnerProfileModified` audit entry lists `company.vatNumber` alone: the dates kept their stored time
(`T14:04:22…`), so the day-wise compare sent nothing it should not. Each save belled the demo owner.
**Not seen:** a server refusal of a company field (the client checks catch the ones it can reach).

### 2026-12-08 — Task Detail: the site a check-in is tested against (D4)

`f-02b-6` "Do this", `f-06-c` §4.2: the filed order's point is readable on every day of `GET /api/tasks/group/{id}`.

| What changed | Where |
|---|---|
| `TaskItemDto` reads `siteLat`, `siteLng`, `propertyAddress` | `lib/types/task.types.ts`, `verify-v2.mjs` |
| One site per day: a point when both coordinates are finite (0 counts), else the address alone, else nothing. A walk-in's address is never shown, nor the placeholder `Manual order — address per order` | `lib/tasks/detail/site-location.ts` (tested) |
| The site shows **once in the header** when every day has the same one, and **in each day panel** when they differ. A read-only map, the address, the coordinates (mono, 6 places), "Open in map" (OpenStreetMap). A walk-in day with no pin says so in a warning line | `site-block.tsx`, `detail-header-card.tsx`, `day-panel.tsx`, `tasks/[id]/page.tsx`, messages (en, de) |

The design file has no site element; the once-or-per-day rule follows the data (one booking can carry days at
different points). Commit `d98f5c0`. `tsc`, the full suite (1889), lint, `verify:api` green. **Seen in a browser:**
a walk-in booking (map, 52.515400, 13.454300, no address) and a property booking (Alexanderplatz 1, map, coordinates).
**Not seen:** a booking whose days differ (none in the data).

### 2026-12-08 — a refused setting says what it takes; bell 88 opens its subject (D1, D6)

The leftovers of 12-07 (contract-lifecycle §7.9, §9.4; notification-bell "A contract nobody signs").

| What changed | Where |
|---|---|
| `400 invalid_setting_value` explained by key: reminder days (comma list, 1–365), withdrawal days (one number, 1–365), `availability.worker_edit.enabled` (true/false), any other key with the server's `detail`; then problem-details (empty value), a bare 403, generic. The inline edit and the add dialog each show their own line; it clears on a new value | `lib/settings/setting-errors.ts` (tested), `app/[locale]/dashboard/settings/page.tsx`, messages (en, de) |
| Bell 88: `metadata.subjectType` `Owner` → `/dashboard/owner-documents/{subjectId}` (the owner's **profile** id, which that route is keyed on), `Worker` → `/dashboard/worker-documents/{subjectId}`; the contract pane there edits and resends the draft. Any other contract kind, or a missing/unknown subject, stays non-clickable. Both bell callers pass `metadata` | `lib/notifications/route.ts` (tested), `dashboard-header.tsx`, `notifications/page.tsx` |
| Bell 88 marked `warning` | `lib/notifications/tone.ts` (tested) |

No `ownerUserId` ask was needed: §7.9 names `subjectId` as the owner's profile id, the docs workspace's own key.
Notification `metadata` is not in Swagger, so `verify-v2.mjs` gains nothing. Commit `21f7d30`. `tsc`, the full
suite (1878), lint green. **Seen in a browser:** the settings page with both new rows (`3,7`, `14`). **Seen live
(2026-12-08, with the user's yes):** `PUT /api/system/settings` with `withdraw_days` = `abc` → `400`, and the row
said "Use one whole number of days from 1 to 365, e.g. 14."; the value stayed `14`. **Not seen:** a live 88 row
(none has been sent).

### 2026-12-08 — worker documents: the residence permit and the back of the card (D9)

CHANGELOG 12-08 (breaking, at `769e6e04`). Live before this commit: a worker's `type` reads `Other` for a residence
permit, so the review rail filed it under "other" and showed "required set incomplete"; every label called it
"Other"; and the back of an ID card or residence permit was shown nowhere, so an admin approved a card having seen
only its front.

| What changed | Where |
|---|---|
| Group by the server's `docTypeGroup`, `type` only as a fallback (owner docs, unknown group values); the required set counts a residence permit as the identity document | `lib/onboarding/doc-set.ts` `docGroupOf` (tested) |
| Labels from `docTypeNameDe`/`En` by locale, the i18n `type.*` label as fallback: files rail, viewer header, review history, worker page's document card | `serverTypeName` (tested), `workerTypeNames`, `components/docs-workspace/detail/*`, `components/workers/worker-documents-card.tsx` |
| Front/Back switch (`ViewSwitch`) in the file viewer when the document has a back; preview kind, broken state and Open original follow the side on screen. The worker card links the back too | `sidesOf` (tested), `file-viewer.tsx` |
| The worker rail's required-set sentence is a worker's (it read "This owner is a natural person") and names the residence permit and admin-required types | `requiredBodyWorker` (en, de) |
| `verify-v2.mjs` pins `WorkerDocumentDto`'s six new fields and `WorkerDocGroup` — 0 FAIL / 151 PASS | `scripts/verify-v2.mjs` |

`fileUrl` and `backFileUrl` are absolute, unsigned and non-expiring (`contract-lifecycle` §9.2), so the viewer's
durable-link assumption holds and no reload path is needed. Commit `bcb3bda`. `tsc`, the full suite (1866), lint
green.

**Seen in a browser** against production demo data (worker `671a7872…`, Piotr Nowak): the residence permit (`type:
"Other"`, `docTypeGroup: "Identity"`) sits under Identity, with server names in the rail, viewer header and review
history; Front/Back shows each side's own file (`…_front.pdf` / `…_back.pdf`) and opening the E-Card returns to
Front; in German the worker page's card reads "Aufenthaltstitel" and its two links open the front and the back. A
one-sided bundle (passport + Meldezettel, worker `e80ccdbf…`) shows no switch. Not seen: a worker at Review (the
required-set sentence) — the demo workers are all past it. The page's one dev-overlay issue is a hydration
mismatch from a browser extension's `bis_skin_checked` attributes, not this code.

### 2026-12-08 — Task Detail: the team's photos (close-out, D7 day-media)

`GET /api/tasks/{taskId}/media` (`task-lifecycle` §5e) on the day panel, so an admin can look at a walk-in day's
Before/After photos: nobody can accept or reject that day (`GT_WalkInComplaintDoorsUnreachable`, asked in
`BACKEND-ASKS.md`).

| What changed | Where |
|---|---|
| The section: hidden without `task:media:read_any` (unknown grants = hidden) and on `Pending`/`Cancelled` days; Before → After → Video → other, oldest first; the URL is read from `storageKey` | `lib/tasks/detail/day-media.ts` (`showsDayMedia`, `groupDayMedia`, tested), `components/tasks/detail/day-media.tsx` — `44a6f6c` |
| The day alert on a handed-in walk-in day says nobody can review it and points at the photos | `lib/tasks/detail/day-alert.ts` (tested) — `44a6f6c` |
| Refusals: `404 task_not_found` (the day is gone) and an empty `403` (grant withdrawn) each say so, with no "Try again" and no silent retry; only a generic failure retries | `dayMediaErrorKind`, `retriesDayMedia` (tested), `hooks/use-complaints.ts` — `dc2388b` |
| `verify-v2.mjs` pins `TaskMediaListItemDto` (`storageKey` included) | `scripts/verify-v2.mjs` — `dc2388b` |

**Seen in a browser** against production demo data: photos on an In-review day, no section on a Pending walk-in
day, and the real `404 {"error":"task_not_found"}` (the request pointed at a made-up day id) rendering the
"no longer exists" line after a single request. The empty-403 state was not seen live (it needs a role that loses
the grant mid-session); its decision is covered by tests. `tsc`, the full suite (1851), lint and `verify-v2`
green.

### 2026-12-08 — catch-up pass (CHANGELOG 2026-10-06 → 2026-12-07) and the live-silent fixes

Backend `767b3e6 → 5a010ac0` (1,275 commits). Every CHANGELOG entry after 2026-10-06 read in full, including
`worker-site-location` (10-06), which the 10-06 pass had not recorded. 31 entries, 26 naming `admin-panel`; every
breaking shape is live in the swagger. What was not built is §3 → 2026-12-08 (D1–D8).

| What changed | Where |
|---|---|
| **Company block (11-29):** the legal form shows the server's `typeDisplayName`, so the nine new Austrian forms no longer read "Unknown"; the registered address is street + postal code + city on one line; a VAT number row; the company licence expiry is a plain date (no rule reads it any more). `CompanyType` is 14 members and an open type | `lib/onboarding/company.ts` (`companyLegalForm`, `companyAddressLine`, tested), `components/docs-workspace/detail/facts-rail.tsx`, `lib/types/identity.types.ts` |
| **Availability (11-25):** an open day with no window is open the whole day ("All day"), not "Not stated"; the Matrix strip shows each day's hours; the read type carries `hours`, `weeklyHours`, `monthlyMaxHours`, `workerEditAccess`, `workerMayEdit`, `base.dayHours` | `lib/workers/availability.ts` (tested), `components/workers/matrix/matrix-row.tsx`, `lib/types/availability.types.ts` |
| **Check-in refusals (10-13):** `RemovedFromDay` is labelled and drawn neutral (not the red location alarm) on the attendance cell, card and sheet, per `f-06-c` §6 | `lib/attendance/status.ts` (`isLocationRefusal`, tested), `components/attendance/*` |
| **Workers matrix:** a worker taken off the day (`outcome: "Removed"`) is its own neutral chip kind `removed`, ranked under `cancelled` and over a check-in or refusal — the attendance list's rule; their refusal no longer counts in the column's refused total; legend entry | `lib/workers/matrix.ts` `chipKind` (tested), `components/workers/matrix/matrix-cell.tsx`, `workers-matrix.tsx` |
| `age` removed from `WorkerDetailDto` (11-25); nothing read it | `lib/types/worker.types.ts` |
| `verify-v2.mjs` pins the new company, availability and attendance fields, `CompanyType` as a set, and `WorkerDetailDto.age` gone — 0 FAIL / 140 PASS | `scripts/verify-v2.mjs` |

Commits `f4ebd86` (A2–A6) and the matrix-chip commit with this entry. ⚠ **Not seen in a browser:** the dev
server points at production, which holds no company owner, availability or attendance data yet, and the panel needs
the admin's own sign-in. Verified by `tsc`, the full suite (1787) and `verify-v2`. Look at the facts rail, the
Matrix strip and the attendance refusal line once real data exists.

Verified, nothing to change: 12-06 upload confirm doors (the panel confirms no media; it only presigns avatars,
contract sources and agency documents); 10-24 membership delete (not called); 11-13 OTP (not called);
`task_group:cancel_any` gate (`walk-in-order-sheet.tsx:91`); `namedCount` on broadcasts; `outcome_target_not_allowed`
mapped (`lib/tasks/outcome-override.ts`); 11-19 colour and 11-20 bulk grant (`c7647d9`).

### 2026-10-06 — §0k carried to the register, complaint page and walk-in sheet

No backend move (still `767b3e6`). Plan: `docs/superpowers/plans/2026-10-06-close-facts-other-screens.md`.

| What changed | Where |
|---|---|
| **Bug fixed:** the register's Owner filter (and its Walk-in toggle) matched the booking's `ownerId` — whoever booked, a MANAGER on the owner doors (§0k·3) — so filtering by a property's owner hid every booking a manager made there. It now matches the property's BOSS (`PropertyDto.bossOwnerUserId`, from the property list the register already loads), falling back to `ownerId` for a property not in the list; the same semantics as the server's `?ownerUserId` (`f-02a-1` §7) | `lib/tasks/register/filters.ts` `rowOwnerId`, `hooks/use-task-register.ts` |
| A decided complaint names the deciding admin (`closedByAdminName`, admin tokens) | `components/complaints/complaint-decision-card.tsx` |
| A finished or cancelled walk-in job says how and when it ended (`dayEnding`: closure label + `closedAt`, or the cancel road + `cancelledAt`); the sheet header reads the booking's `propertyName` | `lib/tasks/detail/day-view.ts`, `components/walk-in/walk-in-order-sheet.tsx` |

Verified in Chrome (SUPER_ADMIN, dev demo data): the complaint card reads "… · by [DEMO] Demo Operations"; walk-in jobs
read "Force-closed by admin · 03:34 PM" and "Cancelled itself · Sep 21, 2026". ⚠ The Owner-filter fix cannot be seen on
the demo data — none of its 40 bookings was made by a non-BOSS (checked against the property list) — so it rests on
its tests (`filters.test.ts`, the BOSS/manager cases).

### 2026-10-06 — day-close-cancel-facts on Task Detail

Backend `26f57e1 → 767b3e6`. CHANGELOG 2026-10-06 (additive, affects admin-panel), `task-lifecycle.md` §0k —
the backend's answer to all four of our 2026-10-05 asks. Plan:
`docs/superpowers/plans/2026-10-06-day-close-cancel-facts.md`.

| What changed | Where |
|---|---|
| `TaskItemDto` += `closedAt`, `closedByAdminId`, `closedByAdminName`, `closureNote`, `cancelledAt`, `cancellationReason`; `TaskGroupDto` += `propertyName`, `propertyAddress`, `bossOwnerName`; all gated in verify-v2 (live: ALL PASS) | `lib/types/task.types.ts`, `scripts/verify-v2.mjs` |
| Timeline step 4 is the server's `closedAt` on every road; the `completedAt + 5 h` estimate and the `decidedAt` read are gone (§0k says do not estimate); a cancelled day's step 2 is `cancelledAt` | `lib/tasks/detail/day-view.ts` `daySteps` |
| The alert quotes the closing admin — note, name, time — titled neutrally "Closed by an admin", since §0e records a complaint decided for the workers as `ClosedForced` too; upheld reads `closureNote` first; a cancelled day says how and when | `lib/tasks/detail/day-alert.ts`, `components/tasks/detail/day-alert.tsx` |
| "This booking was cancelled on {date}" returns, read from the days that went with the booking (`BookingCancelled`); otherwise the neutral count | `lib/tasks/detail/booking-facts.ts` `bookingCancelledAt`, the page |
| The header reads `bossOwnerName` · `propertyAddress` from the booking; the `usePropertyById`/`useOwner` reads are gone (§0k·3). The complaint is read only for a disputed day, or an upheld row the backfill did not reach | `app/[locale]/dashboard/tasks/[id]/page.tsx` |

Verified in Chrome (SUPER_ADMIN, dev demo data): force-closed day quotes "[DEMO] Demo Operations" with its reason and
time; auto-accepted day shows the server's 11:04 PM; a self-cancelled day says so with its date; the upheld task
shows the decision without a complaint request; the page makes one task request (`/api/tasks/groups/{id}`).

Not built (available, not owed — §3): the register, the complaint page and the walk-in sheet could show the same facts.

### 2026-10-05 — Task Detail (the booking page on the v2 detail design)

`docs/superpowers/specs/2026-10-05-admin-task-detail-design.md` +
`docs/superpowers/plans/2026-10-05-admin-task-detail.md`. A re-layout of `/dashboard/tasks/{groupId}` onto the
two design files (`ERP-Admin-Assests/Uyer Admin Task Detail*.dc.html`): header card with progress, rail and
facts; days list; selected-day panel with a four-step timeline, one state alert, supervisor/summary and a workers
table with open-slot rows. No new route or field — every dialog and guard is reused.

| What changed | Where |
|---|---|
| The selected day lives in `?day=`; default is needs-attention first (disputed → late → in review → today → next → last), pinned into the URL once | `lib/tasks/detail/select-day.ts` |
| The bell resolver lands on the day (`?day=`) | `app/[locale]/dashboard/tasks/day/[taskId]/page.tsx` |
| Chip, note, staffing, timeline and alert per day state, incl. a pending-past-start alert the design lacks (§0d self-cancel) | `lib/tasks/detail/day-view.ts`, `day-alert.ts` |
| Buttons narrowed to what the server accepts: Assign/unassign on Pending+CheckedIn only (admin-assign has **no** state guard — `GT_AdminFillHasNoDateOrStatusGuard` — so the client is the only guard); the per-row star on `Completed` only; supervisor and force-close on CheckedIn+InReview only (design) | `lib/tasks/detail/day-actions.ts` |
| Every time from the UTC instants in the viewer's zone; the group's zone-less `defaultStartTime`/`defaultDeadline` are no longer printed | `lib/tasks/detail/booking-facts.ts` |
| The complaint is read per selected day (`GET /api/tasks/{id}`) only when disputed or upheld | `hooks/use-complaints.ts` (`useTaskRead(id, enabled)`) |

Design deltas: no force-close reason, no close time for OwnerAccepted/ClosedForced, no cancel date or actor —
none is on any DTO (BACKEND-ASKS 2026-10-05). The design's "This booking was cancelled" is worded neutrally
("No days left to run — n of N cancelled"): the same counts come from one owner- or self-cancelled day.

Verified: `tsc`, `lint`, `npm test` (1592/1592), `npm run build`, `npm run verify:api` (ALL PASS).
**Not checked in a browser** (the Chrome extension was disconnected). **Live probes not run** (no session): an
unknown group id on `GET /api/tasks/groups/{id}` — `404` or empty `403`? — and a MODERATOR token on the same
read. If the first is an empty `403`, the forbidden copy must add "or the link may be wrong" (`classifyGroupLoad`).

Follow-ups: the review's two Important findings fixed before merge (a stale `?day=` is re-pinned —
`dayToPin`; a limit of 0 reads staffed, not red). `fix/task-detail-minors`
(`docs/superpowers/plans/2026-10-05-task-detail-minors.md`): review minors 1–6 fixed — "No actions" counts only
permitted buttons (`visibleDayActions`), the supervisor box always names a set supervisor (`supervisorLabel`), the
time-window sub-line only under a shared window, Ready copy at a limit of 0, one live clock for the outcome dialog,
day switches via `history.replaceState`. 12-hour `en` times left as the app-wide convention.
**Browser pass done 2026-10-05** (Chrome, SUPER_ADMIN, dev demo data, 1440 + 900/390px frames): every state
above rendered as specified; four display bugs fixed on the same branch (initials skip `[DEMO]`, the city is not
repeated across languages, a visible cancelled stripe and legend dot, a stacked header below `sm`). **Live probe:**
an unknown group id answers **404** problem-details to SUPER_ADMIN, so "Booking not found" is right. Still open: a
MODERATOR token on the read (no token available).

### 2026-09-27 — the Tasks register (v2 list + calendar)

`docs/superpowers/specs/2026-09-27-admin-tasks-register-design.md` +
`docs/superpowers/plans/2026-09-27-admin-tasks-register.md`. Replaces the old booking-table `/dashboard/tasks`
(one row per booking, a client-bucketed status tab) with a register (one row per **day** of work) over a server
date window, in a List and a Calendar drawing of the same filtered set.

| What changed | Where |
|---|---|
| `useTaskRegister(window)` — the day window from `GET /api/tasks/admin?scheduledFrom&scheduledTo`, joined to the cached `GET /api/tasks/admin/groups`; query key family `admin-tasks-range` (`invalidateTasks` clears it by prefix, so an Assign anywhere refreshes it) | `hooks/use-task-register.ts` |
| The band offers fourteen filters (when/state/where/what-it-needs, `registerFields`); only its date range reaches the server, the other thirteen run client-side over the loaded window (`matchesRegister`, `matchesSearch`, `tabMatches`) | `lib/tasks/register/filters.ts`, `components/tasks/register/register-fields.ts` |
| Saved views (`REGISTER_TABS`: this week, today, unstaffed, short, next7) are tabs. A tab click and a tab tile both write one patch (`tabPatch`; `tilePatch` reuses it) that sets the tab and clears the band's dates, the Overdue flag and the calendar's week, so either lands on that tab's own default window (`resolveWindow`) in either drawing — the page overrides the shells' `setTab`/`resetTab` with it, since raw `setTab` left stale dates overriding the tab. `next7` keeps the open days only (`tabMatches` over `RegisterRow.open`), the set its tile counts. The Overdue strip tile is not one of these views — it sets an explicit range reaching back the Dispatch backstop span (not a Mon–Sun week) and switches to the List itself, since anchored in the calendar that span could open on last week and hide today | `lib/tasks/register/filters.ts` |
| Strip tiles (unstaffed today, short, overdue, next 7) counted over the Dispatch window — independent of the register's own filters, and equal to what Dispatch shows because both read the same cache | `lib/tasks/register/summary.ts` |
| Calendar draws the same filtered row set as the List, narrowed to the on-screen week **intersected** with the band's own `from`/`to`, else with the tab's own days (`tabSpan`: today, or today..+6 for short/next7; none for this week, whose range is the pager's week) — `calendarWindow`, composed with the server window in `registerRange` (`lib/tasks/register/screen.ts`). A window wholly outside the week draws no days rather than the whole week. Calendar → List hands a paged-to week's drawn days to the list as `from`/`to` (`toListPatch`); unpaged, the list returns to its own window | `lib/tasks/register/week.ts`, `components/tasks/register/register-calendar.tsx` |
| Keyboard: `/` focuses search, `N` opens Assign on the next unstaffed-and-assignable row on screen, else the next assignable one not yet started (`nextAssignRow`); both ignored while a dialog, listbox or menu is open; J/K/Enter/A row focus deferred to the Detail phase (the table shell does not expose its on-screen order) | `hooks/use-register-keys.ts` |

Design deltas from the design file (§2): no **Updated** column (no `updatedAt` on any task DTO); no **Owner**/**City**
columns (not on `TaskItemDto` — the design moved Owner to the picker); no Owner-type filter (no such concept —
replaced by a **Walk-in** toggle, offered only with `owner:list`, since it resolves the walk-in account through the
owners list); no **Export**/**New task** buttons (no task export route; create is a later phase). The detail panel this design implies is the next phase, not built here.

Dead code from the old page removed: `TASK_GROUP_STATUS_FILTERS`/`TaskGroupStatusFilter` (`task.types.ts`, no other
reader); the `tasks.title`/`subtitle`/`searchPlaceholder`/`calendar.label`/`list.label`/`list.empty`/`list.tabs.*`/
`list.columns.{status,dates,tasks,workers,actions}` message keys (`en.json`, `de.json` — `list.columns.title` stays,
read by `components/tasks/tasks-calendar.tsx`, which Owner Detail's weekly work card still uses).
`groupBucket`/`TaskDaysBadge` stay; their remaining reader is the Task Detail page and the Walk-In orders screens,
not the old list.

Not checked in a browser (the extension was disconnected).

### 2026-09-26 — WP4: the audit log filters on the server

`GET /api/admin/audit-log` (newest first, capped at 200, no total). Filtering the newest 200 in the browser made an
older action read "no entries".

| What changed | Where |
|---|---|
| `toActionMember` (UPPER_SNAKE → the C# member name the route takes; `KYC_APPROVED` is a problem-details 400), `buildAuditQuery` (local day bounds → ISO; `toUtc` is the last millisecond — the server compares `CreatedAt <= toUtc`), `isCapped`, the offered list checked against a frozen copy of the 88 members; `auditErrorKey` | `lib/audit/filters.ts`, `errors.ts` (+ tests) |
| Action select and a new date range are server params; a capped answer says "showing the newest 200 — narrow by action or date"; filtered-empty vs never-any are worded apart; validation / forbidden / error states (a 403 used to read "no activity"); `PROPERTY_DOCS_*` no longer offered (labels kept for history rows) | `settings/audit/page.tsx` |
| Gate: `action`, `fromUtc`, `toUtc` on the route | `scripts/verify-v2.mjs` |

Client-side text search still searches only the returned rows (placeholder says so). Not checked in a browser (the
extension was disconnected).

### 2026-09-26 — WP5: one idempotency key per user intent

CLAUDE.md → Idempotency; `IdempotentAttribute.cs` (caches a 2xx `ObjectResult` per user + key).

| Door | Before | Now |
|---|---|---|
| `POST /api/support-tickets/admin/for-user` | no key | key per Message-dialog draft (owner + worker actions) |
| `POST /api/admin/users/{id}/role` | fresh key per call | held across the whole save, scoped by role code |
| `POST /api/admin/users/{id}/deactivate` | no key | scoped by admin id (list + detail) — ⚠ answers 204, which the attribute never caches |
| `POST /api/admin/roles` | fresh key per call | presets: per form; custom-role flows: scoped by name + permission set, held until the whole create→assign flow succeeds, so a failed second step replays the role instead of orphaning it |
| `POST /api/admin/properties` | fresh key per call | per create dialog (properties page, owner actions) |
| `PUT /api/system/settings` | no key | scoped by the body |
| broadcasts create, skill-request approve | silent per-call fallback | key parameter required (callers already held one) |

`holdKey(ref, scope)` in `lib/http/idempotency.ts` (+ tests); the services take `idempotencyKey`; two readers of
`mutation.variables` moved to `.variables.body`. Still open: `POST /api/tasks/admin/groups/{id}/cancel` sends no key
(also a 204). Backend limits filed in `BACKEND-ASKS.md` (2026-09-26): 204s are never cached, and there is no lock, so
a truly concurrent double-click can still write twice — the disabled-while-pending buttons are what stop that. Not
checked in a browser (the extension was disconnected).

### 2026-09-26 — WP3: the bell upserts by id, dedupes pages, and can delete

`notification-bell.md` §10–§11.

| What changed | Where |
|---|---|
| `upsertNotification` (a known id is replaced **where it stands** — §11.1 keeps `createdAt`; the unread count moves only when the unread state does), `dedupePages` (§11.4), `removeNotification`; `isAlreadyGone` (bodyless 404, §11.5/§11.6) | `lib/notifications/cache.ts`, `notification-errors.ts` (+ tests, + a `QueryClient` hook test) |
| Socket handler upserts instead of prepending (+1 on every event made the badge drift and duplicated rewritten rows); the list dedupes through `select`; the count refetches on every focus (§11.2) | `hooks/use-notifications.ts`, `providers/notification-provider.tsx` |
| `DELETE /api/notifications/{id}` wired: a delete button per row on the notifications page, optimistic, 404 = already gone, rollback on a real error; the list is re-read after a delete so a 19-row last page does not hide "Load more" | `notifications/page.tsx`, `use-notifications.ts` |

Not in the bell dropdown (a button inside a base-ui menu item breaks its keyboard handling). Known gap: a rewrite of a
row not yet paged in looks new and over-counts by one until the next count refetch. Not checked in a browser (the
extension was disconnected).

### 2026-09-26 — WP11: an order shows what it carries

`TaskGroupDto.kind` (·12), `ownerProvidesTools` / `addOnNote` (·7), `closed` (·3/·5).

| What changed | Where |
|---|---|
| `toolsAnswerKey` (`null`/absent → `unspecified`, never "no"), `kindKey` (unknown → null, printed verbatim), `closureTally` (four reasons in fixed order, zeros kept, `unexplained = done − sum` = days closed before 2026-09-21) | `lib/tasks/order-facts.ts` (+ 12 tests) |
| Booking page: kind as muted text beside the days badge (that badge is the row's one badge), "Cleaning tools" row, add-on note when present, a "Closed as" caption row with counts (captions, not `SummaryStrip`: it truncates the reason labels and offers a narrowing there is nothing to narrow) | `tasks/[id]/page.tsx` |
| Walk-in sheet: order type, tools, add-on note | `walk-in-order-sheet.tsx` |
| Gate: `kind`, `addOnNote` on `TaskGroupDto` | `scripts/verify-v2.mjs` |

Checked in the browser (booking page). Walk-in city name skipped — see WP11.

### 2026-09-26 — F-07 ·4: rate the whole team

`task-lifecycle.md` §0c·8. `PUT /api/tasks/{taskId}/rating` (`task_worker:rate_any`) scores every **Completed**
worker, overwriting each one's star; not atomic.

| What changed | Where |
|---|---|
| `teamRatingTargets`, `canRateTeam` (a `done` day with ≥1 Completed worker), `ratingErrorKey` (shared with the per-worker route, whose codes are a subset) | `lib/tasks/team-rating.ts` (+ 12 tests) |
| `rateTeam` + `useRateTeam` — refreshes the booking and each worker's cached rating on **settle**, since a failure part-way leaves some scored | `task.service.ts`, `use-tasks.ts` |
| "Rate the team" in each Done day card; dialog names the Completed workers, says it replaces their scores and skips no-shows/removed; per-worker star dialog gained an error line (it swallowed errors) | `rate-team-dialog.tsx`, `rate-worker-dialog.tsx`, `tasks/[id]/page.tsx` |
| Star colour: raw amber → `status-pending` token (booking table, dialogs, home Top workers) | same + `dashboard/page.tsx` |
| Gate: the route | `scripts/verify-v2.mjs` |

Checked in the browser (button only on the Completed day, dialog); no score was sent.

### 2026-09-26 — audit log: each entry says what it is about (F-07 ·9a/·9b/·10 metadata)

`GET /api/admin/audit-log` — `metadata` is a JSON **string** (`"{}"` when empty), parsed defensively.

| What changed | Where |
|---|---|
| `parseAuditMetadata` (plain objects only), `auditDetails`: 113 `WorkerTaskAssigned` → one warning chip for `overrodeAvailability`/`overrodeLocation` (only when `true`; one badge per row), the day, "Open day"; 65 `TaskGroupCreatedByAdmin` → "Open order" and, when `clonedFromTaskGroupId` is set (it is on every 65 row, `null` if not a clone), "Copied from order" | `lib/audit/metadata.ts` (+ 17 tests) |
| Row second line: `targetEntity` + short `targetId` in mono, then the facts; search also matches `targetId`; the two actions added to the filter; `TONE_STYLES` moved from raw emerald/amber to status tokens | `settings/audit/page.tsx` |
| Gate: `AuditLogEntryDto` | `scripts/verify-v2.mjs` |

Checked in the browser. No 113 row is inside the 200-row window, so the override chip was not seen on real data —
that window is WP4, still open.

### 2026-09-26 — F-07 ·2: how each worker checked in

No guide section and no CHANGELOG entry (filed, `BACKEND-ASKS.md` 2026-09-24 item 2); read from C#
(`TaskEnums.cs:132-142`, `TaskDtos.cs:519`, `AttendanceRowDto.cs:79`). `checkinDoor` is PascalCase on the wire
(`WorkerTapped` · `WorkerScannedDisplay` · `OwnerScannedWorker` · null) — `index/` spells it `WORKER_TAPPED`, which
is wrong for a client.

| What changed | Where |
|---|---|
| `checkinDoorKind` (unknown → null, never crashes), `coordsAreScanners` | `lib/attendance/checkin-door.ts` (+ tests) |
| `CheckinDoorLabel` — a muted caption with a Lucide icon, not a badge (a method, not a status); nothing for null, which means "never checked in" **or** "before 2026-09-22" | `components/attendance/checkin-door-label.tsx` |
| Shown in the attendance cell (+ the map pin says the location is the scanner's phone on a staff scan), detail sheet field + coordinates caveat + timeline, mobile cards, CSV column, booking `WorkersTable`, complaint team card | `components/attendance/*`, `attendance/page.tsx`, `tasks/[id]/page.tsx`, `complaint-team-card.tsx` |
| Types + gate (`TaskWorkerDto.checkinDoor`) | `attendance.types.ts`, `task.types.ts`, `scripts/verify-v2.mjs` |

Also fixed on the way: the attendance forbidden panel's link-button lacked `nativeButton={false}` (Base UI
console error). Checked in the browser; every row in the data predates the field, so the caption itself was not
seen on real data.

### 2026-09-26 — F-07 ·9b: property country and city

`f-02c-property-rework.md` §4.1a; CHANGELOG 2026-09-23 (·9b). Create `POST /api/admin/properties`, edit
`PUT /api/properties/{id}` (the admin has no edit route of its own).

| What changed | Where |
|---|---|
| `buildCreateLocation` (both blank → neither sent, server defaults to the BOSS's pair; country without city refused), `buildEditLocation` (unchanged → neither sent, so a city deactivated since keeps; blanking a stored pair refused — an omitted pair means "keep"), `propertyLocationErrorKey` worded by whether a pair was sent | `lib/properties/location-fields.ts` (+ 23 tests) |
| Shared `CountryCityField` (labels/hint props, `keep` for a deactivated stored pair, optional clear); walk-in field is now a thin wrapper, unchanged for its callers | `components/location/country-city-field.tsx`, `walk-in-city-field.tsx` |
| Create/edit dialogs; the three create/edit error mappers learn the codes (edit's also problem-details + empty 403, which it lacked) | `property-create-dialog.tsx`, `property-edit-dialog.tsx`, `properties/page.tsx`, `owner-actions.tsx`, `property-actions.tsx` |
| Detail page address line: "address · City, Country" (DS has four fact tiles — no fifth) | `property-identity.tsx` |
| Types (`LocationRefDto`, `bossOwnerName`) and the gate | `property.types.ts`, `scripts/verify-v2.mjs` |

Checked in the browser (detail page, edit dialog prefilled); nothing saved. Left open: the walk-in placeholder
property's edit dialog still offers the picker (§4.1a says it stays city-less; nothing says `PUT` refuses one);
`createAdminProperty` mints a key per request, not per intent (WP5).

### 2026-09-26 — F-07 ·10: copy as new order

`task-lifecycle.md` §0i. `POST /api/tasks/admin/groups/{id}/clone` (`task_group:create_any`, `[Idempotent]`).

| What changed | Where |
|---|---|
| `buildCloneOrder` — dates required, UTC past-start (shared `startsAtOrBefore`), a changed deadline must follow the start, an untouched copied one the new start passes is omitted (server falls back to 8 h, said in the dialog); gap-fill `title`/`instructions`/`ownerProvidesTools` sent **only** when the source lacks them and then required; walk-in `cityId` required when the source has none; `lat`/`long` as a pair. `classifyCloneError` maps the 16 codes | `lib/tasks/clone-order.ts` (+ 45 tests) |
| `cloneAdminGroup` + `useCloneTaskGroup` (key per clone intent, cleared on success) | `lib/services/task.service.ts`, `hooks/use-tasks.ts` |
| Dialog: read-only "copying from" summary, dates, times, "missing on the original" answers, walk-in city/address, "cannot be edited afterwards" warning | `components/tasks/clone-order-dialog.tsx` |
| Entry points, any state: booking header (walk-in told apart by `cityId` or the walk-in owner id; hidden while unknown), walk-in sheet footer | `tasks/[id]/page.tsx`, `walk-in-order-sheet.tsx` |
| Gate: the route and `CloneTaskGroupRequest` fields | `scripts/verify-v2.mjs` |

⚠ The admin cannot edit the clone afterwards — `PUT /api/tasks/groups/{id}` is owner-only; filed in
`BACKEND-ASKS.md` (2026-09-26). Checked in the browser (dialog and both entry points); no clone was submitted.

### 2026-09-26 — F-07 ·8: the short-handed card and the staffing rungs in the bell

CHANGELOG 2026-09-22 (·8, `affects: [admin-panel, owner-app]`, breaking). Kind 19 was never switched on here,
so nothing went silent; 82/83 were already clickable (·5 bell routing → the day's booking).

| What changed | Where |
|---|---|
| `staffingAlert(warning, critical, limit)` — counts from the two server answers, soonest first, a critical row the 24 h answer lacks is merged in (the reads are not atomic) | `lib/tasks/staffing-alert.ts` (+ test) |
| `getStaffingList(level)` + `useStaffingList` — key `["admin-tasks","staffing",level]`, so `invalidateTasks` reaches it; refetch every 60 s | `lib/services/task.service.ts`, `hooks/use-staffing.ts` |
| Home card: under-6 h and 6–24 h counts (a band, not the nested total — side by side the nested pair reads as additive), five soonest rows → the booking, and a "See all on Dispatch" link shown only with `task:assign_worker_any`. Gated on `task:list_any` alone (shown even without analytics permission) | `components/dashboard/staffing-alert-card.tsx`, `dashboard/page.tsx` — in the slot of the removed "Revenue — coming soon" placeholder, beside Top workers |
| Bell + notifications page: 83 critical, 82 and retired 19 warning — `notificationTone` | `lib/notifications/tone.ts` (+ test), `components/layout/notification-tone-mark.tsx` |
| Gate: `GET /api/tasks/admin` takes `?staffing` | `scripts/verify-v2.mjs` |
| Stale "alert fires 3 h before" comments | `lib/tasks/dispatch-row.ts`, `lib/tasks/dispatch-window.ts` |

⚠ Deliberately **not** on Dispatch: it already loads a fortnight and counts the gap itself — including days
already started, which `?staffing=` drops (`ScheduledAt > now`). The card says so. Not verified live (needs an
admin session and a short-handed day inside 24 h).

### 2026-09-26 — rating card: the change-result button is state-guarded

CHANGELOG 2026-09-25 (`affects: [owner-app, admin-panel, worker-app]`, breaking), `task-lifecycle.md` §0j.
`PATCH /api/tasks/{taskId}/workers/{workerId}/outcome` now accepts a change on a `Done` day
(`Completed`/`NoShow`/`Removed`) and on a not-yet-started `Pending` day (`Removed` only); `Cancelled` is refused
everywhere. The admin dialog offered every outcome word on every day, pre-selected `Pending` (always refused), and
had no `onError` — every refusal was silent.

| What changed | Where |
|---|---|
| `outcomeChoices(task, current, now)` — the §0j table, minus the result already held; empty hides the button. `outcomeErrorKey` maps the six codes + empty-bodied 403 | `lib/tasks/outcome-override.ts` (+ test) |
| Request type narrowed to `Completed \| NoShow \| Removed`, so `tsc` refuses `Pending`/`Cancelled` | `lib/types/task.types.ts` |
| Dialog: DS `ChoiceGroup`, nothing pre-selected, i18n labels, inline error by `error` string; a not-started day says the removal counts against the rating | `components/tasks/outcome-dialog.tsx`, messages en/de `tasks.outcomeDialog` |
| Button gated per worker | `app/[locale]/dashboard/tasks/[id]/page.tsx` |
| Ratings are current on return (§0j·2) — rate and outcome also invalidate `["worker-rating", workerId]` | `hooks/use-tasks.ts` |

⚠ Not claimed: whether admin Unassign (`DELETE /api/tasks/{taskId}/admin-assign/{workerId}`) affects the rating —
§0j names only the booking-level `DELETE /api/tasks/groups/{id}/workers/{workerId}`. `complaint_already_decided`
binds the owner only, so the admin keeps the button on a decided-complaint day. No swagger-visible change, so
`verify-v2.mjs` is unchanged. Not verified live (needs a real `Done` day).

### 2026-09-25 — contract gate and two live breaks (WP0–WP2)

Plan: `docs/superpowers/plans/2026-09-25-contract-gate-and-live-breaks.md`. Branch
`fix/contract-gate-and-live-breaks`, test-first per task. Suite 1198 → 1210 tests, `tsc` clean, lint
unchanged (1 existing warning). Contract gate 5 FAIL / 96 PASS → **0 FAIL / 116 PASS**.

| Package | What changed | Where |
|---|---|---|
| WP0 | Gate asserts the shipped contract: `AccountStatusFilter` (+`Lapsed`), `OwnerKYCDocType` (+`RepresentativeAuthorization`), `TaskStatus` enum, `WorkerRowDto` fields, removed fields asserted gone, `GET /api/tasks/admin` window params, owners `CityId`/`CountryId`, paged KYC | `scripts/verify-v2.mjs` (`00584aa`, `4be6828`, `97053e9`) |
| WP1 | A checked-in day is open again — `isOpen` reads `canonicalTaskStatus` against an allowlist (`pending`, `checkedIn`); unknown states read closed. Chart + Dispatch pill colours learn the new words | `lib/tasks/staffing.ts`, `components/dashboard/dashboard-charts.tsx`, `components/dispatch/dispatch-task-row.tsx` (`c699bd2`) |
| WP1 | Shift grid: a past `InReview`/`Rejected` day the worker never clocked into reads **done**, not missed | `hooks/use-worker-shifts.ts` (`80f80ac`) |
| WP2 | Owners filter sends `cityId` + `countryId` (country is now a real filter); hints rewritten en/de | `lib/owners/owner-filter-query.ts`, `owners/page.tsx`, `lib/types/owner.types.ts` (`2cccd42`) |
| WP2 | Owners table shows the owner's own city + country (column id `location`), blanks kept | `owners/page.tsx`, `OwnerRowDto` (`4be6828`) |
| WP2 | KYC "Registered in" reads `registrationAddress` | `components/docs-workspace/detail/facts-rail.tsx`, `OwnerCompanyDto` (`97053e9`) |
| WP2 | `RepresentativeAuthorization` grouped with company documents, labelled en/de in **both** label maps (owner card `onboarding.docType` and the review workspace `docsWorkspace.detail.type`, the second found by the final review); required set unchanged | `lib/onboarding/doc-set.ts`, messages (`50895f0`, fix pass) |

Visible effect in production once shipped: checked-in days get their fill buttons back, and the
under-staffing and owner-attention counts rise to their true values. Choosing only a country now filters
the Owners table.

### 2026-09-25 — full audit of every admin-panel guide

Seven read-only audits, one owner per guide, against `origin/main` `692bd26`; every CHANGELOG entry whose
`Guides:` names an admin-panel guide, from the start of each guide's history. Evidence bar: code that
shows the behaviour, not a type or a comment. Every BROKEN row was re-checked by hand before it went into
§3, and the owner-location rows were confirmed against the live swagger.

**Absorbed as a result** (every obligation DONE or N/A): `register-merge` → 09-08, `f-05-0` → 09-08,
`f-05-b` → 09-20, `f-05-c` → 09-04, `profession-fnd1-retrofit` → 09-23, `f-02b-7` → 09-08;
`worker-doc-approved-delete-guard` and `support-ticket-followup-fix` verified at 07-01.

**Ledger claims the audit found wrong** (all corrected above):

- *"The two renamed day states" done (09-21)* — not complete; WP1.
- *`notification-bell` ✅ 08-05*, *`fnd-1` ✅ 08-07*, *`fnd-2` ✅ 08-03* — core obligations never met.
- *"No table sorts server-side"* — the Workers table sorts on six keys (`workers/page.tsx:160`), and the
  agency queues send `sortBy` (`application-query.ts:82`, `link-query.ts:77`). Only Owners lacks it.
- *"`buildWorkerFilterQuery` has no consumer"* — it drives the Workers page (`page.tsx:147-148`);
  `onTask` → `booked` and `Blocked` → `Lapsed` were already absorbed.
- *"Newly available and unbuilt: `?startingSoon=`, `?idleWeek=`, `?availableOn=`, `?agencySource=`"* — all
  four built (`worker-filter-query.ts:39-46,59-63`).
- *`f-02a-1` "none of the four filters built"* — `scheduledFrom`/`scheduledTo`/`status` are sent.
- *Agency, availability and last-seen "only mentioned in a comment"* (09-08 spot-checks) — agency is three
  pages and ~40 modules; availability has a service and the matrix view since 09-02/09-05; worker
  `lastSeenAt` is rendered (true only for owners).
- *"`verify-v2.mjs` stays green"* — red; WP0.
- *"The rating halves are owner/worker surfaces"* — the admin calls the per-worker route and has a team
  route to build (WP6, WP11).
- *`overrodeLocation` on the audit page open* — N/A: the page renders no metadata.
- *"The bell routes by `entityType`, never by kind"* — `route.ts:94` branches on `type`.
- *The 27-entry backlog (09-08)* — superseded: this audit read every entry by its `Guides:` field.

⚠ Process: before the "`origin/main` only" rule reached them, three audits read the backend working tree;
`docs/handoff` and `index/` were identical to `origin/main` at that time. One ran a read-only
`git diff --quiet` on the handoff folder; nothing from it was used.

### 2026-09-24 — F-07 create forms and complaints

Backend `064ce64 → 38dd53d6` (127 commits). CHANGELOG reviewed through 2026-09-24.

| Entry | Half actioned | Where |
|---|---|---|
| F-07 ·7 | `instructions` required, `ownerProvidesTools` required with no default, optional `addOnNote` ≤ 2,000 — both forms | `lib/tasks/order.ts:143,146`; UI `components/tasks/order-extras-fields.tsx` (shared by both forms) |
| F-07 ·12 | one distinct date → `POST /api/tasks/admin/single` with `date`; two or more → `/admin/groups`; `task_date_in_past` refused client-side (UTC, as the server reads it) | `lib/tasks/order.ts:123,172`; `lib/services/task.service.ts:68` (`createAdminSingle`); `hooks/use-tasks.ts` (`useCreateTaskGroup` routes on `request.kind`) |
| F-07 ·9b | walk-in `cityId` (country + city selects, active rows only) | `lib/tasks/walk-in-order.ts:96`; `components/walk-in/walk-in-city-field.tsx` |
| F-07 ·10 | deadline ≤ start refused (the server refuses only equal; earlier is a night job that does not work — §0i·1) | `lib/tasks/order.ts:132` |
| F-07 ·5 | the decide door, complaint read, `Rejected` read in every day-state consumer, queue + page, `decide_the_complaint_first` on force-close | `lib/complaints/`, `hooks/use-complaints.ts`, `app/[locale]/dashboard/complaints/`, `lib/tasks/status-vocab.ts` |
| F-07 ·5 post-merge | admin `GET /api/tasks/{taskId}` for the complaint; `complaint: null` on lists honoured (queue reads per day) | `hooks/use-complaints.ts` (`useComplaintQueueRows`) |
| Bell `Task` rows | all ~15 kinds clickable: 79/81 → complaint page, the rest → `/dashboard/tasks/day/{id}` | `lib/notifications/route.ts` |
| — | `verify-v2.mjs` gates `POST /api/tasks/admin/single`, `CreateSingleTaskRequest`, and the four new `CreateTaskGroupRequest` fields | `scripts/verify-v2.mjs` |

What was live-broken before this pass, for the record: every admin create (·7 required fields), every
one-date order (`booking_needs_two_or_more_dates`), every walk-in order (`walkin_city_required`), and
every owner dispute (stranded in `Rejected` with no decide door; bell 79–83 `entityType: "Task"` routed
to `null`). When `rejected` was added, `canForceClose` stayed an allowlist and `decide_the_complaint_first`
(**400**) was mapped — it had been unreachable only **by accident**, because `status-vocab` did not know
`Rejected`. No hand-summed `days.*` totals were found, so `days.rejected` moving off 0 is safe.

### 2026-09-21 — F-07 ·0/·1/·3/·4 and the restore doors

Backend HEAD `064ce64`. CHANGELOG reviewed 2026-09-08 → 2026-09-21 in full; **only the F-07 entries and
the restore doors were actioned.** (Plan file not in the repo — an earlier version of this ledger cited
`docs/superpowers/plans/2026-09-21-admin-f07-integration.md`, which does not exist.) ⚠ The ·0 row below was found incomplete on 2026-09-25 (WP1).

| Entry | Kind | What was done |
|---|---|---|
| 2026-09-21 F-07 ·3 | breaking | `closed` counts + `closureReason` modelled; force-close door built; the `204`-lies cancel reading; `completedAt` checked (one render site, no arithmetic — safe) |
| 2026-09-20 ·4 follow-ups | breaking | The bodiless-request problem-details trap is handled on every new door. |
| 2026-09-19 F-07 ·4 | breaking | Supervisor override built; `supervisorWorkerId` / `workSummary` modelled and rendered |
| 2026-09-18 F-07 ·1 | breaking | `InReview` attendance read fixed — a live bug: a worker who never arrived on a handed-in day read `overdue` instead of `noshow` |
| 2026-09-17 F-07 ·0 | breaking | The two renamed day states (**incomplete — WP1**), and `TaskGroupDto.status` → `days` |
| 2026-09-10 restore doors | fix | Both restore screens built |

### 2026-09-08 — the walk-in order form could not file an order

**What was broken.** `POST /api/tasks/admin/groups` against the Walk-in property returns
`400 walkin_location_required` unless the body carries `lat` and `long`. Shipped 2026-08-26 with F-06c
(`f-06-c-checkin-proof.md` §4); this app sent neither, so **every walk-in order was refused for
thirteen days** and nothing turned red — `verify-v2.mjs` did not gate this route.

**What shipped.** The refusal lives in `buildWalkInOrder` (`lib/tasks/walk-in-order.ts`), not in a
disabled submit button, so the suite proves it. Four details worth keeping:

- The draft carries **one nullable `{ lat, long }` pair, never two fields.** `lat` without `long` is
  refused as `walkin_location_required`, so a half-filled pair is made unrepresentable rather than
  validated. Splitting it re-introduces the failure.
- `lat`/`long` are **optional on `CreateTaskGroupRequest`** because the requirement is keyed on the
  *property*: required for the walk-in one, `400 group_location_not_allowed` for any other. So the
  shared `buildOrder` (owner detail's dialog, ordinary properties) must never send them — there is a
  test in `order.test.ts` asserting it omits both.
- The field is **`long`, not `lng`.** The check-in doors use `lng`; the group and property doors use
  `long`. Tested, because the wrong one is a silent 400.
- A map picker, not two number inputs (§4's explicit instruction): a coordinate that is merely
  *wrong* rather than out of range is accepted and then refuses every check-in at the job with
  `outside_geofence`. Reuses `components/properties/location-picker.tsx`, which gained optional
  `label`/`hint` props so the wording can name the order's address instead of "the property".

Also fixed while here: the form had **no problem-details path at all** — an out-of-range coordinate
is a `400` in problem-details shape (§5.2) carrying no `error` field, so `getApiErrorCode` returns
`null` and the generic message swallowed the server's own wording. Now reads code →
`getValidationMessage` → generic. And `walkIn.form.instructionsHint` claimed *"this account's
property is a placeholder and carries no location"*, false since F-06c; swept in both locales.

⚠ **The upstream gap is unchanged and shapes the UI.** §4.2: `TaskGroupDto` does not return the
coordinates and `PUT /api/tasks/groups/{id}` cannot change them
(`G_WalkInGroupLocationNotReadableOrEditable`), so a wrong address can only be cancelled and
re-filed — or, since 09-24, cloned (WP11) — with every check-in refused until then. That is why the form
warns before submit.

⚠ Branch: made on **`feat/admin-tasks-register`** (an earlier note wrongly said
`feat/walk-in-job-management`), where `components/walk-in/` is already present.

### 2026-08-12 — guide table baseline

The guide table (§2) was first reviewed that day; `support-ticket-followup-fix`,
`task-cancel-lifecycle-guards` and `worker-doc-approved-delete-guard` were assumed, not re-verified.

---

## 5. Guide bugs to report upstream

Per precedence (**live response > guide > README/guidance**), a guide bug is an issue on
[esharqhq/Germany-ERP](https://github.com/esharqhq/Germany-ERP/issues), never a local workaround. File
**one issue per guide**, not one per line, and ask before filing — it is outward-facing. Once filed,
record it in `BACKEND-ASKS.md` and delete the row here. ⚑ = changes client behaviour; file those first.

| Guide | Bug (at `origin/main` `692bd26`) |
|---|---|
| ⚑ `CHANGELOG.md` | The 2026-08-28 entry (`Blocked` → `Lapsed`) has **no `Kind:` and no `affects:` line** — any `affects:` filter (ours included) misses a breaking change. |
| ⚑ `task-cancel-lifecycle-guards.md` | The 3-hour cancel rule (§1, §9) is contradicted by **"1h"** in four places (§1 UI implications, §3 note, §7 `too_close_to_start`, §7 guard-order). §4/§5 still "recompute/re-render the booking's status" — a booking has no status. |
| ⚑ `f-01-a-broadcast-core.md` | §5.1b presign route `/api/file-uploads/presign`; five other guides and the app use `/api/files/presign`. Also "five admin routes" lists six; §5.2 key lists omit `namedCount`. |
| ⚑ `f-05-c-worker-agency-link.md` | Never names the admin permissions (`agency_link:read_any` / `manage_any`) or MODERATOR read-only; only `guidance.md` row 18 does. |
| ⚑ `guidance.md` | Row **18 "Agency links screen"** is admin content filed under **§2 Owner app** (line 89). §6 item still says `Active`/`Review`. Owner export 16 (rows 11-13) vs 18 (§6). Row 13(b) says `PUT /api/profile` gained location fields; removed 08-18. Lines 322-323 "no agency-facing screen" vs F-05b. Header "Last reviewed 2026-08-19". §7 doesn't point to `index/controllers/admin.md` for the audit `?action=` trap. |
| `f-02c-property-rework.md` | `bossOwnerName` on `PropertyDto` exists only in `index/dtos/properties.md`; the guide shows `bossOwnerUserId` only. §1/§11 still call F-02a·1 and F-02b·6 outstanding. |
| `task-lifecycle.md` | §0d says photo endpoints still work on a finished day; §0e says three evidence doors refuse `task_media_locked` unless PENDING/CHECKED_IN. §0d supervisor refusal lists DONE/CANCELLED; source also refuses `Rejected` (`TaskService.cs:3854-3857`). |
| `notification-bell.md` | Type counts disagree (83 / 69 / 61 / "11 values" / 15 destinations); §8 table has 14 rows and lacks `Broadcast`; types 62–78 never listed. |
| `f-04b-worker-availability.md` | §8 "nothing compares a schedule against a task at any door" vs its own summary/§8.1 and CHANGELOG 09-16 (it gates). §3 `isSet: false` "every existing worker" is unreachable per §1/§9. |
| `f-04a-worker-location.md` / `profession-fnd1-retrofit.md` / `fnd-3-table-query.md` | Worker export column count: 17 (f-04a summary, profession §8) / 18 (f-04a §8.3, guidance) / "still 18" next to a 20-column list (fnd-3 §6.2) / 20 (CHANGELOG 09-07). |
| `register-merge.md` | §9 "availability and location are recorded, not enforced" — false since 09-16 and 09-23 ·9b, though it is in the 09-16 entry's `Guides:`. |
| `profession-fnd1-retrofit.md` | Summary, §2, §8, §9 say no door assigns a skill; §1 and `f-06-a` say F-06a does. `BACKEND-ASKS.md` #36 cites §9 only. |
| `f-06-a-skills-request.md` | §4.3 "send `publicUrl`, not `storageKey`" vs its §11 (either) and `contract-lifecycle` §7.1 (the reverse). "Three decision verbs" vs four; "three refusals" lists four. |
| `f-05-0-agency-user-type.md` | §7 "only two agency permission codes" vs its own table of three (170001/2/7). §1 "None of that exists yet" contradicts the sentence before it. |
| `f-05-a-application-review.md` | §7.3 says link `existingAgencyId`, but no guide defines an agency detail screen to link to. |
| `f-02b-6-default-owner-walk-in-orders.md` | §4.5 "18 columns" lists 16; §3.3 "four" lists five; §3.4 "no new codes" vs six new on 09-23. |
| `f-02a-1-admin-task-list-filters.md` | §4 omitted status = "all five" vs `?status=Rejected` binding; §13 "no task guide yet" and cites `docs/mind/`; §5 defers `TaskItemDto` to `index/`. |
| `f-06-c-checkin-proof.md` | §3.1 example `"status": "Active"` (renamed 09-17); §4.2/§10 "cancel and re-file is the only correction" vs clone (09-24). |
| `fnd-1-configurable-lookups.md` | §1/§3 "every endpoint requires `[Authorize]`" vs §5 (public); §9 "no consumer endpoint" vs §10; §9.1 lists removed `PUT /api/profile`; §10 `OFFICE` exception vs `f-06-c` §9 (declined). **Added 2026-12-09 (WP15):** §6 names the `PUT /api/countries/{id}` body without its fields (`nameDe?`, `nameEn?`, `currencyCode?` = 3, `isActive?` — from swagger); no word on which roles hold `country:*`/`city:*` (SUPER_ADMIN only, per the seeder); `CreateCountryDto.code` checked for length only — letters? ; an edit with a blank name is stored blank (as `G_LookupUpdateAcceptsBlankName`); §8 lists no refusal for a bad `currencyCode` on edit (it is problem-details); whether `code_exists`/`name_exists` count deactivated rows is unstated. |
| `fnd-3-table-query.md` | §5.1 note 2 `?status=Blocked` "does not return the walk-in" vs a 400; §6.1 omits `agencyId`/`agencySource`; §5.2 "grown four times" lists five. |
| `f-02-4-owner-table-filters.md` | "Six" sort values / "six query params" above lists of seven. |
| `f-02b-7-admin-owner-edit.md` | §3/§7 omit the `countryId`/`cityId` fields and three codes `owner-location-model` adds to the same route; `related:` lacks it. |
| `onboarding-and-active-gate.md` | §14.4 "no admin correction endpoint" vs `f-02b-7`; §13.1 3-char minimum ambiguous for the owner per-doc route. |
| `f-03-1-structured-document-data.md` / `contract-lifecycle.md` | §11 / §9.4 tables split by an inline paragraph, so the rows after it don't render. |

**Corrected upstream since this table was written (CHANGELOG 10-09 → 10-26, not re-verified line by line):**
the cancel "1h" lines (10-09), `f-01-a` presign route, route count and `namedCount` (10-09, 10-11), the
`notification-bell` counts and missing kinds 62–78 (10-10), `register-merge` §9 and the worker export count in
`f-04a`/`fnd-3` (10-09, 10-21), `profession-fnd1-retrofit` "no door assigns a skill" (10-10), `f-05-0` "two
permission codes" (10-26), `f-02a-1` `Rejected` (10-11), `f-06-c` `"status": "Active"` (10-13), `task-lifecycle`
§0d photos (10-09), `f-02b-6` §3.4 catalog (10-09). **Re-read each row's section before filing; delete the rows
that are gone.**

**Revision dates that did not move (from 2026-08-30).** Four guides took breaking changes without a
`revision:` bump. As of 2026-09-25 all four have moved (`fnd-3` 09-18, `onboarding` 09-24, `f-04b` 09-16,
`f-05-b` 09-20). Likely closed — **do not file** unless a specific guide is re-verified as still stale.

---

## 6. Findings in this repo

### 6.1 `lib/http/on-forbidden.ts` does not exist (found 2026-09-08)

Five doc comments assert a shared behaviour that is not in this repo: that any API `403` triggers an
immediate refetch of the current admin's permissions, in `lib/http/on-forbidden.ts`.

- `hooks/use-owners.ts:33`, `:51`, `:69`
- `hooks/use-contracts.ts:42`
- `hooks/use-current-permissions.ts:45`

There is no such file (`lib/http/` holds `api-error.ts`, `auth-endpoint.ts`, `client.ts`, `files.ts`,
`idempotency.ts`, plus tests), `git log -- lib/http/on-forbidden.ts` returns nothing — it was **never**
committed — and no interceptor does a 403-keyed invalidate (`lib/http/client.ts` has no `403` branch).

**Why it matters more than a stale comment.** Two sites use it to justify a *design decision*:
supporting reads are gated on their permission "because an API 403 also forces a permission refetch", i.e.
to avoid a cost nothing incurs. The gating is still right on its own merits, but the stated reason is
fictional. Not fixed on purpose: "write the interceptor" vs "delete the claim" is a design call.
⚠ Do not cite this file in a review or a spec.

### 6.2 Backend paths in code comments (fixed 2026-09-25)

Comments cited the backend as `../Backend/...` or `Backend/...` — a checkout path that does not exist on
this machine. Swept to path-independent citations: a guide by file name, an index file by its
backend-relative path. The plans and specs under `docs/superpowers/` still carry the old form; they are
historical and were left alone.

### 6.3 Stale comments found by the 2026-09-25 audit

Fix alongside the package that touches the file: `lib/tasks/dispatch-row.ts:8` (retired 3 h alert, WP1);
`hooks/use-subject-tickets.ts:26-30` (WP13);
`lib/types/owner.types.ts:85` (WP14); `settings/audit/page.tsx` "casing" rationale (WP4);
`lib/types/contract.types.ts:87` "else 500".

### 6.4 Left open by WP15 (2026-12-09) — ✅ closed 2026-12-11 ([§4](#2026-12-11--wp15-follow-ups-settings-link-location-filters-review-minors))

- ✅ **The sidebar's Settings entry** knew five grants, so a role holding only lookup grants had no Settings link.
  One list (`lib/settings/settings-pages.ts`) now drives the sub-nav, the entry's `anyOf` and General's fallback.
- ✅ **Location filters** (Owners, Workers, Agency requests) list deactivated countries and cities after the active
  ones, marked "(inactive)".
- ✅ **Lookup audit labels:** `PropertyCategoryCreated/Updated`, `ProfessionCreated/Updated`.
- **A stale `node_modules` breaks `tsc` and `build`** (kept as a note). The lockfile pins Next 16.4.5 (`a1e162b`,
  a security advisory). A checkout still on 16.2.9 fails on `next.config.ts` `experimental.agentUpgrade`. Fix:
  `npm ci`.
- ✅ **Review minors:** after a refusal the lists it names are refetched; a name is never shown twice; the actions
  cell reads `–` without the grant; the misplaced comment has moved. The fifth: after `country_not_found` the
  refetch turns the page to its not-found state, which unmounts the open dialog and its message (unreachable today:
  a country cannot be deleted). Deferred, with the other review minors of 2026-12-11 below.
- **Review minors of 2026-12-11, deferred:** the phone row-cards end in a lone `–` for an admin without `:update`;
  `ActionsOrDash` repeats `<Can fallback>`; the sub-nav icons live in a map beside the shared list, not in it;
  General fires `useSettings()` (two 403s) before redirecting an admin without `system:settings:read`; a country
  404 refetches every city list; "Reload the list" copy now describes what the screen does itself.

### 6.5 Correcting an owner's city does not move their properties (2026-12-11)

Workers see a job by the **property's** city (F-07 ·9b). Each property got its owner's city at creation, or the
09-23 backfill's guess, and keeps it: an owner correction never moves it (`owner-location-model` R10). So after
fixing a wrong owner city, the properties most likely still carry the wrong one, and workers in the right city
still do not see those jobs. Today the Location hint says only "their properties keep their own location". A
follow-up could list the owner's properties whose city differs after a save, with a link to each edit dialog.
