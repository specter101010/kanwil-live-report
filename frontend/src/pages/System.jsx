import { useState } from 'react';
import { api, qs } from '../api.js';
import { Badge, Field, Modal, Pager, Toast, useFetch, useToast, dtt } from '../ui.jsx';

const MODLABEL = { pangan: 'Pangan', umkm: 'UMKM', pidana: 'Tindak Pidana', pendidikan: 'Pendidikan', agenda: 'Agenda' };
const stColor = { success: 'green', partial: 'amber', failed: 'red', cancelled: 'gray' };

export function ImportHistory() {
  const [page, setPage] = useState(1);
  const [module, setModule] = useState('');
  const [detail, setDetail] = useState(null);
  const [toast, show, close] = useToast();
  const { data, loading } = useFetch(`/imports/history${qs({ page, module, limit: 12 })}`);
  const open = async (id) => setDetail(await api.get(`/imports/history/${id}`));
  const dl = (path, name) => api.download(path, name).catch((e) => show(e.message, 'error'));
  return (
    <>
      <div className="page-head"><div><h1>Riwayat Import</h1><p>Riwayat input laporan dan impor sebelumnya</p></div></div>
      <div className="card">
        <div className="filters"><select value={module} onChange={(e) => { setModule(e.target.value); setPage(1); }}><option value="">Semua modul</option><option value="pangan">Pangan</option><option value="umkm">UMKM</option><option value="pidana">Tindak Pidana</option><option value="pendidikan">Pendidikan</option><option value="agenda">Agenda</option></select></div>
        <div className="table-wrap"><table>
          <thead><tr><th>Waktu</th><th>File</th><th>Modul</th><th>Pengguna</th><th className="num">Baris</th><th className="num">Berhasil</th><th className="num">Gagal</th><th>Status</th><th /></tr></thead>
          <tbody>{loading && <tr><td colSpan={10}>Memuat…</td></tr>}{data?.data.map((h) => (
            <tr key={h.id}><td>{dtt(h.created_at)}</td><td>{h.filename}</td><td>{MODLABEL[h.module] || h.module}</td><td>{h.user_name}</td><td className="num">{h.total_rows}</td><td className="num">{h.success_rows}</td><td className="num">{h.failed_rows}</td>
              <td><Badge text={h.status} color={stColor[h.status]} /></td>
              <td style={{ whiteSpace: 'nowrap' }}><button className="btn sm" onClick={() => open(h.id)}>Detail</button> {h.failed_rows > 0 && <button className="btn sm" onClick={() => dl(`/imports/history/${h.id}/error-report`, `error-report-${h.id}.xlsx`)}>Error report</button>} {data.file_stored && h.filename !== 'Input manual' && h.status !== 'cancelled' && <button className="btn sm" onClick={() => dl(`/imports/history/${h.id}/file`, h.filename)}>File asli</button>}</td></tr>))}</tbody>
        </table></div>
        {data && <Pager page={page} total={data.total} limit={data.limit} onPage={setPage} />}
      </div>
      {detail && (
        <Modal title={`Detail import #${detail.id}`} wide onClose={() => setDetail(null)} footer={<button className="btn" onClick={() => setDetail(null)}>Tutup</button>}>
          <dl className="kv"><dt>File</dt><dd>{detail.filename}</dd><dt>Status</dt><dd><Badge text={detail.status} color={stColor[detail.status]} /></dd><dt>Catatan</dt><dd>{detail.notes}</dd><dt>Pengguna</dt><dd>{detail.user_name}</dd></dl>
          {detail.error_report.length > 0 && <div className="table-wrap" style={{ marginTop: 12, maxHeight: 320, overflow: 'auto' }}><table><thead><tr><th>Baris</th><th>UPT</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>{detail.error_report.map((r) => <tr key={r.row}><td>{r.row}</td><td>{r.upt}</td><td>{r.status}</td><td>{r.message}</td></tr>)}</tbody></table></div>}
        </Modal>
      )}
      <Toast t={toast} onClose={close} />
    </>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(1);
  const [f, setF] = useState({ module: '', action: '', search: '' });
  const [sel, setSel] = useState(null);
  const { data, loading } = useFetch(`/audit-logs${qs({ ...f, page, limit: 15 })}`);
  const pretty = (s) => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s || '—'; } };
  return (
    <>
      <div className="page-head"><div><h1>Audit Log</h1><p>Jejak aktivitas penting: tambah, edit, hapus, import, penayangan periode, pengaturan TV</p></div></div>
      <div className="card">
        <div className="filters">
          <input type="search" placeholder="Cari pengguna / ID data…" value={f.search} onChange={(e) => { setF({ ...f, search: e.target.value }); setPage(1); }} />
          <select value={f.module} onChange={(e) => { setF({ ...f, module: e.target.value }); setPage(1); }}><option value="">Semua modul</option><option value="pangan">Pangan</option><option value="umkm">UMKM</option><option value="pidana">Tindak Pidana</option><option value="pendidikan">Pendidikan</option><option value="agenda">Agenda</option><option value="tv_config">Pengaturan TV</option><option value="user">User</option><option value="auth">Auth</option></select>
          <select value={f.action} onChange={(e) => { setF({ ...f, action: e.target.value }); setPage(1); }}><option value="">Semua aktivitas</option>{['create', 'update', 'delete', 'import', 'cancel', 'set_active', 'login'].map((a) => <option key={a}>{a}</option>)}</select>
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Modul</th><th>Data</th><th /></tr></thead>
          <tbody>{loading && <tr><td colSpan={6}>Memuat…</td></tr>}{data?.data.map((l) => <tr key={l.id}><td>{dtt(l.created_at)}</td><td>{l.username}</td><td><Badge text={l.action} color="blue" /></td><td>{l.module}</td><td>{l.ref_type} {l.ref_id}</td><td>{(l.before_json || l.after_json) && <button className="btn sm" onClick={() => setSel(l)}>Sebelum/Sesudah</button>}</td></tr>)}</tbody>
        </table></div>
        {data && <Pager page={page} total={data.total} limit={data.limit} onPage={setPage} />}
      </div>
      {sel && <Modal title={`Perubahan — ${sel.action} ${sel.module}`} wide onClose={() => setSel(null)} footer={<button className="btn" onClick={() => setSel(null)}>Tutup</button>}>
        <div className="grid g2"><div><h2>Sebelum</h2><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 400, overflow: 'auto' }}>{pretty(sel.before_json)}</pre></div><div><h2>Sesudah</h2><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 400, overflow: 'auto' }}>{pretty(sel.after_json)}</pre></div></div></Modal>}
    </>
  );
}

