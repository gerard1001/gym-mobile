# GymPin mobile app

One app for **gym members** and **gym staff**, built on the same REST API as the web app
(`../frontend`) and the backend (`../backend`). Read this before writing code.

## Run it

```bash
npm install
cp .env.example .env.local   # EXPO_PUBLIC_API_URL=http://localhost:4000/api for a local backend
npm start                    # Expo Go: scan the QR from inside Expo Go, or press i / a for a simulator
npm run typecheck
npm run sync-shared          # re-copy ../backend/src/shared after backend changes
```

Where it opens:
- **`npm start`** (Expo Go): any phone with Expo Go on the same Wi-Fi as this computer, the iOS
  simulator (`i`) or an Android emulator (`a`). No native build needed. Push notifications don't
  work in Expo Go; everything else does.
- **`npm run start:tunnel`**: a phone on another network. Metro goes through a tunnel, but the
  backend doesn't: set `EXPO_PUBLIC_API_URL` to a URL the phone can reach (a deployed or tunnelled
  backend).
- **`npm run start:dev-build`**: the GymPin development build (needed for push). Build it once with
  `npm run android` / `npm run ios` (needs a connected device or emulator; iOS needs Xcode 26.4+)
  or in the cloud with `npx eas-cli@latest build --profile development`.

Code layout: screens in `src/app` (Expo Router), API client / auth / queries in `src/lib`,
UI pieces in `src/components`, theme in `src/theme`, copied backend rules in `src/shared`.

## Languages

English, French and Kinyarwanda (`src/i18n`). Each screen keeps its strings next to its code:

```ts
const S = defineStrings({ en: { title: 'Sign in', left: (n: number) => `${n} left` }, fr: { … }, rw: { … } });
const s = useStrings(S); // s.title, s.left(3)
```

The type forces every language to have every string (same function arguments). Helpers outside
components use `pick(S)`. The device language is used first; members choose under Me, staff under
More, anyone on the welcome screen. Messages written by the server (errors, door messages, field
errors) are English with a `code`: `errorMessage()` translates the codes the app meets (fr/rw) and
shows the server's text otherwise. Door status messages ("Gold: 12 days left") are still English.

The server keeps each person's language (it decides reminders, receipts, pushes, staff emails):
sign-in sends the app's language (`POST /member-auth/verify {language}`); a language picked in the
app is saved with `PATCH /member-auth/me` / `PATCH /auth/me {language}`; when nothing was picked in
the app, the app takes the server's (`MemberMe.language`, `MeResponse.user.language`). The backend
also speaks Swahili (`sw`); the app screens don't yet. **The French and Kinyarwanda texts need a
native speaker's review.**

## What matters most

The users are Rwandan gym members and front-desk staff on mid-range Android phones, often on
slow or patchy data. The UI should look good, but **ease of use comes first**: someone opening
the app for the first time must find the important thing (am I paid up, when do I expire,
my check-in code, who is at the door) in one glance, without being taught.

- Put the most important thing on the first screen, large. No hunting.
- Bottom tab bar, **4 tabs at most** per mode. No hidden drawers for main features.
- Big tap targets (48 dp minimum), short words, icons with labels (never icon-only).
- Every list has an empty state that says what to do next; every error says what to do next.
- Works on a small Android (360 × 640) first; test there before a large iPhone.
- Fast on bad networks: show cached data right away, refresh in the background.
- Plain language. Money is always RWF, no decimals ("15,000 RWF"). Dates like "12 Dec 2026".

## Stack

- **Expo** (React Native, TypeScript), **Expo Router** (file-based screens), EAS Build for
  installable builds. Develop with Expo Go / a dev build on a real phone.
- Data: **TanStack Query** (cache, retries, offline persistence). The web uses RTK Query; either
  is fine, so pick one and stick to it. Forms: react-hook-form + zod.
- Shared rules: copy `../backend/src/shared` into `src/shared` (Zod schemas, enums, permissions,
  money/date/phone helpers, **response types in `responses.ts`**). Don't redefine types by hand.
