export default function BookingForm({
  sessions, slot, onSlotChange, party, onPartyChange, selected,
  busy, canReserve, onReserve, message, canRetry, onRetry,
}) {
  return (
    <form className="panel booking" onSubmit={onReserve}>
      <h2>Your session</h2>
      <label htmlFor="slot">Date and time</label>
      <select id="slot" value={slot} onChange={(event) => onSlotChange(Number(event.target.value))} disabled={busy}>
        {sessions.map(({ start, label }) => <option key={start} value={start}>{label}</option>)}
      </select>
      <fieldset disabled={busy}>
        <legend>Party size</legend>
        <label><input type="radio" name="party" checked={party === 1} onChange={() => onPartyChange(1)} /> Solo</label>
        <label><input type="radio" name="party" checked={party === 2} onChange={() => onPartyChange(2)} /> Duo</label>
      </fieldset>
      <p>{selected.length ? 'Selected seats · ' + selected.join(' + ') : 'Choose a station on the floor map.'}</p>
      <button type="submit" id="reserve" disabled={!canReserve}>Reserve</button>
      <p id="status" role="status">{message}</p>
      {canRetry && <button type="button" className="secondary" onClick={onRetry}>Retry loading seats</button>}
    </form>
  );
}
