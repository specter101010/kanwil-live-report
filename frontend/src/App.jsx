import BrandLogos from './BrandLogos.jsx';
import { createContext, useContext, useEffect, useState } from 'react';
import { Routes, Route, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ManualEntry from './pages/ManualEntry.jsx';
import DataPage from './pages/DataPage.jsx';
import AgendaPage from './pages/AgendaPage.jsx';
import TvSettings from './pages/TvSettings.jsx';
import Master from './pages/Master.jsx';
import { ImportHistory, AuditLog, Users, Settings } from './pages/System.jsx';
import TvApp from './tv/TvApp.jsx';
import { MOD } from './ui.jsx';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const dot = (m) => <i className="nav-dot" style={{ background: MOD[m].color }} />;
const NAV = [
  { to: '/admin', label: 'Beranda', end: true },
  { group: 'Data per Modul', items: ['pangan', 'umkm', 'pidana', 'pendidikan'].map((m) => ({ to: `/data/${m}`, label: <>{dot(m)}{MOD[m].label}</> })) },
  { group: 'Agenda', items: [{ to: '/agenda', label: <>{dot('agenda')}Kelola Agenda</> }] },
  { to: '/tv-settings', label: 'Pengaturan Layar TV' },
  { group: 'Pengaturan', fold: true, items: [
    { to: '/master/upt', label: 'Daftar UPT' }, { to: '/master/bidang', label: 'Bidang Pangan' }, { to: '/master/kluster', label: 'Kluster UMKM' },
    { to: '/users', label: 'Pengguna', admin: true }, { to: '/system/import-history', label: 'Riwayat Import' }, { to: '/system/audit-log', label: 'Jejak Aktivitas' }, { to: '/system/settings', label: 'Ganti Password' } ] },
];

function Shell() {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <header className="admin-header">
        <div className="topbar">
          <div className="admin-brand"><BrandLogos /><div><strong>Live Report Kanwil</strong><small>Panel administrasi</small></div></div>
          <div className="spacer" />
          <a className="btn primary" href="/tv" target="_blank" rel="noreferrer">Buka Layar TV ↗</a>
          <span className="who">{user.name} <em>{user.role}</em></span>
          <button type="button" className="btn" onClick={logout}>Keluar</button>
        </div>
        <nav className="admin-nav" aria-label="Navigasi admin">
          {NAV.map((n) => {
            if (!n.group) return <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>;
            const links = n.items.filter((x) => !x.admin || user.role === 'admin');
            if (links.length === 1) {
              const item = links[0];
              return <NavLink key={item.to} to={item.to}>{item.label}</NavLink>;
            }
            return (
              <details key={n.group} onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
              }}>
                <summary>{n.group}</summary>
                <div className="admin-subnav">
                  {links.map((item) => (
                    <NavLink key={item.to} to={item.to} onClick={(event) => {
                      event.currentTarget.closest('details').open = false;
                    }}>{item.label}</NavLink>
                  ))}
                </div>
              </details>
            );
          })}
        </nav>
      </header>
      <main className="content"><Outlet /></main>
    </div>
  );
}

function AdminApp() {
  const nav = useNavigate();
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    if (!localStorage.getItem('token')) { setUser(null); return; }
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => { setToken(null); setUser(null); });
  }, []);
  const logout = () => { setToken(null); setUser(null); nav('/login'); };
  const onLogin = (token, u) => { setToken(token); setUser(u); nav('/admin'); };

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/admin" replace /> : <Login onLogin={onLogin} />} />
      <Route element={user === undefined ? <div className="center">Memuat…</div> : user ? <AuthCtx.Provider value={{ user, logout }}><Shell /></AuthCtx.Provider> : <Navigate to="/login" />}>
        <Route path="admin" element={<Dashboard />} />
        <Route path="data/:module" element={<DataPage />} />
        <Route path="data/:module/input" element={<ManualEntry />} />
        <Route path="data/:module/import" element={<ManualEntry />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="tv-settings" element={<TvSettings />} />
        <Route path="master/:type" element={<Master />} />
        <Route path="users" element={<Users />} />
        <Route path="system/import-history" element={<ImportHistory />} />
        <Route path="system/audit-log" element={<AuditLog />} />
        <Route path="system/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/tv" replace />} />
      <Route path="/tv" element={<TvApp />} />
      <Route path="/tv/:slide" element={<TvApp />} />
      <Route path="/display/*" element={<Navigate to="/tv" replace />} />
      <Route path="*" element={<AdminApp />} />
    </Routes>
  );
}
