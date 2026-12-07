import { useRef, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { Field, Toast, useToast, MOD, Badge } from '../ui.jsx';

const CAKUPAN = ['Narapidana + Tahanan', 'Narapidana', 'Tahanan', 'Anak Binaan', 'Narapidana + Tahanan + Anak Binaan'];
const TEXT = {
  pangan: 'Satu baris = satu UPT × satu bidang × satu bulan. Status ADA / NIHIL / kosong (belum lapor) ditentukan per UPT.',
  umkm: 'Satu baris = satu produk dari satu UPT pada satu bulan. Omzet wajib dalam rupiah penuh. Bisa memuat banyak bulan sekaligus.',
  pidana: 'Satu baris = satu UPT pada satu tanggal. Narkotika adalah bagian dari pidsus; selisih terhadap total tampil “belum terklasifikasi”.',
  pendidikan: 'Satu baris = satu UPT pada satu tanggal (jenjang pendidikan, Paket A/B/C, lulusan, status & tanggal kerja sama).',
  agenda: 'Satu baris = satu kegiatan. Agenda yang sudah ada (tanggal + jam + nama sama) tidak ditambahkan dua kali.',
};

export default function ImportPage() {
  const { module } = useParams();
  const fileRef = useRef();
  const [file, setFile] = useState(null);
  const [sumber, setSumber] = useState('');
  const [cakupan, setCakupan] = useState(CAKUPAN[0]);
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prev, setPrev] = useState(null);
  const [done, setDone] = useState(null);
  const [filter, setFilter] = useState('all');
  const [toast, show, close] = useToast();
  if (!MOD[module]) return <Navigate to="/admin" />;
  const isAgenda = module === 'agenda';
  const dl = (variant) => api.download(`/imports/template/${module}?variant=${variant}`, `template-${module}-${variant}.xlsx`).catch((e) => show(e.message, 'error'));

  const upload = async () => {
    if (!file) return show('Pilih file .xlsx terlebih dahulu', 'error');
    if (!isAgenda && sumber.trim().length < 3) return show('Isi sumber data terlebih dahulu', 'error');
    setBusy(true); setPrev(null); setDone(null);
    try {
      const fd = new FormData();
      fd.append('module', module); fd.append('file', file); fd.append('sumber', sumber); fd.append('is_sample', sample);
      if (module === 'pidana') fd.append('cakupan', cakupan);
      setPrev(await api.upload('/imports/upload', fd));
    } catch (e) { show(e.message, 'error'); } finally { setBusy(false); }
  };
  const confirm = async (partial) => {
    setBusy(true);
    try { setDone(await api.post(`/imports/session/${prev.session_id}/confirm`, { allow_partial: partial })); setPrev(null); setFile(null); if (fileRef.current) fileRef.current.value = ''; }
    catch (e) { show(e.message, 'error'); } finally { setBusy(false); }
  };
  const cancel = async () => { try { await api.post(`/imports/session/${prev.session_id}/cancel`); setPrev(null); show('Import dibatalkan — tidak ada data yang berubah'); } catch (e) { show(e.message, 'error'); } };

  const s = prev?.summary;
  const rows = prev ? prev.rows.filter((r) => filter === 'all' || (filter === 'warn' ? r.warn : filter === 'bad' ? ['error', 'duplicate'].includes(r.status) : r.status === filter)) : [];
  const hasProblem = s && (s.error_rows > 0 || s.duplicate_rows > 0);
  const empty = s && (isAgenda ? s.valid_rows === 0 : s.units_ada + s.units_nihil === 0);

  return (
    <>
      <div className="page-head"><div><h1>Upload Excel — {MOD[module].label}</h1><p>{TEXT[module]}</p></div><div className="spacer" />
        <Link className="btn" to={isAgenda ? '/agenda' : `/data/${module}`}>← Kembali</Link></div>

      {done && <div className="alert ok"><b>Berhasil disimpan.</b> {done.notes} {done.failed_rows > 0 && <>({done.failed_rows} baris dilewati.)</>}
        <div className="row" style={{ marginTop: 8 }}><a className="btn sm" href="/tv" target="_blank" rel="noreferrer">Lihat di layar TV ↗</a><Link className="btn sm" to={isAgenda ? '/agenda' : `/data/${module}`}>Lihat data</Link></div></div>}

      <div className="steps3">
        <div className="stepcard"><span className="n">1</span><b>Unduh template</b>
          <small>Kolom tetap — jangan diubah urutan/namanya.</small>
          <button className="btn" onClick={() => dl('official')}>Template resmi (dengan dropdown)</button>
          {!isAgenda && <button className="btn" onClick={() => dl('ref')}>Template terisi daftar satker</button>}
          <button className="btn sm ghost" onClick={() => dl('empty')}>Template kosong</button></div>
        <div className="stepcard"><span className="n">2</span><b>Isi data & pilih file</b>
          <input ref={fileRef} type="file" accept=".xlsx" onChange={(e) => { setFile(e.target.files[0] || null); setPrev(null); }} />
          {!isAgenda && <Field label="Sumber data *" hint="Tampil di footer layar TV"><input value={sumber} onChange={(e) => setSumber(e.target.value)} placeholder="mis. Laporan Kalapas via WhatsApp, 9 Nov 2026" /></Field>}
          {module === 'pidana' && <Field label="Cakupan data *"><select value={cakupan} onChange={(e) => setCakupan(e.target.value)}>{CAKUPAN.map((c) => <option key={c}>{c}</option>)}</select></Field>}
          {!isAgenda && <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" style={{ width: 'auto' }} checked={sample} onChange={(e) => setSample(e.target.checked)} />Tandai sebagai “DATA CONTOH” di layar TV</label>}</div>
        <div className="stepcard"><span className="n">3</span><b>Periksa & simpan</b>
          <small>Sistem memeriksa seluruh baris dulu. Data baru <b>langsung tayang</b> di TV setelah Anda menekan Simpan.</small>
          <button className="btn primary lg" disabled={busy || !file} onClick={upload}>{busy ? 'Memeriksa…' : 'Periksa file'}</button></div>
      </div>

      {prev && (
        <div className="card">
          <h2>Pratinjau — {prev.filename}</h2>
          <div className="bigstats">
            <div className="stat good"><span>Baris siap diimpor</span><b>{s.valid_rows}</b></div>
            <div className={'stat ' + (s.error_rows ? 'bad' : '')}><span>Baris error</span><b>{s.error_rows}</b></div>
            <div className={'stat ' + (s.duplicate_rows ? 'warn' : '')}><span>Duplikat</span><b>{s.duplicate_rows}</b></div>
            <div className="stat"><span>Dilewati (belum lapor)</span><b>{s.skipped_rows}</b></div>
          </div>
          {!isAgenda && <div className="alert info"><b>{s.units_ada}</b> satker ADA data · <b>{s.units_nihil}</b> NIHIL · <b>{s.to_add}</b> baru · <b>{s.to_update}</b> akan <b>menimpa</b> data lama (per satker & periode). Satker yang tidak ada di file tidak diubah.{s.notice && <> {s.notice}</>}</div>}
          {s.warn_rows > 0 && <div className="alert warn"><b>{s.warn_rows}</b> baris punya peringatan (tetap bisa disimpan) — periksa kolom keterangan.</div>}
          <div className="tabs">{[['all', 'Semua'], ['bad', 'Error/Duplikat'], ['warn', 'Peringatan'], ['skip', 'Dilewati'], ['valid', 'Valid']].map(([k, l]) => <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
          <div className="table-wrap" style={{ maxHeight: 420, overflow: 'auto' }}><table>
            <thead><tr><th>Baris</th><th>{isAgenda ? 'PIC' : 'Satker'}</th><th>Referensi</th><th>Status</th><th>Keterangan</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.row}><td>{r.row}</td><td>{r.upt}</td><td>{r.ref}</td>
                <td><Badge text={r.status === 'valid' ? (r.warn ? 'Peringatan' : 'Valid') : r.status === 'skip' ? 'Dilewati' : r.status === 'duplicate' ? 'Duplikat' : 'Error'} color={r.status === 'error' ? 'red' : r.status === 'duplicate' ? 'amber' : r.status === 'skip' ? 'gray' : r.warn ? 'amber' : 'green'} /></td>
                <td style={{ color: r.status === 'error' ? 'var(--red)' : undefined }}>{r.message}{r.warn && r.status === 'valid' ? ` — ${r.warn}` : ''}</td></tr>))}
              {!rows.length && <tr><td colSpan={5} style={{ color: 'var(--muted)' }}>Tidak ada baris pada filter ini</td></tr>}</tbody>
          </table></div>
          {prev.truncated && <p style={{ color: 'var(--muted)' }}>Menampilkan 1.500 baris pertama.</p>}
          <div className="row end" style={{ marginTop: 14 }}>
            <button className="btn" onClick={cancel} disabled={busy}>Batalkan</button>
            {hasProblem && !empty && <button className="btn" disabled={busy} onClick={() => confirm(true)}>Simpan hanya baris valid</button>}
            <button className="btn success lg" disabled={busy || hasProblem || empty} onClick={() => confirm(false)}>Simpan & tayangkan</button>
          </div>
          {hasProblem && <p style={{ color: 'var(--muted)', textAlign: 'right', margin: '6px 0 0' }}>Perbaiki file lalu upload ulang, atau simpan hanya baris yang valid.</p>}
        </div>
      )}
      <Toast t={toast} onClose={close} />
    </>
  );
}
