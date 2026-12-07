# LAN Club

LAN Club is a full-stack booking demo for a fictional gaming lounge. Pick an upcoming one-hour session, choose a station on the floor map, and reserve one PC or two adjacent PCs. Your browser keeps the reservation code so you can cancel from the same browser.

## Run locally

Requires Node.js 24 or later.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. Node serves the built React app and the REST API on the same origin. The app creates its SQLite database in `data/`.

For development, run `npm run dev:api` in one terminal and `npm run dev` in another. Open the URL printed by Vite. Its development server forwards `/api` requests to the Node API on port 3000.

Run the API integration test with `npm test`.

## Project structure

- `client/src/features/booking/` contains the JSX booking page, floor map, form, reservations list, CSS, and REST client.
- `server.mjs` serves the production frontend and handles the REST endpoints and reservation persistence.
- `test/` verifies the overlapping booking and cancellation flow against the real HTTP API.

## Try the booking conflict

Open the same session in a normal and a private browser window. Select the same pair in both before confirming. Confirm in one window, then try in the other. The second request gets a conflict and refreshes the map. Cancel from the first window and the seats can be booked again.

The database enforces a unique claim per station and session. A transaction writes both seats together and rolls back if either is taken. Cancellation releases all seats attached to the reservation in one operation.

The React migration retains the prototype's SQLite database. MongoDB, account sign-in, staff maintenance blocks and timed waitlist offers are future milestones.
