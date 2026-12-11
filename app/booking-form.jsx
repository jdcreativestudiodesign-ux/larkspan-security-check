'use client';

import { useState } from 'react';

export default function BookingForm() {
  const [status, setStatus] = useState({ kind: 'idle', message: '' });
  const [fieldErrors, setFieldErrors] = useState({});

  async function onSubmit(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const payload = {
      name: form.get('name'),
      email: form.get('email'),
      phone: form.get('phone'),
      preferredDate: form.get('preferredDate'),
      reason: form.get('reason'),
      consent: form.get('consent') === 'on',
      website: form.get('website'),
    };
    setStatus({ kind: 'sending', message: 'Sending...' });
    setFieldErrors({});
    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus({ kind: 'done', message: data.message });
        formEl.reset();
      } else {
        setFieldErrors(data.fields ?? {});
        setStatus({ kind: 'error', message: data.error });
      }
    } catch {
      setStatus({ kind: 'error', message: 'Could not send. Please call the clinic.' });
    }
  }

  const err = (name) =>
    fieldErrors[name] ? (
      <span className="field-error" id={`${name}-error`}>
        {fieldErrors[name]}
      </span>
    ) : null;

  return (
    <form onSubmit={onSubmit} noValidate={false} className="booking">
      <label>
        Name
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
        {err('name')}
      </label>
      <label>
        Email
        <input name="email" type="email" required maxLength={254} autoComplete="email" />
        {err('email')}
      </label>
      <label>
        Phone (optional)
        <input name="phone" type="tel" maxLength={20} autoComplete="tel" />
        {err('phone')}
      </label>
      <label>
        Preferred date
        <input name="preferredDate" type="date" required />
        {err('preferredDate')}
      </label>
      <label>
        What would you like help with? (optional, no medical history please)
        <textarea name="reason" maxLength={500} rows={3} />
        {err('reason')}
      </label>
      <label className="hp" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="check">
        <input name="consent" type="checkbox" required /> I agree to be contacted about this request.
        {err('consent')}
      </label>
      <button type="submit" disabled={status.kind === 'sending'}>
        Send request
      </button>
      <p role="status" className={`status ${status.kind}`}>
        {status.message}
      </p>
    </form>
  );
}
