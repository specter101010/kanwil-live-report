import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Field, Modal, Toast, useFetch, useToast } from '../ui.jsx';
import { useAuth } from '../App.jsx';

const CFG = {
  upt: { title: 'Master UPT', cols: [['kode', 'Kode'], ['nama_singkat', 'Nama Singkat'], ['nama', 'Nama Lengkap'], ['jenis', 'Jenis'], ['kota', 'Kota'], ['is_active', 'Aktif', (v) => (v ? 'Ya' : 'Tidak')]],
    form: [['kode', 'Kode', 'text'], ['nama', 'Nama lengkap', 'text'], ['nama_singkat', 'Nama singkat (tampil di TV)', 'text'], ['jenis', 'Jenis', 'select', ['LAPAS', 'LAPAS_NARKOTIKA', 'LAPAS_PEREMPUAN', 'LAPAS_TERBUKA', 'RUTAN', 'LPKA']], ['kota', 'Kota', 'text'], ['is_active', 'Status', 'bool']] },
  kluster: { title: 'Master Kluster Produk (UMKM)', note: 'Daftar kluster produk gerai Karya Warga Binaan. Pilih kluster yang terdaftar saat mengisi laporan UMKM.', cols: [['nama', 'Kluster'], ['urutan', 'Urutan']], form: [['nama', 'Nama kluster', 'text'], ['urutan', 'Urutan', 'number']] },
};

export default function Master() {
  const { type } = useParams();
  const cfg = CFG[type];
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const { data, loading, reload } = useFetch(`/master/${type}`);
  const refs = {};
  const [edit, setEdit] = useState(null);
  const [toast, show, close] = useToast();
  const [q, setQ] = useState('');
  if (!cfg) return <p>Master tidak dikenal.</p>;

  const save = async () => {
    try {
      const body = { ...edit.v };
      if (edit.id) await api.put(`/master/${type}/${edit.id}`, body); else await api.post(`/master/${type}`, body);
      setEdit(null); reload(); show('Tersimpan');
    } catch (e) { show(e.message, 'error'); }
  };
  const del = async (r) => { if (!window.confirm('Hapus data ini?')) return; try { await api.del(`/master/${type}/${r.id}`); reload(); show('Dihapus'); } catch (e) { show(e.message, 'error'); } };
  const rows = (data || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="page-head"><div><h1>{cfg.title}</h1>{cfg.note && <p>{cfg.note}</p>}</div><div className="spacer" />
        {isAdmin && <button className="btn primary" onClick={() => setEdit({ v: type === 'upt' ? { is_active: 1, jenis: 'LAPAS' } : {} })}>＋ Tambah</button>}</div>
      <div className="card">
        <div className="filters"><input type="search" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="table-wrap"><table>
          <thead><tr>{cfg.cols.map((c) => <th key={c[0]}>{c[1]}</th>)}{isAdmin && <th />}</tr></thead>
          <tbody>{loading && <tr><td colSpan={9}>Memuat…</td></tr>}{rows.map((r) => (
            <tr key={r.id}>{cfg.cols.map((c) => <td key={c[0]}>{c[2] ? c[2](r[c[0]]) : r[c[0]] ?? '-'}</td>)}
              {isAdmin && <td style={{ whiteSpace: 'nowrap' }}><button className="btn sm" onClick={() => setEdit({ id: r.id, v: { ...r } })}>Edit</button>{type !== 'upt' && type !== 'bidang' && <> <button className="btn sm danger" onClick={() => del(r)}>Hapus</button></>}</td>}</tr>))}</tbody>
        </table></div>
      </div>
      {edit && (
        <Modal title={(edit.id ? 'Edit ' : 'Tambah ') + cfg.title} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Batal</button><button className="btn primary" onClick={save}>Simpan</button></>}>
          <div className="grid">
            {cfg.form.map(([k, label, kind, opt, labelKey]) => (
              <Field key={k} label={label}>
                {kind === 'select' ? <select value={edit.v[k] ?? ''} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, [k]: e.target.value } })}>{opt.map((o) => <option key={o}>{o}</option>)}</select>
                  : kind === 'bool' ? <select value={edit.v[k] ? 1 : 0} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, [k]: Number(e.target.value) } })}><option value={1}>Aktif</option><option value={0}>Nonaktif</option></select>
                  : kind === 'ref' ? <select value={edit.v[k] ?? ''} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, [k]: e.target.value } })}><option value="">—</option>{refs[opt].map((o) => <option key={o.id} value={o.id}>{o[labelKey || 'nama']}</option>)}</select>
                  : <input type={kind} value={edit.v[k] ?? ''} onChange={(e) => setEdit({ ...edit, v: { ...edit.v, [k]: e.target.value } })} />}
              </Field>))}
          </div>
        </Modal>
      )}
      <Toast t={toast} onClose={close} />
    </>
  );
}
