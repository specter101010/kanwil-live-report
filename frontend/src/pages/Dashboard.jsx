import { Icon } from '../tv/charts.jsx';
import { Link } from 'react-router-dom';
import { useFetch, Badge, MOD, keyLabel, dtt } from '../ui.jsx';

const moduleIcons = { pangan: 'wheat', umkm: 'store', pidana: 'shield', pendidikan: 'cap' };

function Cover({ s }) {
  const t = s.total_upt || 1;
  return (
    <>
      <div className="stack-bar"><i className="s-ada" style={{ width: `${(s.ada / t) * 100}%` }} /><i className="s-nihil" style={{ width: `${(s.nihil / t) * 100}%` }} /><i className="s-belum" style={{ width: `${(s.belum / t) * 100}%` }} /></div>
      <div className="row" style={{ gap: 14, fontSize: 13, margin: '6px 0' }}>
        <span><b className="c-ada">{s.ada}</b> ada data</span><span><b className="c-nihil">{s.nihil}</b> NIHIL</span><span><b>{s.belum}</b> belum lapor</span><span style={{ color: 'var(--muted)' }}>dari {s.total_upt} satker</span>
      </div>
    </>
  );
}

export default function Dashboard() {
  const { data, loading, error } = useFetch('/dashboard');
  if (loading) return <p>Memuat…</p>;
  if (error) return <div className="alert err">{error}</div>;
  const { modules: M } = data;
  return (
    <>
      <div className="page-head"><div><h1>Beranda</h1><p>{data.kanwil} · {data.upt_count} satker/UPT · satu layar TV berisi 5 slide modul</p></div><div className="spacer" />
        <a className="btn primary" href="/tv" target="_blank" rel="noreferrer">Buka Layar TV ↗</a></div>
      <div className="mod-grid">
        {['pangan', 'umkm', 'pidana', 'pendidikan'].map((m) => {
          const s = M[m];
          return (
            <div className="card mod-card" key={m} style={{ '--mc': MOD[m].color }}>
              <div className="admin-module-title"><span><Icon name={moduleIcons[m]} size={22} /></span><h2>{MOD[m].label}</h2>{s.meta?.is_sample && <span className="badge amber">DATA CONTOH</span>}</div><p className="admin-module-description">{MOD[m].hint}</p>
              {s.empty ? <div className="alert warn" style={{ marginTop: 10 }}>Belum ada data. Isi laporan pertama melalui formulir.</div> : (
                <>
                  <p className="mod-period">Tayang: <b>{keyLabel(m, s.key)}</b> {s.pinned ? <span className="badge blue">dipasang manual</span> : <span className="badge gray">otomatis terbaru</span>}</p>
                  <Cover s={s} />
                  {s.belum_list?.length > 0 && <p className="mod-belum">Belum lapor: {s.belum_list.slice(0, 6).join(', ')}{s.belum_list.length > 6 ? ` +${s.belum_list.length - 6}` : ''}</p>}
                  <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12.5 }}>Sumber: {s.meta?.sumber || '-'} · diperbarui {dtt(s.updated_at)}</p>
                </>
              )}
              <div className="row" style={{ marginTop: 12 }}>
                <Link className="btn primary sm" to={`/data/${m}/input`}>Input manual</Link>
                <Link className="btn sm" to={`/data/${m}`}>Lihat & atur data</Link>
              </div>
            </div>
          );
        })}
        <div className="card mod-card" style={{ '--mc': MOD.agenda.color }}>
          <div className="admin-module-title"><span><Icon name="calendar" size={22} /></span><h2>Agenda</h2></div><p className="admin-module-description">{MOD.agenda.hint}</p>
          <div className="row" style={{ gap: 28, margin: '14px 0 4px' }}>
            <div><b style={{ fontSize: 34 }}>{M.agenda.hari_ini}</b><div style={{ color: 'var(--muted)' }}>agenda hari ini</div></div>
            <div><b style={{ fontSize: 34 }}>{M.agenda.mendatang}</b><div style={{ color: 'var(--muted)' }}>agenda mendatang</div></div>
          </div>
          <div className="row" style={{ marginTop: 12 }}><Link className="btn primary sm" to="/agenda">Kelola agenda</Link></div>
        </div>
      </div>
      <div className="grid g2">
        <div className="card"><h2 className="admin-activity-title"><Icon name="doc" size={20} /> Import terakhir</h2><div className="table-wrap"><table><tbody>
          {data.imports.map((h) => <tr key={h.id}><td>{dtt(h.created_at)}</td><td>{MOD[h.module]?.label}</td><td>{h.filename}</td><td><Badge text={h.status} color={{ success: 'green', partial: 'amber', failed: 'red', cancelled: 'gray' }[h.status]} /></td></tr>)}
          {!data.imports.length && <tr><td>Belum ada import</td></tr>}</tbody></table></div></div>
        <div className="card"><h2 className="admin-activity-title"><Icon name="clock" size={20} /> Aktivitas terakhir</h2><div className="table-wrap"><table><tbody>
          {data.logs.map((l) => <tr key={l.id}><td>{dtt(l.created_at)}</td><td>{l.username}</td><td><Badge text={l.action} color="blue" /></td><td>{l.module}</td></tr>)}</tbody></table></div></div>
      </div>
    </>
  );
}
