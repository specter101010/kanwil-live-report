import { useState } from 'react';
import { api, qs } from '../api.js';
import { Badge, Field, Modal, Toast, useFetch, useToast, dt } from '../ui.jsx';
import { useAuth } from '../App.jsx';

const KAT = ['Rapat', 'Kunjungan', 'Pembinaan', 'Monev-Audit', 'Lainnya'];
const blank = (today) => ({ tanggal: today, jam_mulai: '09:00', jam_selesai: '10:00', kegiatan: '', kategori: 'Rapat', lokasi: '', pic: '', poin_pembahasan: '', penting: false });

export default function AgendaPage() {
  const { user } = useAuth();
  const canWrite = user.role !== 'viewer';
  const [scope, setScope] = useState('upcoming');
  const [q, setQ] = useState('');
  const { data, loading, reload } = useFetch(`/agenda${qs({ scope, q })}`);
  const [edit, setEdit] = useState(null);
  const [errs, setErrs] = useState({});
  const [toast, show, close] = useToast();
  const run = async (fn, msg) => { try { await fn(); show(msg); reload(); } catch (e) { show(e.message, 'error'); } };

  const save = async () => {
    setErrs({});
    try {
      const body = { ...edit };
      if (edit.id) await api.put(`/agenda/${edit.id}`, body); else await api.post('/agenda', body);
      setEdit(null); reload(); show('Agenda tersimpan — layar TV diperbarui');
    } catch (e) {
      if (e.data?.errors) setErrs(Object.fromEntries(e.data.errors.map((x) => [x.field, x.message])));
      show(e.message, 'error');
    }
  };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });

  return (
    <>
      <div className="page-head"><div><h1>Kelola Agenda</h1><p>Status Terjadwal / Berlangsung / Selesai berubah otomatis mengikuti jam. Agenda yang lewat tampil redup di TV.</p></div><div className="spacer" />
        {canWrite && <><button className="btn primary" onClick={() => { setErrs({}); setEdit(blank(data?.today || '')); }}>＋ Tambah agenda</button></>}</div>
      <div className="card">
        <div className="filters">
          <div className="tabs" style={{ margin: 0 }}>{[['upcoming', 'Hari ini & mendatang'], ['past', 'Sudah lewat'], ['all', 'Semua']].map(([k, l]) => <button key={k} className={scope === k ? 'active' : ''} onClick={() => setScope(k)}>{l}</button>)}</div>
          <input type="search" placeholder="Cari kegiatan / PIC / lokasi…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th>Tanggal</th><th>Jam</th><th>Kegiatan</th><th>Kategori</th><th>Lokasi</th><th>PIC</th><th>Status</th><th /></tr></thead>
          <tbody>{loading && <tr><td colSpan={8}>Memuat…</td></tr>}
            {data?.data.map((a) => (
              <tr key={a.id} style={a.tanggal === data.today ? { background: '#f6f2ff' } : undefined}>
                <td>{dt(a.tanggal)}{a.tanggal === data.today && <> <span className="badge blue">hari ini</span></>}</td><td>{a.jam_mulai}–{a.jam_selesai}</td>
                <td><b>{a.kegiatan}</b>{a.poin_pembahasan && <div style={{ color: 'var(--muted)', fontSize: 12 }}>● ada poin pembahasan (mode rapat)</div>}</td>
                <td>{a.kategori}</td><td>{a.lokasi || '-'}</td><td>{a.pic || '-'}</td><td><Badge status={a.status} /> {a.penting && <Badge text="Penting" color="red" />}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{canWrite && <>
                  <button className="btn sm" onClick={() => { setErrs({}); setEdit({ ...a, lokasi: a.lokasi || '', pic: a.pic || '', poin_pembahasan: a.poin_pembahasan || '' }); }}>Edit</button>{' '}
                  <button className="btn sm" onClick={() => run(() => api.post(`/agenda/${a.id}/cancel`, { dibatalkan: !a.dibatalkan }), a.dibatalkan ? 'Agenda diaktifkan kembali' : 'Agenda dibatalkan')}>{a.dibatalkan ? 'Aktifkan' : 'Batalkan'}</button>{' '}
                  <button className="btn sm" title="Gandakan ke 7 hari berikutnya" onClick={() => run(() => api.post(`/agenda/${a.id}/duplicate`, {}), 'Digandakan ke 7 hari berikutnya')}>+7 hari</button>{' '}
                  <button className="btn sm danger" onClick={() => window.confirm('Hapus agenda ini?') && run(() => api.del(`/agenda/${a.id}`), 'Agenda dihapus')}>Hapus</button></>}</td></tr>))}
            {data && !data.data.length && <tr><td colSpan={8} style={{ color: 'var(--muted)' }}>Belum ada agenda pada filter ini.</td></tr>}</tbody>
        </table></div>
      </div>

      {edit && (
        <Modal wide title={edit.id ? 'Edit agenda' : 'Tambah agenda'} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Batal</button><button className="btn primary" onClick={save}>Simpan</button></>}>
          <div className="form-grid">
            <Field label="Tanggal *" error={errs.tanggal}><input type="date" value={edit.tanggal} onChange={set('tanggal')} /></Field>
            <Field label="Jam mulai *" error={errs.jam_mulai}><input type="time" value={edit.jam_mulai} onChange={set('jam_mulai')} /></Field>
            <Field label="Jam selesai *" error={errs.jam_selesai}><input type="time" value={edit.jam_selesai} onChange={set('jam_selesai')} /></Field>
            <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={!!edit.penting}
              onChange={(event) => setEdit({ ...edit, penting: event.target.checked })} /> Tandai penting</label>
            <Field label="Kategori *" error={errs.kategori}><select value={edit.kategori} onChange={set('kategori')}>{KAT.map((k) => <option key={k}>{k}</option>)}</select></Field>
          </div>
          <div className="grid" style={{ marginTop: 14 }}>
            <Field label="Nama kegiatan *" error={errs.kegiatan}><input value={edit.kegiatan} onChange={set('kegiatan')} /></Field>
            <div className="form-grid">
              <Field label="Lokasi atau link daring"><input value={edit.lokasi} onChange={set('lokasi')} placeholder="Ruang Rapat Utama / https://meet…" /></Field>
              <Field label="PIC"><input value={edit.pic} onChange={set('pic')} /></Field>
            </div>
            <Field label="Poin pembahasan (opsional — tampil di Mode Rapat)" hint="Satu poin per baris"><textarea rows={4} value={edit.poin_pembahasan} onChange={set('poin_pembahasan')} /></Field>
          </div>
        </Modal>
      )}
      <Toast t={toast} onClose={close} />
    </>
  );
}
