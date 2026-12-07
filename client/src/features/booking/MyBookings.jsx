export default function MyBookings({ bookings, dateLabel, disabled, onCancel }) {
  return (
    <section className="panel reservations" id="bookings" aria-labelledby="bookings-heading">
      <h2 id="bookings-heading">My bookings</h2>
      {bookings.length === 0 && <p>Your upcoming bookings on this browser will appear here.</p>}
      <ul>
        {bookings.map(({ id, slot, seats }) => {
          const label = dateLabel.format(slot) + ' · ' + seats.join(' + ');
          return (
            <li key={id}>
              <span>{label}</span>
              <button type="button" className="secondary" disabled={disabled} aria-label={'Cancel booking for ' + label} onClick={() => onCancel(id)}>
                Cancel
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
