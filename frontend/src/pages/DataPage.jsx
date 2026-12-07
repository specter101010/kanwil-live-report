import { useEffect, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, Field, Modal, Toast, useFetch, useToast, MOD, keyLabel, dtt, nf } from '../ui.jsx';
import { useAuth } from '../App.jsx';

export default function DataPage() {
  const { module } = useParams();
  const { user } = useAuth();
  const canWrite = user.role !== 'viewer', isAdmin = user.role === 'admin';
  const { data, loading, reload } = useFetch(`/data/${module}`, [module]);
  const [sel, setSel] = useState(null);
  const [edit, setEdit] = useState(null);
  const [toast, show, close] = useToast();
  useEffect(() => { setSel(null); }, [module]);
  const key = sel || data?.active;
  const rows = useFetch(key ? `/data/${module}/rows?period=${key}` : null, [module, key, data]);
  if (!MOD[module] || module === 'agenda') return <Navigate to="/admin" />;

  const act = async (fn, msg) => { try { await fn(); show(msg); reload(); } catch (e) { show(e.message, 'error'); } };
  const fmtCell = (c, v) => (v === null || v === undefined ? '-' : c.num ? nf(v, 2) : v);

  return (
    <>
      <div className="page-head"><div><h1>Data {MOD[module].label}</h1><p>{MOD[module].hint}</p></div><div className="spacer" />
        {canWrite && <Link className="btn primary" to={`/data/${module}/input`}>Input manual</Link>}</div>
      <div className="card">
        <h2>Periode tersimpan</h2>
        <p style={{ color: 'var(--muted)', marginTop: -6 }}>Layar TV menampilkan periode terbaru secara otomatis, kecuali Anda memasang periode tertentu.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Periode</th><th className="num">Ada data</th><th className="num">NIHIL</th><th className="num">Belum lapor</th><th>Sumber</th><th>Cakupan</th><th>Diperbarui</th><th>Di TV</th><th /></tr></thead>
          <tbody>{loading && <tr><td colSpan={9}>Memuat…</td></tr>}
            {data?.periods.map((p) => (
              <tr key={p.key} className={p.key === key ? 'sel' : ''}>
                <td><b>{keyLabel(module, p.key)}</b> {p.is_sample && <span className="badge amber">CONTOH</span>}</td>
                <td className="num">{p.ada}</td><td className="num">{p.nihil}</td><td className="num">{Math.max(0, data.total_upt - p.ada - p.nihil)}</td>
                <td>{p.sumber || '-'}</td><td>{p.cakupan || '-'}</td><td>{dtt(p.updated_at)}</td>
                <td>{p.key === data.active ? <Badge text={data.pinned ? 'Dipasang manual' : 'Tayang (terbaru)'} color="green" /> : ''}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn sm" onClick={() => setSel(p.key)}>Lihat</button>{' '}
                  {canWrite && p.key !== data.active && <><button className="btn sm" onClick={() => act(() => api.put(`/data/${module}/active`, { period: p.key }), 'Periode dipasang di TV')}>Tayangkan</button>{' '}</>}
                  {canWrite && <button className="btn sm" onClick={() => setEdit({ ...p })}>Info</button>}{' '}
                  {isAdmin && <button className="btn sm danger" onClick={() => window.confirm(`Hapus SEMUA data ${keyLabel(module, p.key)}? Tidak dapat dibatalkan.`) && act(() => api.del(`/data/${module}/${p.key}`), 'Periode dihapus')}>Hapus</button>}
                </td></tr>))}
            {data && !data.periods.length && <tr><td colSpan={9} style={{ color: 'var(--muted)' }}>Belum ada data. Klik “Input manual”.</td></tr>}</tbody>
        </table></div>
        {data?.pinned && canWrite && <p><button className="btn sm" onClick={() => act(() => api.put(`/data/${module}/active`, { period: null }), 'Kembali otomatis ke periode terbaru')}>Kembali ke otomatis (terbaru)</button></p>}
      </div>

      {key && rows.data && (
        <div className="card">
          <h2>Status pelaporan satker — {keyLabel(module, key)}</h2>
          <div className="chip-row">{rows.data.satker.map((s) => <span key={s.kode} className={'sat ' + s.status} title={s.status}>{s.nama}{s.status === 'nihil' ? ' · NIHIL' : s.status === 'belum' ? ' · belum lapor' : ''}</span>)}</div>
          <h2 style={{ marginTop: 18 }}>Isi data</h2>
          <div className="table-wrap" style={{ maxHeight: 460, overflow: 'auto' }}><table>
            <thead><tr>{rows.data.columns.map((c) => <th key={c.key} className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
            <tbody>{rows.data.rows.map((r, i) => <tr key={i}>{rows.data.columns.map((c) => <td key={c.key} className={c.num ? 'num' : ''}>{fmtCell(c, r[c.key])}</td>)}</tr>)}
              {!rows.data.rows.length && <tr><td colSpan={rows.data.columns.length} style={{ color: 'var(--muted)' }}>Tidak ada baris data (semua satker NIHIL / belum lapor)</td></tr>}</tbody>
          </table></div>
        </div>
      )}

      {edit && (
        <Modal title={`Info data — ${keyLabel(module, edit.key)}`} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Batal</button>
          <button className="btn primary" onClick={() => act(async () => { await api.put(`/data/${module}/meta/${edit.key}`, edit); setEdit(null); }, 'Tersimpan')}>Simpan</button></>}>
          <div className="grid">
            <Field label="Sumber data *" hint="Tampil di footer layar TV"><input value={edit.sumber || ''} onChange={(e) => setEdit({ ...edit, sumber: e.target.value })} /></Field>
            {module === 'pidana' && <Field label="Cakupan"><input value={edit.cakupan || ''} onChange={(e) => setEdit({ ...edit, cakupan: e.target.value })} placeholder="Narapidana + Tahanan" /></Field>}
            <label className="row" style={{ gap: 8 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!edit.is_sample} onChange={(e) => setEdit({ ...edit, is_sample: e.target.checked })} />Tandai sebagai “DATA CONTOH”</label>
          </div>
        </Modal>
      )}
      <Toast t={toast} onClose={close} />
    </>
  );
}