- Secure storage for tokens: `expo-secure-store` (never AsyncStorage for tokens).
- Camera / QR scanning: `expo-camera`. Push notifications: `expo-notifications` (see "Push
  notifications" for the backend contract).
- Animations kept light: Reanimated only where it helps understanding (cards, sheets).
- Theme: same colours as the web (Teal & Tangerine, `../frontend/src/styles/palettes.css`):
  `brand` (deep teal, structure, primary buttons), `pop` (tangerine, a **fill** for highlights,
  never text on white), `neutral` greys. Export them as a JS theme; support dark mode.

## Talking to the API

- Base URL from config (`EXPO_PUBLIC_API_URL`). In dev, a localhost / LAN address is swapped for
  the address the phone loaded the app from (Metro's host), so a changing Wi-Fi IP needs no edit.
- Always send `X-Client: mobile`. Sign-in answers then include `token`; store it in SecureStore
  and send `Authorization: Bearer <token>` on every request. Requests without a Bearer token
  (sign-in, code requests) need `X-Requested-With` (CSRF guard); the API client always sends it.
- Errors are `{ code, message, fieldErrors?, ...extra }`. Switch on `code`, show `message`.
- Lists are `{ items, total, page, pageSize }`.
- `POST /payments` needs an `Idempotency-Key` header (one per user action).
- Uploads are multipart with field `file`.

### Member mode (phone + code, no password)

1. `POST /member-auth/code {phone, channel: 'SMS'|'WHATSAPP'}` → `MemberCodeSent`
   (`sentTo` masked, `expiresAt`, `resendAfterSeconds`). Same answer for any number.
   429 `CODE_RECENTLY_SENT` (`retryAfterSeconds`) / `TOO_MANY_CODES`.
2. `POST /member-auth/verify {phone, code, deviceName, platform: 'ios'|'android'}` → `MemberLogin`
   (`token` `gpm_…`, `memberships[]`, `selectedMemberId`). Errors: `CODE_WRONG` (`attemptsLeft`),
   `CODE_EXPIRED`, `NO_MEMBERSHIP`. Sessions last 180 days.
3. A phone can be a member at several gyms: if there is no `selectedMemberId`, show a gym picker,
   then `POST /member-auth/select {memberId}`. Switching gym later uses the same call.
4. All `/portal/*` endpoints work with the member token (optional `X-Member-Id` to pick the gym):
   `GET /portal/me` (status, plan, days left, payments), `/portal/calendar`, `/portal/plans`,
   `POST /portal/preview`, `POST /portal/claims` ("I paid": there is no MoMo API, so the member
   sends payer phone/name and time and staff confirm), `/portal/events` (+ `signup`/`cancel`),
   `/portal/posts`.
5. `GET /member-auth/me`, `GET /member-auth/sessions` (devices, sign one out with
   `DELETE /member-auth/sessions/:id`), `POST /member-auth/logout`.
   401 `MEMBER_UNAUTHENTICATED` → back to sign-in; 403 `MEMBER_REQUIRED` → gym picker.

Codes in dev: the backend prints `[dev only] login code for …` in its log, but it **also sends a
real SMS/WhatsApp** to member numbers. Only test with the owner's own test numbers, and ask
before requesting codes.

Member tabs (suggestion): **Home** (status card: Active/Expiring/Expired, days left, valid until,
plan, "Pay / renew" button) · **Card** (QR for check-in, full brightness, works offline) ·
**Gym** (calendar, classes, events, posts) · **Me** (payments, devices, gyms, language, log out).

### Staff mode (email + password)

- `POST /auth/login {email, password}` with `X-Client: mobile` → `token`, `tenantId`.
  `GET /auth/me` → role, `permissions[]`, `gyms[]`; `POST /auth/switch-tenant` to change gym.
  Hide what the role can't do (permission names are in `src/shared`).
- Door: `POST /attendance/check-in {qr}` or `{memberId}` (scan with the camera), always 200 with
  outcome `CHECKED_IN` / `ALREADY_IN` / `REFUSED` (+ reason). Show the result huge and coloured,
  with the member's photo and name, then go straight back to scanning.
  `GET /attendance/now` (who is in).
- `GET /search?q=` (fuzzy: typos, word order, accents) for finding a member in one box.
- Members, record a payment (`POST /payments` + `Idempotency-Key`), payment claims to confirm
  (`/payment-claims`), quick registration, `GET /attention` (what needs action today).
- Live updates: `GET /events` (SSE).

Staff tabs (suggestion): **Door** (scanner + search) · **Members** · **Money** (record payment,
claims to confirm) · **More**.

On launch: no token → a welcome screen with two big choices, "I'm a member" and "I work at a gym".
Remember the choice.

## Push notifications (backend ready)

- Register after sign-in, and again whenever the Expo token changes. The token must be an Expo
  push token `ExponentPushToken[…]` (from `Notifications.getExpoPushTokenAsync({ projectId })`);
  anything else → 400 `VALIDATION_FAILED`.
  - Member: `POST /member-auth/push-device {token, platform: 'ios'|'android'}` (member token)
    → `PushDeviceRegistered {id, platform, createdAt}`.
  - Staff: `POST /auth/push-device {token, platform}` (staff token).
  - Stop: `DELETE` the same path (optional body `{token}`). Sign-out / device revoke stops pushes
    automatically (the device is tied to the session). Registering the same token again moves it
    to the new session.
- Android: create a notification channel with id `"default"` (backend sends `channelId: 'default'`,
  sound `default`, priority high).
- Payload: title = gym name (staff: e.g. "Aline Uwase says they paid"), body = message text,
  `data` = `PushData {kind, tenantId, memberId?, messageId?, claimId?}`.
  - Member kinds: `reminder.*` (expiring, expired, …), `claim.confirmed` / `claim.rejected`, etc.
    Use `tenantId`/`memberId` to switch gym (`X-Member-Id`), then open Home or the inbox.
  - Staff kind: `claim.new` (`claimId`) → open "payments to confirm"
    (`GET /payment-claims/:id`; confirming needs `payments.record`).
- Behaviour: when a member is signed in on the app, the gym's automatic messages go as a push
  (free) instead of WhatsApp/SMS; if the push can't be delivered, WhatsApp/SMS goes out instead.
  Gyms can turn this off (`tenant.pushFirst`).
- Inbox: `GET /portal/messages` → `PortalMessage[] {id, channel: 'PUSH'|'WHATSAPP'|'SMS', kind,
  body, sentAt, createdAt}`, last 90 days, newest first. Show as "Messages" under Me (or a bell
  on Home).
- Types: `PushDeviceRegistered`, `PushData`, `PortalMessage` in `src/shared/responses.ts`;
  `pushDeviceSchema` in `src/shared/schemas.ts`.
- Dev: the backend really sends through Expo, so a real device token gets real notifications.

## Offline membership card (backend ready)

A QR code that changes every 30 s and is made on the phone, with no network.

1. Online: `GET /member-auth/cards` (member Bearer) → `MemberCards {serverTime, format: 'GPA1',
   stepSeconds: 30, macLength: 16, validUntil, cards: (MemberMembership & {prefix, secret})[]}`,
   one card per gym. Store the whole response in **SecureStore** (secrets are per-device
   credentials) plus `offsetMs = Date.parse(serverTime) - Date.now()` at fetch time. Refetch on app
   open / pull-to-refresh to update the status; the secret only changes with a new sign-in.
2. Offline, every second (or when the step changes):
   ```
   step = Math.floor((Date.now() + offsetMs) / 1000 / stepSeconds)
   mac  = base64url(HMAC-SHA256(base64urlDecode(secret), `${prefix}.${step}`)).slice(0, macLength)  // no padding
   qr   = `${prefix}.${step}.${mac}`
   ```
   Use `@noble/hashes` (hmac + sha256, pure JS, works in Hermes). Reference:
   `../backend/src/member-auth/member-card.ts` and `../backend/test/member-card.test.ts` (`codeFor`).
   Add an app unit test with a fixed secret/prefix/time compared to the backend's output.
3. Door: staff scan → `POST /attendance/check-in {qr}` (or `GET /attendance/status?qr=`). Codes are
   accepted from 2 steps back to 1 ahead (~1 min). Errors: 404 `QR_EXPIRED` (screenshot / phone
   clock far off → "Show your card again"), `QR_INVALID` with a message (device signed out, card
   for another gym, phone number changed → sign in again).

Card screen: big QR on white (error correction M, text is ~85 chars), brightness up
(`expo-brightness`), gym logo + name, member name + number, status pill with "Updated 2 h ago" when
offline, a thin 30 s countdown bar, and a gym switcher when there are several cards.

## Offline door for staff (backend ready)

Types: `DoorList`, `DoorListMember`, `OfflineScanResult`, `OfflineSyncResult` (responses.ts);
`offlineScanSchema`, `offlineSyncSchema` (schemas.ts).

1. Online: `GET /attendance/door-list` (staff Bearer, `attendance.checkin`) → `DoorList {generatedAt,
   today, policies {expired, owing}, members: [{id, memberNumber, fullName, photoUrl, branchId,
   status, allowed, warning, blocked, message, validUntil}], printedCards: [{codeHash, memberId}]}`.
   Refresh when the Door tab opens and every ~15 min while online; keep the last one on disk in the
   app's private storage (it has names). Offline, show "Door list from 08:15" and warn when it is
   from a previous day. Statuses ignore opening hours.
2. Offline scan → find the member locally:
   - App card `GPA1.<a>.<b>.<step>.<mac>`: member id = part index 2, base64url → 16 bytes → uuid
     (8-4-4-4-12 hex). The signature can't be checked on the phone; say "checked when back online".
   - Printed card `GP1-…`: sha256 hex of the exact scanned text → look up in `printedCards`.
   - Or search the door list by name / number.
   Show the cached status big (green allowed / amber warning / red blocked + message); staff tap
   "Let in" or "Turn away". Queue `{id: uuid v4 made on the phone, qr | memberId (exactly one),
   scannedAt: ISO with offset, branchId?, letIn}`.
3. Back online: `POST /attendance/offline-sync {scans}` (1–500 per call) → `{recorded, problems,
   results: [{id, result, message, attendanceId, member}]}`. Drop `RECORDED`, `ALREADY_SYNCED`,
   `DUPLICATE_VISIT` from the queue; list the rest under "Needs a look": `INVALID_CODE` (forged,
   replayed screenshot, signed-out phone), `TOO_OLD` (>72 h or future clock), `NOT_FOUND`,
   `ARCHIVED`. Resending is always safe (keyed by id), so retry on network errors.
   Visits are recorded at `scannedAt` ("… (door offline)"); letting in a blocked member is noted
   as an override.

Decide online vs offline per scan: if `POST /attendance/check-in` fails with a network error, queue
that scan instead of making staff switch modes.

## Coming from the backend (not built yet)

Nothing pending right now.

Ask the backend session for contract changes instead of working around the API.

## Phases

1. ✅ Expo project, theme, API client (token, errors), member sign-in + gym picker + Home.
2. ✅ Member Card (QR) + Gym tab + "I paid" claim. (`npm test` checks the card code against the backend formula.)
3. ✅ Staff sign-in + Door scanner + search, with the offline door (saved door list, scan queue, "Needs a look"). Tabs so far: Door · More.
4. ✅ Push notifications (+ Messages inbox, staff "payment to confirm" screen), offline card (phase 2),
   languages (EN / FR / Kinyarwanda). Push needs an EAS project id: run `npx eas-cli@latest init` once
   (adds `extra.eas.projectId` to app.json) and use a dev build (Expo Go has no push on Android).

## Conventions

- The owner commits; suggest commit messages at the end of each batch of changes.
- Keep `src/shared` in sync with `../backend/src/shared` (copy, don't edit locally).
- The web portal stays the default: members never have to install the app.
