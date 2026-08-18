# Group Trip

An all-in-one group trip planner for iOS and Android. A host creates a trip and invites the group; everyone can chat, propose and vote on itinerary plans, run polls, split expenses (with receipt photos), and settle up via Venmo/PayPal deep links.

Built with **Expo (React Native, TypeScript)** and **Firebase** (Auth, Firestore, Storage). No custom server — Firestore security rules are the backend authorization layer.

## Features

- **Accounts** — email/password, Google, and Apple sign-in
- **Trips & invites** — host creates a trip, shares an 8-character invite code / `grouptrip://join/CODE` deep link; codes can be regenerated to lock out new joins
- **Group chat** — realtime, paginated
- **Itinerary** — anyone proposes plans, everyone votes 👍/👎, the host confirms
- **Polls** — general-purpose single-choice polls with live tallies
- **Expenses** — equal or exact splits (integer cents, never floats), receipt photos, Splitwise-style net balances, "fewest payments" settle-up suggestions, Venmo/PayPal deep links pre-filled with the amount, settlements recorded in-app

## Getting started

```bash
npm install
cp .env.example .env   # fill in Firebase web app config
npx expo start         # then scan the QR with Expo Go
```

### Firebase setup (one-time)

1. Create a Firebase project at https://console.firebase.google.com
2. Enable **Authentication** (Email/Password; optionally Google + Apple), **Cloud Firestore**, and **Storage** (Storage requires the Blaze plan — free-tier quotas still apply)
3. Add a **Web app** in project settings and copy the config values into `.env`
4. Deploy rules and indexes:
   ```bash
   npx firebase login
   npx firebase use --add   # pick your project
   npx firebase deploy --only firestore,storage
   ```

### Google/Apple sign-in

- Google: create OAuth client IDs (web, iOS, Android) in Google Cloud Console and add them to `.env`. The button hides itself until configured.
- Apple: works only in a dev build (`eas build --profile development`), not Expo Go. Required for App Store release since Google sign-in is offered.

## Scripts

| Command | What it does |
|---|---|
| `npm test` | Unit tests (expense math etc.) |
| `npm run test:rules` | Firestore security-rules tests against the emulator (needs Java) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run emulators` | Start Firebase emulators (set `EXPO_PUBLIC_USE_EMULATORS=1` in `.env` to point the app at them) |

## Architecture notes

- `src/app/` — Expo Router routes: `(auth)` group, `(app)` group, per-trip tabs under `trips/[tripId]/`
- `src/services/` — all Firestore/Storage/Auth calls; screens never import `firebase/*` directly (except live doc subscriptions)
- `src/lib/balances.ts` — pure expense math: splits, net balances, greedy debt simplification (≤ n−1 transactions)
- `firebase/firestore.rules` — the entire authorization model; **every rules change must keep `npm run test:rules` green**
- Money is always integer cents. Votes are map fields on the poll/itinerary doc keyed by uid; rules ensure members can only write their own key.
- Members are tombstoned (`leftAt`) instead of deleted so departed members' names survive in expense history.

## Builds & OTA updates

```bash
npx eas build --profile development --platform all   # dev clients
npx eas build --profile preview --platform all       # TestFlight / Play internal
npx eas update --channel preview                     # OTA update JS without a store review
```
