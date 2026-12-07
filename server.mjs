import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const layout = [
  { name: 'Duo Row', seats: ['D01', 'D02', 'D03', 'D04'] },
  { name: 'Squad Bay', seats: ['S01', 'S02', 'S03', 'S04', 'S05', 'S06'] },
  { name: 'Arena Row', seats: ['A01', 'A02', 'A03', 'A04', 'A05', 'A06'] },
];
const hour = 3600000;
const assetTypes = new Map([
  ['js', 'text/javascript'],
  ['css', 'text/css'],
]);
const frontend = new URL('./client/dist/', import.meta.url);

function error(status, message) {
  return Object.assign(new Error(message), { status });
}

function validSlot(slot) {
  const now = Date.now();
  return Number.isSafeInteger(slot) && slot % hour === 0 && slot > now && slot <= now + 7 * 24 * hour;
}

function validSeats(seats) {
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > 2) return false;
  return layout.some(({ seats: row }) => {
    const first = row.indexOf(seats[0]);
    const second = row.indexOf(seats[1]);
    return first >= 0 && (seats.length === 1 || (second >= 0 && Math.abs(first - second) === 1));
  });
}

async function parseBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw error(415, 'Send an application/json body.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw error(413, 'Request is too large.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString());
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error();
    return value;
  } catch {
    throw error(400, 'Send a valid JSON object.');
  }
}

export function createApp(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      slot INTEGER NOT NULL,
      UNIQUE (id, slot)
    );
    CREATE TABLE IF NOT EXISTS reserved_seats (
      slot INTEGER NOT NULL,
      seat TEXT NOT NULL,
      reservation_id TEXT NOT NULL,
      PRIMARY KEY (slot, seat),
      FOREIGN KEY (reservation_id, slot) REFERENCES reservations(id, slot) ON DELETE CASCADE
    );
  `);
  const availability = db.prepare('SELECT seat FROM reserved_seats WHERE slot = ? ORDER BY seat');
  const reserve = db.prepare('INSERT INTO reservations (id, slot) VALUES (?, ?)');
  const claim = db.prepare('INSERT INTO reserved_seats (slot, seat, reservation_id) VALUES (?, ?, ?)');
  const cancel = db.prepare('DELETE FROM reservations WHERE id = ? AND slot > ?');

  const server = createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET') {
        const asset = /^\/assets\/[\w-]+\.(js|css)$/.exec(url.pathname);
        if (url.pathname === '/' || asset) {
          const file = new URL(asset ? url.pathname.slice(1) : 'index.html', frontend);
          if (!existsSync(file)) {
            if (asset) throw error(404, 'Asset not found.');
            throw error(503, 'Frontend build missing. Run npm run build or use the Vite dev server.');
          }
          res.writeHead(200, {
            'Content-Type': (asset ? assetTypes.get(asset[1]) : 'text/html') + '; charset=utf-8',
          });
          return res.end(readFileSync(file));
        }
      }
      if (req.method === 'GET' && url.pathname === '/api/floor') {
        const slot = Number(url.searchParams.get('slot'));
        if (!validSlot(slot)) throw error(400, 'Choose an upcoming one-hour session.');
        return reply(200, { layout, reserved: availability.all(slot).map(({ seat }) => seat) });
      }
      if (req.method === 'POST' && url.pathname === '/api/reservations') {
        const { slot, seats } = await parseBody(req);
        if (!validSlot(slot)) throw error(400, 'Choose an upcoming one-hour session.');
        if (!validSeats(seats)) throw error(400, 'Choose one seat or two adjacent seats in the same row.');
        const id = randomUUID();
        db.exec('BEGIN IMMEDIATE');
        try {
          reserve.run(id, slot);
          for (const seat of seats) claim.run(slot, seat, id);
          db.exec('COMMIT');
        } catch (cause) {
          db.exec('ROLLBACK');
          if (cause.errcode === 1555) throw error(409, 'One of those seats was just booked. Choose again.');
          throw cause;
        }
        return reply(201, { id, slot, seats });
      }
      if (req.method === 'DELETE' && url.pathname === '/api/reservations') {
        const { id } = await parseBody(req);
        if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw error(400, 'Invalid reservation code.');
        if (!cancel.run(id, Date.now()).changes) throw error(404, 'That upcoming reservation could not be found.');
        return reply(200, { cancelled: true });
      }
      return reply(404, { error: 'Page not found.' });
    } catch (cause) {
      if (!cause.status) console.error(cause);
      if (!res.headersSent) reply(cause.status || 500, { error: cause.status ? cause.message : 'Something went wrong.' });
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const data = new URL('./data/', import.meta.url);
  mkdirSync(data, { recursive: true });
  const port = Number(process.env.PORT ?? 3000);
  createApp(fileURLToPath(new URL('lan-club.sqlite', data))).listen(port, '127.0.0.1', () => {
    console.log('LAN Club running at http://localhost:' + port);
  });
}
