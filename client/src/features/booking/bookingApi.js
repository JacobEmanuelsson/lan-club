async function request(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(path, {
    method,
    signal,
    ...(body && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw Object.assign(new Error(result?.error ?? 'The booking server could not complete the request.'), {
      status: response.status,
    });
  }
  return result;
}

export const getFloor = (slot, signal) => request('/api/floor?slot=' + encodeURIComponent(slot), { signal });

export const reserveSeats = (slot, seats) => request('/api/reservations', {
  method: 'POST',
  body: { slot, seats },
});

export const cancelReservation = (id) => request('/api/reservations', {
  method: 'DELETE',
  body: { id },
});
