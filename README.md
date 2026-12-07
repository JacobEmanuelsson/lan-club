# LAN Club

LAN Club is a full-stack booking demo for a fictional gaming lounge. Pick an upcoming one-hour session, choose a station on the floor map, and reserve one PC or two adjacent PCs. Your browser keeps the reservation code so you can cancel from the same browser.

## Run locally

Requires Node.js 24 or later. No dependency installation is needed.

```sh
node server.mjs
```

Open http://localhost:3000. Run the tests with `node --test`. The app creates its SQLite database in `data/`.

## Try the booking conflict

Open the same session in a normal and a private browser window. Select the same pair in both before confirming. Confirm in one window, then try in the other. The second request gets a conflict and refreshes the map. Cancel from the first window and the seats can be booked again.

The database enforces a unique claim per station and session. A transaction writes both seats together and rolls back if either is taken. Cancellation releases all seats attached to the reservation in one operation.

## Foundation

The UI uses HTML, CSS and JavaScript. Node serves the UI and JSON API, while SQLite persists seat claims. The server validates booking times and adjacency independently of the UI. Session times are displayed in the browser's timezone.

This is a local demo with cancellation codes stored in the browser. Account sign-in, staff maintenance blocks and timed waitlist offers are future milestones.
