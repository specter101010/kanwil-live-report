import { useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogos from '../BrandLogos.jsx';
import { api } from '../api.js';

export default function Login({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const session = await api.post('/auth/login', { ...form, username: form.username.trim() });
      onLogin(session.token, session.user);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="login-layout">
        <section className="login-identity" aria-labelledby="login-title">
          <BrandLogos />
          <div className="login-brand-copy">
            <p className="login-region">Pemasyarakatan · Sumatera Selatan</p>
            <h1 id="login-title">Live Report Kanwil</h1>
            <p>Kantor Wilayah Direktorat Jenderal Pemasyarakatan Sumatera Selatan</p>
          </div>
          <Link className="login-tv-link" to="/tv">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" />
            </svg>
            <span>Buka layar TV <small>Tanpa login</small></span>
            <span aria-hidden="true">↗</span>
          </Link>
        </section>
        <section className="login-form" aria-labelledby="admin-login">
          <div>
            <h2 id="admin-login">Masuk ke panel admin</h2>
            <p>Gunakan akun petugas untuk mengelola laporan dan agenda.</p>
          </div>
          {error && <div className="alert err" role="alert">{error}</div>}
          <form className="grid" onSubmit={submit}>
            <label className="field" htmlFor="login-username">
              <span className="field-label">Nama pengguna</span>
              <input id="login-username" name="username" required autoComplete="username" value={form.username}
                onChange={(event) => setForm({ ...form, username: event.target.value })} />
            </label>
            <div className="field">
              <label className="field-label" htmlFor="login-password">Kata sandi</label>
              <div className="login-password">
                <input id="login-password" name="password" type={showPassword ? 'text' : 'password'} required
                  autoComplete="current-password" value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })} />
                <button type="button" aria-controls="login-password" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>
            </div>
            <button type="submit" className="btn primary lg" disabled={busy}>{busy ? 'Memeriksa akun…' : 'Masuk'}</button>
          </form>
        </section>
      </div>
    </main>
  );
}
