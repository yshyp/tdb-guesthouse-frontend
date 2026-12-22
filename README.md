# TDB Guest House Booking

A room-booking app for a temple board's guest houses. Devotees pick a guest house and a night, choose a room type and book rooms. Built with React 19, TypeScript (strict), Vite and Tailwind CSS against a typed, unreliable in-memory mock API.

## Setup

```bash
npm install
npm run dev        # start the dev server
npm test           # run tests (watch mode); use `npm test -- --run` for one run
npm run typecheck  # TypeScript strict check
npm run build      # typecheck + production build
```

Requires Node 20+.

Failure rate of the mock API (default 20%): `VITE_MOCK_FAILURE_RATE=0 npm run dev` never fails, `VITE_MOCK_FAILURE_RATE=1 npm run dev` always fails (handy for seeing error states).

## Pull requests

| Problem | Branch | PR |
| --- | --- | --- |
| P1 Room list and booking form | `feature/p1-room-list` | [#8](https://github.com/yshyp/tdb-guesthouse-frontend/pull/8) |
| P2 Shareable filters | `feature/p2-shareable-filters` | [#9](https://github.com/yshyp/tdb-guesthouse-frontend/pull/9) |
| P3 Safe submit | `feature/p3-safe-submit` | [#10](https://github.com/yshyp/tdb-guesthouse-frontend/pull/10) |
| P4 My bookings and cancellation | `feature/p4-my-bookings` | [#11](https://github.com/yshyp/tdb-guesthouse-frontend/pull/11) |
| P5 Accessibility and Malayalam | `feature/p5-accessibility` | [#12](https://github.com/yshyp/tdb-guesthouse-frontend/pull/12) |

Each PR has a review comment and a response (a follow-up commit). Earlier drafts of the same work were opened against a `development` branch (#1 to #7) before the workflow was corrected; they were superseded by the PRs above and `main` only contains the PRs above.

## Booking pass and staff check-in (enhancement)

There are no accounts. After booking, each devotee gets a **booking pass**: a code like `KR7-4PM` and a QR code.

- **Delivery:** the code is sent by SMS, and, if an email was given, the pass picture is emailed. The mock cannot really send messages. In `npm run dev` the **Outbox** page shows what would have been sent.
- **Download:** "Download pass image" saves the pass as a PNG (QR, code, guest house, night, check-in time) to keep or print. The phone number is not printed on it.
- **My bookings:** needs the code plus the last 4 digits of the phone. A wrong code and wrong digits get the same answer, and 5 wrong tries lock that code for 30 seconds.
- **Staff** (`/staff`, demo PIN `2468`): find a pass by typing or scanning the code, then check the guest in. A pass works once, for tonight only, and a checked-in booking cannot be cancelled.

## Architecture

```
src/
  api/        types, mockDb (seed + in-memory store), mockApi (5 functions), config (delay/failures)
  features/
    rooms/    selectors, room type list, queries
    booking/  booking form + page, validation, create-booking mutation
    bookings/ my bookings page, row, queries, cancel mutation
  components/ shared Spinner / ErrorMessage / EmptyState, language switch
  lib/        dates (IST), clock (injectable now), errors, idempotency key, query client
  i18n/       en.json, ml.json, setup
  test/       setup and render helpers
```

- **Data fetching: TanStack Query.** Rooms are keyed `['rooms', guestHouseId, date]`, which gives caching, cancellation (`AbortSignal`), and safe optimistic updates. The UI only reads the current key, so a late response for an old selection is never shown.
- **URL is the state for filters** (`?gh=&night=`) via React Router, so links are shareable and Back works.
- **Mock API:** every call waits 200-1500 ms and fails 20% of the time with a `NETWORK` error. Writes can also fail *after* saving (10%), which is why bookings carry an idempotency key. Room checks and decrements happen in one synchronous block, so two requests cannot take the last room.
- **Seed data:** 3 guest houses, 7 nights each, 2-3 room types. Includes sold-out types, a fully booked night, and one guest house whose check-in has already passed tonight.

## How each problem is met

- **P1:** room list with remaining rooms and check-in time; sold-out and check-in-passed types are disabled with a visible reason; form validation (name, 10-digit mobile, rooms between 1 and remaining); remaining drops after booking (8 to 6) and live while typing.
- **P2:** filters in the URL; invalid params fall back to defaults with `replace`; old requests are aborted.
- **P3:** in-flight `useRef` guard, disabled/busy button, and an idempotency key reused across retries of the same details. Form values survive failures.
- **P4:** optimistic cancel with rollback of only the failed booking, `role="alert"` on failure, room inventory restored, no cancel button after check-in (with the reason in text). All dates use `Asia/Kolkata`; tests run with `TZ=America/New_York` to prove it.
- **P5:** English / Malayalam switch (saved, sets `<html lang>`), permanent live regions, focus moved to the confirmation or the first invalid field, landmarks, skip link, fieldset/legend, visible focus ring. The keyboard walkthrough is in PR #12.

## Assumptions

- A "night" is an IST calendar date and check-in times are IST. One booking covers one night.
- The phone number is the only identity (no login): 10-digit Indian mobile starting 6-9.
- At most 10 rooms per booking, and never more than remaining.
- Failed mutations are retried by the user, not automatically. Queries retry once.
- Data lives in memory and resets on reload.
- The Malayalam text is an AI draft and should be reviewed by a Malayalam speaker.
- On Windows, Vitest sometimes fails to start every test file ("failed to find the runner"), most often while `npm run dev` runs from the same folder or just after it stops. The cause is not pinned down; stopping the dev server and running `npm test` again gets past it.
