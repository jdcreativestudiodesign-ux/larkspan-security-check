'use client';

import { useEffect, useState } from 'react';

export default function StaffPanel() {
  const [state, setState] = useState({ kind: 'loading' });
  const [message, setMessage] = useState('');

  async function load() {
    const session = await fetch('/api/staff/session', { cache: 'no-store' }).then((r) => r.json());
    if (!session.loggedIn) return setState({ kind: 'login' });
    const res = await fetch('/api/staff/bookings', { cache: 'no-store' });
    if (res.status === 401) return setState({ kind: 'login' });
    if (!res.ok) return setState({ kind: 'error' });
    const data = await res.json();
    setState({ kind: 'list', name: data.name, bookings: data.bookings });
  }

  useEffect(() => {
    load().catch(() => setState({ kind: 'error' }));
  }, []);

  async function onLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage('Checking...');
    const res = await fetch('/api/staff/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMessage('');
      await load();
    } else {
      setMessage(data.error ?? 'Could not log in.');
    }
  }

  async function onLogout() {
    await fetch('/api/staff/logout', { method: 'POST' });
    setState({ kind: 'login' });
  }

  if (state.kind === 'loading') return <p>Loading...</p>;
  if (state.kind === 'error') return <p>Staff login is not available right now.</p>;

  if (state.kind === 'login') {
    return (
      <form className="booking" onSubmit={onLogin}>
        <label>
          Username
          <input name="username" autoComplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button type="submit">Log in</button>
        <p role="status" className="status error">
          {message}
        </p>
      </form>
    );
  }

  return (
    <>
      <p>
        Logged in as {state.name}. <button className="link" onClick={onLogout}>Log out</button>
      </p>
      {state.bookings.length === 0 ? (
        <p>No requests assigned to you.</p>
      ) : (
        <ul className="requests">
          {state.bookings.map((b) => (
            <li key={b.id}>
              <strong>{b.name}</strong> wants {b.preferredDate}
              <br />
              {b.email}
              {b.reason ? ` · ${b.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
