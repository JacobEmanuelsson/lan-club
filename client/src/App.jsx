import BookingPage from './features/booking/BookingPage.jsx';

export default function App() {
  return (
    <>
      <header className="masthead">
        <a className="brand" href="/">LAN<span>CLUB</span></a>
        <a href="#bookings">My bookings</a>
      </header>
      <BookingPage />
    </>
  );
}
