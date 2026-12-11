import { connection } from 'next/server';
import BookingForm from './booking-form.jsx';
import Faq from './faq.jsx';

export default async function Home() {
  // Render per request so every page view gets its own CSP nonce (finding F1).
  await connection();

  return (
    <>
      <div className="demo-bar">Portfolio demo. Larkspan Physio is an invented clinic.</div>
      <header className="hero">
        <p className="eyebrow">Larkspan Physio</p>
        <h1>Move without pain again.</h1>
        <p className="lead">
          Physiotherapy for back and neck pain, sports injuries and recovery after surgery.
          Request a time below and we will call you back to confirm.
        </p>
      </header>

      <main>
        <section aria-labelledby="book-title" className="card">
          <h2 id="book-title">Request an appointment</h2>
          <p className="demo-note">Demo only: please don't enter real personal details.</p>
          <BookingForm />
        </section>

        <section aria-labelledby="faq-title" className="card">
          <h2 id="faq-title">Questions</h2>
          <Faq />
        </section>
      </main>

      <footer>Demo site for a portfolio sample. No bookings are sent anywhere.</footer>
    </>
  );
}
