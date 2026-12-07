import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../server.mjs';

test('overlapping duo bookings are atomic and cancellation releases both seats', async (t) => {
  const app = createApp(':memory:').listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  await once(app, 'listening');
  const base = 'http://127.0.0.1:' + app.address().port;
  const hour = 3600000;
  const slot = (Math.floor(Date.now() / hour) + 2) * hour;
  const call = (method, body) => fetch(base + '/api/reservations', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const floor = async () => (await (await fetch(base + '/api/floor?slot=' + slot)).json()).reserved;
  assert.equal((await call('POST', { slot, seats: ['D01', 'D03'] })).status, 400);
  const responses = await Promise.all([
    call('POST', { slot, seats: ['D01', 'D02'] }),
    call('POST', { slot, seats: ['D03', 'D02'] }),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  const confirmed = await responses.find(({ status }) => status === 201).json();
  assert.deepEqual(await floor(), [...confirmed.seats].sort());
  assert.equal((await call('DELETE', { id: confirmed.id })).status, 200);
  assert.deepEqual(await floor(), []);
  assert.equal((await call('POST', { slot, seats: ['D02'] })).status, 201);
});
