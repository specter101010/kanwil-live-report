import { apiOrigin, apiUrl } from '../api.js';
import BrandLogos from '../BrandLogos.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import './tv.css';
import { TvCtx, Icon } from './charts.jsx';
import { jamOf, tglPanjang, tglPendekFull } from './fmt.js';
import Pangan from './slides/Pangan.jsx';
import Umkm from './slides/Umkm.jsx';
import Pidana from './slides/Pidana.jsx';
import Pendidikan from './slides/Pendidikan.jsx';
import Agenda from './slides/Agenda.jsx';

const ICONS = { pangan: 'wheat', umkm: 'store', pidana: 'shield', pendidikan: 'cap', agenda: 'calendar' };
const VIEWS = { pangan: Pangan, umkm: Umkm, pidana: Pidana, pendidikan: Pendidikan, agenda: Agenda };

function useTvData() {
  const [state, setState] = useState({ data: null, error: null, offset: 0 });
  const timer = useRef();
  const load = useCallback(async () => {
    try {
      const r = await fetch(apiUrl('/display/tv'), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      setState({ data, error: null, offset: data.server_time - Date.now() });
    } catch (e) { setState((s) => ({ ...s, error: e.message })); }
  }, []);
  useEffect(() => {
    load();
    const poll = setInterval(load, 60000);
    if (apiOrigin) return () => clearInterval(poll);
    let es;
    try {
      es = new EventSource(apiUrl('/display/stream'));
      es.addEventListener('update', () => { clearTimeout(timer.current); timer.current = setTimeout(load, 600); });
    } catch { /* SSE tidak tersedia: polling tetap jalan */ }
    return () => { clearInterval(poll); es?.close(); clearTimeout(timer.current); };
  }, [load]);
  return state;
}

function headInfo(key, d, kanwil) {
  if (!d || d.empty || d.error) return { chips: [], sample: false };
  const chips = {
    pangan: () => [`Periode laporan: ${d.period_label}`, `UPT pelapor: ${d.coverage.lapor} dari ${d.coverage.total}`, 'Pelaku utama program: Narapidana / Anak Binaan'],
    umkm: () => [`Periode penjualan: ${d.period_label}`],
    pidana: () => [`Tanggal data: ${d.period_label}`, `Cakupan: ${d.cakupan}`],
    pendidikan: () => [`Tanggal data: ${d.period_label}`],
    agenda: () => [],
  }[key]();
  return { chips, sample: d.meta?.is_sample };
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    return false;
  }
  return true;
}

function TvHeader({ title, section, info, kanwil, now, error, ready }) {
  return (
    <header className="tv-head">
      <BrandLogos />
      <div className="tv-title">
        <span className="t-ico"><Icon name={ICONS[section] || 'chart'} size={32} /></span>
        <h1>{title || 'Dashboard Kanwil'}</h1>
        <div className="tv-sub">
          {section === 'agenda' && <span className="chip">Hari ini · Jadwal pimpinan</span>}
          {info.chips.map((c, i) => <span key={i} className={'chip' + (i ? ' plain' : '')}>{c}</span>)}
        </div>
      </div>
      <div className="tv-kanwil"><b>{kanwil}</b></div>
      <div className="tv-clock"><b>{now.hm}<i>{now.sec}</i></b><span>{tglPendekFull(now.date)}</span><span className={error ? 'off' : ready ? 'ok' : 'pending'}>{error ? '● OFFLINE' : ready ? '● LIVE' : '● MEMUAT'}</span></div>
    </header>
  );
}

