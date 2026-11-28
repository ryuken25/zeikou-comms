'use client';
import { useState } from 'react';

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const fd = new FormData(e.currentTarget);
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok && j.ok) {
      window.location.href = '/admin';
      return;
    }
    setErr(j.error || 'Tidak bisa terhubung. Coba lagi.');
    setBusy(false);
  };
  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <img src="/avatar-192.webp" alt="" width={64} height={64} />
        <h1>Admin Zeikou</h1>
        <p>Masuk untuk mengubah isi situs.</p>
        <label className="f"><span>Username</span><input name="username" autoComplete="username" required autoFocus /></label>
        <label className="f"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        {err ? <p className="err" role="alert">{err}</p> : null}
        <button className="b primary" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        <a className="back" href="/">← kembali ke situs</a>
      </form>
    </main>
  );
}
