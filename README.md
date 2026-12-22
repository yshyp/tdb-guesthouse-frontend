# TDB Guest House Booking

A room-booking app for a temple board's guest houses. Devotees pick a guest house and a night, choose a room type and book rooms. Built with React 19, TypeScript (strict), Vite and Tailwind CSS against a typed, unreliable in-memory mock API.

The five assessment problems (P1 to P5) are covered under [How each problem is met](#how-each-problem-is-met). The app also has the enhancements below, each added through its own pull request.

## Enhancements

| Enhancement | PR |
| --- | --- |
| Booking pass, QR code and staff check-in | [#14](https://github.com/yshyp/tdb-guesthouse-frontend/pull/14) |
| Pass sent by SMS and email, and downloadable as a picture | [#14](https://github.com/yshyp/tdb-guesthouse-frontend/pull/14) |
| Clean, lightweight UI redesign | [#15](https://github.com/yshyp/tdb-guesthouse-frontend/pull/15) |
| Guest house and room names in Malayalam, from the API | [#15](https://github.com/yshyp/tdb-guesthouse-frontend/pull/15) |
| Display settings: text size and high contrast | [#15](https://github.com/yshyp/tdb-guesthouse-frontend/pull/15) |
| Live remaining-room count and a − / + rooms stepper | [#8](https://github.com/yshyp/tdb-guesthouse-frontend/pull/8) (with P1) |

### Booking pass and staff check-in

There are no accounts or passwords. After booking, each devotee gets a **booking pass**: a code like `KR7-4PM` and a QR code that holds only the code.

- **My bookings:** needs the code plus the last 4 digits of the phone. A wrong code and wrong digits get the same answer, and 5 wrong tries lock that code for 30 seconds. Each code is locked on its own, so one person's guesses never lock out anyone else.
- **Staff** (`/staff`, demo PIN `2468`): find a pass by typing or scanning the code, then check the guest in. A pass works once, for tonight only, and a checked-in booking cannot be cancelled. The staff session lasts 30 minutes and is kept in memory only.
- **Why:** before this, anyone could view or cancel a booking by typing a phone number. Devotees are often older, on shared phones, and book once a year, so a code they can keep suits them better than an account.

### Pass delivery and pass picture

- **SMS:** the code is always sent to the phone.
- **Email:** if the devotee gives an email address (optional), the pass picture is emailed too.
- **Download:** "Download pass image" saves the pass as a PNG (QR, code, guest house, night, room type, check-in time, guest name) to keep or print. The phone number is left off on purpose.
- **Mock only:** the app has no backend, so nothing is really sent. In `npm run dev`, the **Outbox** page shows what would have been sent. A real system needs a server with an SMS and email provider. A retried booking does not send the pass twice.

### UI redesign

- **Look:** white background, one purple brand colour, light grey borders, clear type and spacing, for a portal a temple board could run.
- **Booking page:** two columns on desktop and one on phones. Room types are full-width cards with price, check-in time and rooms left. Rooms that can't be booked are greyed out with the reason in a soft amber box. The details panel shows a summary and the total (for example ₹1,500 × 2 = ₹3,000).
- **Lightweight:** no images, no web fonts and no UI or icon library. Eight small inline SVG icons. Colours are set in one place (`src/index.css`), and shared styles live in `src/components/ui.ts`.

### Malayalam names from the API

- The API returns guest house and room type names in English and Malayalam (`{ en, ml }`), and the app shows the one for the chosen language.
- Each name is marked with its real language, so a screen reader reads it with the right voice. If a Malayalam name is missing, the English one is shown, marked as English.
- The emailed pass stays in English, because the booking does not record the devotee's language.

### Display settings

A **Display** button in the header opens two settings, which are remembered on the device:

- **Text size:** Normal, Large (125%) or Largest (150%). Text, spacing and layout grow together.
- **High contrast:** darker text, stronger borders and thicker focus outlines.

The panel works by keyboard alone. Escape closes it and returns focus to the button, and it closes when focus moves outside it, so it never covers the focused element (WCAG 2.2, 2.4.11). It fits on screens from 320px wide at every text size, in both languages.

### Live room count and stepper

While choosing how many rooms to book, the room card shows the count going down live (for example "3 rooms left (5 selected by you)"). The rooms field has − and + buttons that change the value by exactly one and stop at the limits.

## Setup

```bash
npm install
npm run dev        # start the dev server
npm test           # run tests (watch mode); use `npm test -- --run` for one run
npm run typecheck  # TypeScript strict check
npm run build      # typecheck + production build
```

Requires Node 22.22+, 24.15+ or 26+ (the `engines` field in `package.json`; Vitest and jsdom need it).

Failure rate of the mock API (default 20%): `VITE_MOCK_FAILURE_RATE=0 npm run dev` never fails, `VITE_MOCK_FAILURE_RATE=1 npm run dev` always fails (handy for seeing error states).

### Docker

```bash
docker build -t tdb-guesthouse .
docker run --rm -p 8080:8080 tdb-guesthouse    # then open http://localhost:8080
```

The image builds the app with Node and serves the static files with nginx, as a non-root user on port 8080. Every app route (`/my-bookings`, `/staff`, links with filters) opens the app, hashed files under `/assets/` are cached for a year, and `index.html` is never cached. For a demo where the mock API never fails, build with `--build-arg VITE_MOCK_FAILURE_RATE=0`. The development-only Outbox page is not in this production build.

### Continuous integration

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every pull request and every push to `main`:

- **Checks:** typecheck, lint, tests and build, on Node 22, 24 and 26.
- **Docker:** builds the image, starts it, and checks that each app route serves the app, that assets are cached, that a missing asset is a 404, and that the security headers are set.

## Pull requests

| Work | Branch | PR |
| --- | --- | --- |
| P1 Room list and booking form | `feature/p1-room-list` | [#8](https://github.com/yshyp/tdb-guesthouse-frontend/pull/8) |
| P2 Shareable filters | `feature/p2-shareable-filters` | [#9](https://github.com/yshyp/tdb-guesthouse-frontend/pull/9) |
| P3 Safe submit | `feature/p3-safe-submit` | [#10](https://github.com/yshyp/tdb-guesthouse-frontend/pull/10) |
| P4 My bookings and cancellation | `feature/p4-my-bookings` | [#11](https://github.com/yshyp/tdb-guesthouse-frontend/pull/11) |
| P5 Accessibility and Malayalam | `feature/p5-accessibility` | [#12](https://github.com/yshyp/tdb-guesthouse-frontend/pull/12) |
| Booking pass and staff check-in | `feature/booking-pass` | [#14](https://github.com/yshyp/tdb-guesthouse-frontend/pull/14) |
| UI redesign and display settings | `feature/ui-redesign` | [#15](https://github.com/yshyp/tdb-guesthouse-frontend/pull/15) |

Each PR has a review comment on a specific line and a response (a follow-up commit). Earlier drafts of the same work were opened against a `development` branch (#1 to #7) before the workflow was corrected; they were superseded by the PRs above and `main` only contains the PRs above.

## Architecture

```
src/
  api/            types, mockDb (seed + in-memory store), mockApi, config (delay/failures, demo staff PIN)
  features/
    rooms/        selectors, room type list, queries
    booking/      booking form + page, validation, create-booking mutation
    bookings/     my bookings page, booking row, pass card, queries, cancel mutation
    staff/        staff sign-in and check-in page
    dev/          outbox page (development only)
  accessibility/  display settings (text size, high contrast) and the Display menu
  components/     shared styles, icons, Spinner / ErrorMessage / EmptyState, language switch
  lib/            dates (IST), clock (injectable now), errors, idempotency key, pass code,
                  QR, pass picture, money (₹), localized names, query client
  i18n/           en.json, ml.json, setup
  test/           setup and render helpers
```

- **Data fetching: TanStack Query.** Rooms are keyed `['rooms', guestHouseId, date]`, which gives caching, cancellation (`AbortSignal`), and safe optimistic updates. The UI only reads the current key, so a late response for an old selection is never shown.
- **URL is the state for filters** (`?gh=&night=`) via React Router, so links are shareable and Back works.
- **Mock API:** every call waits 200-1500 ms and fails 20% of the time with a `NETWORK` error. Writes can also fail *after* saving (10%), which is why bookings carry an idempotency key. Room checks and decrements happen in one synchronous block, so two requests cannot take the last room.
- **Seed data:** 3 guest houses, 7 nights each, 2-3 room types. Includes sold-out types, a fully booked night, and one guest house whose check-in has already passed tonight.

## How each problem is met

- **P1:** room list with remaining rooms and check-in time; sold-out and check-in-passed types are disabled with a visible reason; form validation (name, 10-digit mobile, rooms between 1 and remaining); remaining drops after booking (8 to 6) and live while choosing.
- **P2:** filters in the URL; invalid params fall back to defaults with `replace`; old requests are aborted.
- **P3:** in-flight `useRef` guard, disabled/busy button, and an idempotency key reused across retries of the same details. Form values survive failures.
- **P4:** optimistic cancel with rollback of only the failed booking, `role="alert"` on failure, room inventory restored, no cancel button after check-in (with the reason in text). All dates use `Asia/Kolkata`; tests run with `TZ=America/New_York` to prove it. Since PR #14, a booking is found with its pass code and the last 4 digits of the phone.
- **P5:** English / Malayalam switch (saved, sets `<html lang>`), permanent live regions, focus moved to the confirmation or the first invalid field, landmarks, skip link, fieldset/legend, visible focus ring. The keyboard walkthrough is in PR #12. PR #15 adds Malayalam names from the API and the display settings.

## Assumptions

- A "night" is an IST calendar date and check-in times are IST. One booking covers one night.
- No accounts: a booking is identified by its pass code plus the last 4 digits of the phone. The phone must be a 10-digit Indian mobile starting 6-9.
- At most 10 rooms per booking, and never more than remaining.
- Failed mutations are retried by the user, not automatically. Queries retry once.
- Data lives in memory and resets on reload.
- The total shown is for display only; there is no payment step.
- The Malayalam text, including the guest house and room names, is an AI draft and should be reviewed by a Malayalam speaker.
- On Windows, Vitest sometimes fails to start every test file ("failed to find the runner"), most often while `npm run dev` runs from the same folder or just after it stops. The cause is not pinned down; stopping the dev server and running `npm test` again gets past it.
