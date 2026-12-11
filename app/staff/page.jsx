import { connection } from 'next/server';
import StaffPanel from './staff-panel.jsx';

export const metadata = { title: 'Staff | Larkspan Physio (demo)', robots: { index: false, follow: false } };

export default async function StaffPage() {
  await connection();
  return (
    <>
      <div className="demo-bar">Portfolio demo. Larkspan Physio is an invented clinic.</div>
      <main className="staff">
        <section className="card">
          <h1 className="staff-title">Staff: booking requests</h1>
          <StaffPanel />
        </section>
      </main>
    </>
  );
}