export function Users() {
  const { data, reload } = useFetch('/users');
  const [edit, setEdit] = useState(null);
  const [toast, show, close] = useToast();
  const save = async () => {
    try {
      if (edit.id) await api.put(`/users/${edit.id}`, edit.v); else await api.post('/users', edit.v);
      setEdit(null); reload(); show('Tersimpan');
    } catch (e) { show(e.message, 'error'); }
  };
  const set = (k, v) => setEdit({ ...edit, v: { ...edit.v, [k]: v } });
  return (
    <>
      <div className="page-head"><div><h1>Pengguna</h1><p>Admin: semua akses · Operator: input/import/publish · Viewer: hanya lihat</p></div><div className="spacer" /><button className="btn primary" onClick={() => setEdit({ v: { role: 'operator' } })}>＋ Tambah Pengguna</button></div>
      <div className="card"><table><thead><tr><th>Username</th><th>Nama</th><th>Role</th><th>Status</th><th /></tr></thead>
        <tbody>{data?.map((u) => <tr key={u.id}><td>{u.username}</td><td>{u.name}</td><td><Badge text={u.role} color="blue" /></td><td>{u.is_active ? <Badge text="Aktif" color="green" /> : <Badge text="Nonaktif" color="gray" />}</td><td><button className="btn sm" onClick={() => setEdit({ id: u.id, v: { name: u.name, role: u.role, is_active: u.is_active } })}>Edit</button></td></tr>)}</tbody></table></div>
      {edit && <Modal title={edit.id ? 'Edit Pengguna' : 'Tambah Pengguna'} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Batal</button><button className="btn primary" onClick={save}>Simpan</button></>}>
        <div className="grid">
          {!edit.id && <Field label="Username"><input value={edit.v.username || ''} onChange={(e) => set('username', e.target.value)} /></Field>}
          <Field label="Nama"><input value={edit.v.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Role"><select value={edit.v.role} onChange={(e) => set('role', e.target.value)}><option>admin</option><option>operator</option><option>viewer</option></select></Field>
          {edit.id && <Field label="Status"><select value={edit.v.is_active ? 1 : 0} onChange={(e) => set('is_active', Number(e.target.value))}><option value={1}>Aktif</option><option value={0}>Nonaktif</option></select></Field>}
          <Field label={edit.id ? 'Password baru (kosongkan jika tidak diubah)' : 'Password (min. 6 karakter)'}><input type="password" value={edit.v.password || ''} onChange={(e) => set('password', e.target.value)} /></Field>
        </div></Modal>}
      <Toast t={toast} onClose={close} />
    </>
  );
}

export function Settings() {
  const [f, setF] = useState({ old_password: '', new_password: '' });
  const [toast, show, close] = useToast();
  const save = async () => { try { await api.put('/auth/password', f); setF({ old_password: '', new_password: '' }); show('Password diubah'); } catch (e) { show(e.message, 'error'); } };
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Pengaturan akun</p></div></div>
      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Ganti Password</h2>
        <div className="grid">
          <Field label="Password lama"><input type="password" value={f.old_password} onChange={(e) => setF({ ...f, old_password: e.target.value })} /></Field>
          <Field label="Password baru (min. 6 karakter)"><input type="password" value={f.new_password} onChange={(e) => setF({ ...f, new_password: e.target.value })} /></Field>
          <button className="btn primary" onClick={save}>Simpan</button>
        </div>
      </div>
      <Toast t={toast} onClose={close} />
    </>
  );
}
