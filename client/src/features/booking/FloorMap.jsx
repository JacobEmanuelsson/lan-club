export default function FloorMap({ floor, loading, selected, disabled, onSelect }) {
  return (
    <section className="panel map" aria-labelledby="floor-heading">
      <div className="panel-head">
        <h2 id="floor-heading">Floor map</h2>
        <div className="legend"><span>Available</span><span>Selected</span><span>Reserved</span></div>
      </div>
      <div aria-busy={loading}>
        {loading && <p>Loading stations…</p>}
        {floor?.layout.map(({ name, seats }) => (
          <section className="seat-row" key={name}>
            <h3>{name}</h3>
            <div className="stations">
              {seats.map((seat) => {
                const reserved = floor.reserved.includes(seat);
                return (
                  <button
                    key={seat}
                    type="button"
                    className="seat"
                    data-reserved={reserved}
                    disabled={disabled || reserved}
                    aria-label={reserved ? seat + ' reserved' : seat}
                    aria-pressed={selected.includes(seat)}
                    onClick={() => onSelect(seats, seat)}
                  >
                    {seat}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