export default function TvApp() {
  const { slide: slideParam } = useParams();
  const [sp] = useSearchParams();
  const { data, error, offset } = useTvData();
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(sp.get('rotate') === '0');
  const [reset, setReset] = useState(0);
  const [screen, setScreen] = useState({ width: 1920, height: 1080, scale: 1 });
  const [tick, setTick] = useState(Date.now());
  const [hint, setHint] = useState(null);
  const [cursor, setCursor] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const started = useRef(false);

  const slides = useMemo(() => (data ? data.config.slides.filter((s) => s.enabled) : []), [data]);
  const tz = data?.config.timezone || 'Asia/Jakarta';

  // Skala seragam; ruang ekstra pada rasio selain 16:9 dipakai untuk layout.
  useEffect(() => {
    const f = () => {
      const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      setScreen({ scale, width: window.innerWidth / scale, height: window.innerHeight / scale });
    };
    f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, []);
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(t); }, []);

  // slide awal dari URL (/tv/umkm)
  useEffect(() => {
    if (!slides.length || started.current) return;
    started.current = true;
    const i = slides.findIndex((s) => s.key === slideParam);
    if (i >= 0) setIdx(i);
  }, [slides, slideParam]);
  useEffect(() => { if (idx >= slides.length && slides.length) setIdx(0); }, [slides, idx]);

  const go = useCallback((i) => { if (!slides.length) return; setFocusId(null); setIdx(((i % slides.length) + slides.length) % slides.length); setReset((x) => x + 1); }, [slides.length]);
  const toggle = useCallback(() => setExpanded((x) => !x), []);
  const flash = (m) => { setHint(m); setTimeout(() => setHint(null), 1800); };

  // mode tampil-semua: ikut tertutup saat pindah slide / setelah 90 detik, rotasi dijeda selama terbuka
  useEffect(() => { setExpanded(false); setFocusId(null); }, [idx]);
  useEffect(() => { if (!expanded) return undefined; const x = setTimeout(() => setExpanded(false), 90000); return () => clearTimeout(x); }, [expanded]);

  // rotasi otomatis
  const cur = slides[idx];
  const duration = cur?.duration;
  useEffect(() => {
    if (!duration || paused || expanded || focusId || !data?.config.auto_rotate || slides.length < 2) return undefined;
    const t = setTimeout(() => setIdx((i) => (i + 1) % slides.length), duration * 1000);
    return () => clearTimeout(t);
  }, [duration, paused, expanded, focusId, idx, reset, slides.length, data?.config.auto_rotate]);

  // kontrol keyboard / remote
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!e.repeat) void toggleFullscreen();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key !== 'Escape' && e.target instanceof Element) {
        if (e.target.closest('input, select, textarea, [contenteditable="true"]')) return;
        if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button')) return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(idx + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(idx - 1);
      else if (/^[1-9]$/.test(e.key) && slides[Number(e.key) - 1]) go(Number(e.key) - 1);
      else if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); setPaused((p) => { flash(p ? 'Putar otomatis: AKTIF' : 'Putar otomatis: DIJEDA'); return !p; }); setReset((x) => x + 1); }
      else if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') void toggleFullscreen();
      else if (e.key === 't' || e.key === 'T') toggle();
      else if (e.key === 'Escape') setFocusId(null);
      else if (e.key === 'r' || e.key === 'R') location.reload();
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [go, idx, slides, toggle]);
  useEffect(() => { let t; const m = () => { setCursor(true); clearTimeout(t); t = setTimeout(() => setCursor(false), 2500); }; window.addEventListener('mousemove', m); return () => window.removeEventListener('mousemove', m); }, []);

  const now = useMemo(() => jamOf(tick + offset, tz), [tick, offset, tz]);
  const key = cur?.key;
  const d = data?.modules[key];
  const View = VIEWS[key];
  const kanwil = data?.config.kanwil_nama || '';
  const info = headInfo(key, d, kanwil);
  const meta = d?.meta;
  const rotationPaused = paused || expanded || Boolean(focusId);

  return (
    <div className={'tv-viewport' + (cursor ? ' show-cursor' : '')}>
      <div className="stage" data-mod={key || 'pangan'} style={{ width: screen.width, height: screen.height, transform: `translate(-50%,-50%) scale(${screen.scale})` }}>
        <div className="tv-main">
          <TvHeader title={cur?.title} section={key} info={info} kanwil={kanwil} now={now} error={error} ready={Boolean(data)} />
          <nav className="tv-nav" aria-label="Modul live report">
          {slides.map((s, i) => (
            <button key={s.key} data-module={s.key} className={i === idx ? 'on' : ''} aria-current={i === idx ? 'true' : undefined} onClick={() => go(i)}>
              {i === idx && !rotationPaused && data.config.auto_rotate && slides.length > 1 && <i className="prog" key={`${i}-${reset}`} style={{ animationDuration: `${s.duration}s` }} />}
              <Icon name={ICONS[s.key]} size={21} /><span>{s.label}</span>
            </button>
          ))}
            <div className="tv-nav-spacer" />
            {rotationPaused && <span className="tv-nav-state">{focusId ? 'Mode fokus' : 'Rotasi dijeda'}</span>}
            <button type="button" onClick={() => void toggleFullscreen()} title="Ctrl + F"><Icon name="expand" size={20} /> Layar penuh</button>
          </nav>
          <main className="tv-body">
            {!data && <div className="loading">{error ? 'Tidak dapat terhubung ke server…' : 'Memuat data…'}</div>}
            {data && (d?.error ? <div className="slide" key={key}><div className="empty">Data {cur.label} tidak dapat dimuat<small>Periksa server / koneksi database</small></div></div>
              : d?.empty ? <div className="slide" key={key}><div className="empty">Belum ada data {cur.label}<small>Isi laporan melalui panel admin</small></div></div>
              : View && <TvCtx.Provider value={{ expanded, toggle, focusId, setFocusId }}><div className="slide" key={`${key}-${reset}`}><View d={d} now={now} /></div></TvCtx.Provider>)}
            {hint && <div className="tv-hint">{hint}</div>}
          </main>
          <footer className="tv-foot">
            {meta ? <>
              <span className="tv-source">{info.sample && <strong>Data simulasi · </strong>}Sumber: <b>{meta.sumber || 'belum dicantumkan'}</b></span>
              {key !== 'agenda' && <span>Cakupan: <b>{data.total_upt}</b> satker/UPT</span>}
              {(d.coverage || d.compliance) && (() => { const c = d.coverage || { ada: d.compliance.sudah, nihil: d.compliance.nihil, belum: d.compliance.belum }; return <span>Ada data <b>{c.ada}</b> · NIHIL <b>{c.nihil}</b> · Belum lapor <b>{c.belum}</b></span>; })()}
            </> : <span>{key === 'agenda' ? 'Jadwal dikelola melalui panel admin' : ''}</span>}
            <span className="sp" />
            <span className="tv-shortcuts"><span className="kbd">←</span><span className="kbd">→</span> pindah · <span className="kbd">T</span> tabel penuh · <span className="kbd">Spasi</span> jeda · <span className="kbd">Ctrl+F</span> layar penuh</span>
            {error && data && <span className="off">Koneksi terputus · menampilkan data terakhir</span>}
          </footer>
        </div>
      </div>
    </div>
  );
}
