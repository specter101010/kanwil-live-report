import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Field, Toast, useFetch, useToast, MOD } from '../ui.jsx';
import { useAuth } from '../App.jsx';

export default function TvSettings() {
  const { user } = useAuth();
  const canWrite = user.role !== 'viewer';
  const { data } = useFetch('/tv-admin/config');
  const [c, setC] = useState(null);
  const [toast, show, close] = useToast();
  const [frame, setFrame] = useState(null);
  const box = useRef();
  useEffect(() => { if (data) setC(JSON.parse(JSON.stringify(data))); }, [data]);
  useEffect(() => {
    const f = () => box.current && setFrame(box.current.clientWidth / 1920);
    f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, [c]);
  if (!c) return <p>Memuat…</p>;

  const move = (i, d) => { const s = [...c.slides]; const j = i + d; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; setC({ ...c, slides: s }); };
  const patch = (i, p) => setC({ ...c, slides: c.slides.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  const save = async () => {
    try { await api.put('/tv-admin/config', { ...c, slides: c.slides.map((s) => ({ key: s.key, enabled: s.enabled, duration: s.duration ? Number(s.duration) : null })) }); show('Tersimpan — layar TV otomatis diperbarui'); }
    catch (e) { show(e.message, 'error'); }
  };
  const link = `${location.origin}/tv`;

  return (
    <>
      <div className="page-head"><div><h1>Pengaturan Layar TV</h1><p>Satu layar (16:9, 1920×1080) berisi 5 slide. Pindah manual dan/atau putar otomatis.</p></div><div className="spacer" />
        <a className="btn" href="/tv" target="_blank" rel="noreferrer">Buka layar TV ↗</a>{canWrite && <button className="btn primary" onClick={save}>Simpan pengaturan</button>}</div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div>
          <div className="card">
            <h2>Umum</h2>
            <div className="grid">
              <Field label="Nama Kanwil (tampil di header & footer)"><input value={c.kanwil_nama} onChange={(e) => setC({ ...c, kanwil_nama: e.target.value })} /></Field>
              <div className="form-grid">
                <Field label="Durasi default per slide (detik)"><input type="number" min="5" max="300" value={c.default_duration} onChange={(e) => setC({ ...c, default_duration: e.target.value })} /></Field>
                <Field label="Zona waktu"><select value={c.timezone} onChange={(e) => setC({ ...c, timezone: e.target.value })}>{['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'].map((z) => <option key={z} value={z}>{z.replace('Asia/', '')} ({{ 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' }[z]})</option>)}</select></Field>
                <Field label="Jumlah satker pada daftar “Top”"><input type="number" min="1" max="10" value={c.top_n} onChange={(e) => setC({ ...c, top_n: e.target.value })} /></Field>
              </div>
              <label className="row" style={{ gap: 8 }}><input type="checkbox" style={{ width: 'auto' }} checked={c.auto_rotate} onChange={(e) => setC({ ...c, auto_rotate: e.target.checked })} />Putar slide otomatis</label>
              <Field label="Teks berjalan di slide Agenda (opsional)" hint="Pengumuman singkat, tampil di bagian bawah slide Agenda"><textarea rows={2} value={c.running_text} onChange={(e) => setC({ ...c, running_text: e.target.value })} /></Field>
            </div>
          </div>
          <div className="card">
            <h2>Urutan & durasi slide</h2>
            {c.slides.map((s, i) => (
              <div className="slide-row" key={s.key}>
                <input type="checkbox" checked={s.enabled} onChange={(e) => patch(i, { enabled: e.target.checked })} />
                <div><i className="nav-dot" style={{ background: MOD[s.key].color, marginRight: 8 }} /><b>{i + 1}. {MOD[s.key].label}</b></div>
                <input type="number" min="5" max="300" placeholder={`${c.default_duration} dtk`} value={s.duration || ''} onChange={(e) => patch(i, { duration: e.target.value })} />
                <div className="row" style={{ gap: 4 }}><button className="btn sm" disabled={i === 0} onClick={() => move(i, -1)}>↑</button><button className="btn sm" disabled={i === c.slides.length - 1} onClick={() => move(i, 1)}>↓</button></div>
              </div>))}
            <p style={{ color: 'var(--muted)', fontSize: 12.5 }}>Kosongkan durasi untuk memakai durasi default. Slide yang tidak dicentang tidak ditampilkan.</p>
          </div>
          <div className="card">
            <h2>Cara pakai di TV</h2>
            <p>Buka alamat <code>{link}</code> di browser TV / mini-PC (mode layar penuh, <b>F</b>). Tanpa login.</p>
            <ul style={{ lineHeight: 1.7, margin: 0, paddingLeft: 18 }}>
              <li><b>← →</b> atau tombol angka <b>1–5</b>: pindah slide manual (bisa juga klik menu di sisi kiri layar)</li>
              <li><b>Spasi</b>: jeda / lanjutkan putar otomatis · <b>F</b>: layar penuh · <b>R</b>: muat ulang</li>
              <li>Langsung ke slide tertentu: <code>/tv/umkm</code>, <code>/tv/pidana</code>, … · tanpa putar otomatis: <code>/tv?rotate=0</code></li>
              <li>Layar menyesuaikan otomatis ke TV 16:9 mana pun dan memperbarui diri saat ada data baru.</li>
            </ul>
          </div>
        </div>
        <div className="card">
          <h2>Pratinjau</h2>
          <div className="tvframe" ref={box}>{frame && <iframe title="pratinjau" src="/tv?rotate=0" style={{ transform: `scale(${frame})` }} />}</div>
        </div>
      </div>
      <Toast t={toast} onClose={close} />
    </>
  );
}
