const $ = (selector) => document.querySelector(selector);
const form = $('#booking-form');
const slot = $('#slot');
const floor = $('#floor');
const status = $('#status');
const reserve = $('#reserve');
const reload = $('#reload');
const hour = 3600000;
const storageKey = 'lan-club-reservations';
const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
let floorData;
let selected = [];
let saving = false;
let requestNumber = 0;
let bookings = [];
try {
  bookings = (JSON.parse(localStorage.getItem(storageKey)) ?? []).filter((item) => item.slot > Date.now());
} catch {
  status.textContent = 'Reservation storage is unavailable or could not be read.';
}

const first = (Math.floor(Date.now() / hour) + 1) * hour;
for (let index = 0; index < 7 * 24; index++) {
  const startsAt = first + index * hour;
  slot.add(new Option(dateLabel.format(startsAt), startsAt));
}

function saveBookings() {
  renderBookings();
  try {
    localStorage.setItem(storageKey, JSON.stringify(bookings));
    return true;
  } catch {
    return false;
  }
}

async function request(path, method = 'GET', body) {
  const response = await fetch(path, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

function partySize() {
  return Number(form.elements.party.value);
}

function renderSelection() {
  floor.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(selected.includes(button.dataset.seat)));
  });
  $('#selection').textContent = selected.length ? 'Selected seats · ' + selected.join(' + ') : 'Choose a station on the floor map.';
  reserve.disabled = saving || !floorData || selected.length !== partySize();
}

function pick(row, seat) {
  if (saving) return;
  if (partySize() === 1) selected = [seat];
  else if (selected.includes(seat)) selected = selected.filter((item) => item !== seat);
  else if (selected.length === 1 && row.includes(selected[0]) && Math.abs(row.indexOf(seat) - row.indexOf(selected[0])) === 1) {
    selected = [...selected, seat];
  } else {
    selected = [seat];
  }
  status.textContent = '';
  renderSelection();
}

async function readFloor() {
  const current = ++requestNumber;
  floorData = undefined;
  selected = [];
  floor.replaceChildren();
  floor.setAttribute('aria-busy', 'true');
  reload.hidden = true;
  renderSelection();
  try {
    const data = await request('/api/floor?slot=' + encodeURIComponent(slot.value));
    if (current !== requestNumber) return;
    floorData = data;
    for (const { name, seats } of data.layout) {
      const row = document.createElement('section');
      row.className = 'seat-row';
      const label = document.createElement('h3');
      label.textContent = name;
      const stations = document.createElement('div');
      stations.className = 'stations';
      for (const seat of seats) {
        const button = document.createElement('button');
        const taken = data.reserved.includes(seat);
        button.type = 'button';
        button.className = 'seat';
        button.dataset.seat = seat;
        button.textContent = seat;
        button.setAttribute('aria-label', taken ? seat + ' reserved' : seat);
        button.disabled = taken;
        button.addEventListener('click', () => pick(seats, seat));
        stations.append(button);
      }
      row.append(label, stations);
      floor.append(row);
    }
    renderSelection();
  } catch (error) {
    if (current !== requestNumber) return;
    status.textContent = error.message;
    reload.hidden = false;
  } finally {
    if (current === requestNumber) floor.setAttribute('aria-busy', 'false');
  }
}

function renderBookings() {
  const list = $('#reservations');
  list.replaceChildren();
  $('#empty').hidden = bookings.length > 0;
  for (const item of bookings) {
    const entry = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = dateLabel.format(item.slot) + ' · ' + item.seats.join(' + ');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = 'Cancel';
    button.setAttribute('aria-label', 'Cancel booking for ' + label.textContent);
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await request('/api/reservations', 'DELETE', { id: item.id });
      } catch (error) {
        if (error.status !== 404) {
          status.textContent = error.message;
          button.disabled = false;
          return;
        }
      }
      bookings = bookings.filter(({ id }) => id !== item.id);
      status.textContent = saveBookings() ? 'Booking removed.' : 'Booking removed. Browser storage could not be updated.';
      await readFloor();
    });
    entry.append(label, button);
    list.append(entry);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (reserve.disabled) return;
  saving = true;
  slot.disabled = true;
  renderSelection();
  try {
    const booking = await request('/api/reservations', 'POST', { slot: Number(slot.value), seats: selected });
    bookings.push(booking);
    status.textContent = saveBookings() ? 'Reservation confirmed.' : 'Reservation confirmed. Keep this page open to cancel. Browser storage is unavailable.';
    await readFloor();
  } catch (error) {
    status.textContent = error.message;
    if (error.status === 409) await readFloor();
  } finally {
    saving = false;
    slot.disabled = false;
    renderSelection();
  }
});
slot.addEventListener('change', () => { status.textContent = ''; void readFloor(); });
reload.addEventListener('click', () => { status.textContent = ''; void readFloor(); });
form.addEventListener('change', (event) => {
  if (event.target.name !== 'party') return;
  selected = [];
  renderSelection();
});
renderBookings();
void readFloor();
