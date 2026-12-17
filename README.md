# My Lineup

The MyLineup pilot ([mylineup-web](https://github.com/jakelevine123/mylineup), `/mobile`) rebuilt as an Expo / React Native app for iOS, Android and web.

- **Discover**: search pilot pools by place, date and distance. Includes daily deals and a world directory of surf pools.
- **Sessions**: a day-by-day schedule per pool, with spots left, prices and deals. DSRT Surf sessions are split into left and right sides.
- **Wave details**: each session plays the operator's video. PSSC videos come from YouTube, DSRT's from its own clips, and DSRT lefts are mirrored from its original right-hand footage.
- **Compare**: tick up to 3 sessions to compare them side by side, with video and key facts.
- **Booking**: payment by Stripe PaymentSheet, then a booking with the pool in FareHarbor. DSRT Surf books on its own calendar, so it opens their site.
- **Favorites**: save sessions (♡) and pools (heart on the pool card).
- **My Lineup**: Upcoming, Past and Saved tabs. You can log past surfs and attach a Flowstate or Surfeye clip link. "Find your clips" opens Flowstate for Palm Springs Surf Club and Revel, and Surfeye for DSRT.
- **Account**: profile, rewards balance, surf stats and sharing.

The schedule is sample data generated on the device, as in the web pilot. Favorites, logs and bookings are saved on the device with AsyncStorage.

## Run the app

```bash
npm install
npx expo start          # press i / a / w for iOS, Android or web
```

Stripe's native module isn't in Expo Go, so card payments on a phone need a development build: `npx expo run:ios`, `npx expo run:android` or `npx eas-cli@latest build --profile development`. Everything else runs in Expo Go.

## Booking server (Stripe + FareHarbor)

Keys for Stripe and FareHarbor must stay off the device, so booking goes through a small Express server in `server/`.

```bash
cp .env.example .env    # then fill it in
npm run server          # http://localhost:8787
```

| Configured | Result |
| --- | --- |
| `EXPO_PUBLIC_API_URL` empty | The app does a demo checkout on the device and adds the booking to My Lineup. Nothing is charged. |
| Server running with no keys | Demo mode, served by the server. |
| Stripe **and** FareHarbor keys | Live: the server finds the FareHarbor availability matching the session's start time and checks the party can book. It charges the FareHarbor price through a Stripe PaymentIntent, then creates the FareHarbor booking. If FareHarbor rejects the booking, it refunds the payment. |
| Only one of the two | The server refuses bookings (503). |

`FAREHARBOR_POOLS` maps each pool to its FareHarbor company shortname and item pks. Items are looked up by wave profile id, DSRT setting id, level, then `default`. For phones, set `EXPO_PUBLIC_API_URL` to an address the phone can reach, such as your machine's LAN IP.

Before going live:
- The FareHarbor client in `server/fareharbor.ts` follows External API v1 (availabilities by date, availability detail, `bookings/validate`, `bookings`). Check it against the docs FareHarbor gives you, ideally on `demo.fareharbor.com`.
- Checkouts are held in memory, so they need a durable store before real payments.
- If FareHarbor times out or returns a 5xx after payment, the booking may or may not exist. The server does not refund or retry automatically. It marks the checkout `needs_review` and logs it, and someone has to reconcile it in FareHarbor and Stripe. FareHarbor's API reference should say whether it accepts an idempotency key for bookings; if it does, send the checkout id with it.
- Redeeming reward points is turned off on the server until it can be honored at the pool.

## Tests

```bash
npm test                # Jest: app (jest-expo) + server (node)
npx tsc --noEmit
npx expo lint
```

- `src/lib/__tests__`: schedule engine, DSRT sides, pricing and mirroring, catalog, lineup phases, log and contact validation.
- `src/state/__tests__`: the compare limit of 3, favorites, records and rewards.
- `src/services/__tests__`: the booking client in demo, Stripe-paid and cancelled cases, plus server errors.
- `src/__tests__/flows.test.tsx`: the real `src/app` routes through `expo-router/testing-library`. Covers Discover; comparing 3 waves with a 4th blocked; favoriting a session and a pool; wave video and demo booking into My Lineup; picking a DSRT side with the mirrored preview; logging a surf with a Flowstate link.
- `server/__tests__`: demo flow, validation, misconfiguration, and the live Stripe + FareHarbor flow with fakes: price, charge, 402 before payment, refund when FareHarbor fails, no charge without a slot.

## Differences from the web pilot

- The 3D globe is replaced by a searchable list of the same 69 pools.
- ChatGPT sign-in isn't included. Account data stays on the device.
- DSRT Surf's session clips are on Surfeye (`dsrtsurf.surfeye.video`), not Flowstate.
