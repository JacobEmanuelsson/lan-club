import { useEffect, useState } from 'react';
import BookingForm from './BookingForm.jsx';
import FloorMap from './FloorMap.jsx';
import MyBookings from './MyBookings.jsx';
import { cancelReservation, getFloor, reserveSeats } from './bookingApi.js';
import './booking.css';

const hour = 3600000;
const storageKey = 'lan-club-reservations';
const dateLabel = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

function upcomingSessions() {
  const first = (Math.floor(Date.now() / hour) + 1) * hour;
  return Array.from({ length: 7 * 24 }, (_, index) => {
    const start = first + index * hour;
    return { start, label: dateLabel.format(start) };
  });
}

function readBookings() {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(list) ? list.filter((item) => item?.slot > Date.now() && Array.isArray(item.seats)) : [];
  } catch {
    return [];
  }
}

export default function BookingPage() {
  const [sessions] = useState(upcomingSessions);
  const [slot, setSlot] = useState(sessions[0].start);
  const [party, setParty] = useState(1);
  const [selected, setSelected] = useState([]);
  const [floor, setFloor] = useState(null);
  const [floorError, setFloorError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bookings, setBookings] = useState(readBookings);
  const canReserve = !busy && floor !== null && selected.length === party;

  useEffect(() => {
    const controller = new AbortController();
    getFloor(slot, controller.signal).then(
      (nextFloor) => { if (!controller.signal.aborted) setFloor(nextFloor); },
      (error) => { if (!controller.signal.aborted) setFloorError(error.message); },
    );
    return () => controller.abort();
  }, [slot, revision]);

  function clearFloor() {
    setFloor(null);
    setFloorError('');
    setSelected([]);
  }

  function refreshFloor() {
    clearFloor();
    setRevision((value) => value + 1);
  }

  function changeSlot(nextSlot) {
    clearFloor();
    setMessage('');
    setSlot(nextSlot);
  }

  function selectSeat(row, seat) {
    setMessage('');
    setSelected((current) => {
      if (party === 1) return [seat];
      if (current.includes(seat)) return current.filter((value) => value !== seat);
      const first = row.indexOf(current[0]);
      if (current.length === 1 && first >= 0 && Math.abs(first - row.indexOf(seat)) === 1) {
        return [...current, seat];
      }
      return [seat];
    });
  }

  function saveBookings(next, success, storageFailure) {
    setBookings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMessage(success);
    } catch {
      setMessage(storageFailure);
    }
  }

  async function book(event) {
    event.preventDefault();
    if (!canReserve) return;
    setBusy(true);
    try {
      const reservation = await reserveSeats(slot, selected);
      saveBookings([...bookings, reservation], 'Reservation confirmed.',
        'Reservation confirmed. Keep this page open to cancel. Browser storage is unavailable.');
      refreshFloor();
    } catch (error) {
      setMessage(error.message);
      if (error.status === 409) refreshFloor();
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id) {
    if (busy) return;
    setBusy(true);
    try {
      await cancelReservation(id).catch((error) => {
        if (error.status !== 404) throw error;
      });
      saveBookings(bookings.filter((item) => item.id !== id), 'Booking removed.',
        'Booking removed. Browser storage could not be updated.');
      refreshFloor();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <header className="intro">
        <h1>Book your station<span>.</span></h1>
        <p>Pick a one-hour session and grab a PC or two adjacent seats.</p>
      </header>
      <div className="workspace">
        <FloorMap floor={floor} loading={!floor && !floorError} selected={selected} disabled={busy} onSelect={selectSeat} />
        <BookingForm
          sessions={sessions} slot={slot} onSlotChange={changeSlot}
          party={party} onPartyChange={(size) => { setParty(size); setSelected([]); }}
          selected={selected} busy={busy} canReserve={canReserve} onReserve={book}
          message={floorError || message} canRetry={Boolean(floorError)} onRetry={refreshFloor}
        />
      </div>
      <MyBookings bookings={bookings} dateLabel={dateLabel} disabled={busy} onCancel={cancel} />
    </main>
  );
}
