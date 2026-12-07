import './Pangan.css';
import { useMemo, useState } from 'react';
import { Kpi, FocusSection, Icon, useExpand } from '../charts.jsx';
import { TvPages } from '../TvPages.jsx';
import { n, rp } from '../fmt.js';

const sumOmzet = (r) =>
  Object.values(r.cells || {}).reduce((a, c) => a + (c ? Number(c.omzet) || 0 : 0), 0);

const rank = { ada: 0, nihil: 1, belum: 2 };

const sectorIcons = {
  pertanian: 'wheat',
  peternakan: 'beef',
  perikanan: 'fish',
  perkebunan: 'trees',
  hortikultura: 'sprout',
};

export default function Pangan({ d }) {
  const t = d.totals;
  const { focusId } = useExpand();
  const tableFocused = focusId === 'pangan-upt';
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('semua');
  const all = useMemo(() => [...d.rows]
    .filter((r) => r.nama.toLowerCase().includes(query.trim().toLowerCase()))
    .filter((r) => status === 'semua' || r.status === status)
    .sort((a, b) => rank[a.status] - rank[b.status] || sumOmzet(b) - sumOmzet(a)),
    [d.rows, query, status]);

  return (
    <div className="pangan-tv">

      <div className="kpis">
        <Kpi icon="wheat" label="Total hasil panen" value={n(t.hasil_kg)} count={t.hasil_kg} unit="kg" />
        <Kpi icon="coin" tone="hero" label="Total omzet penjualan" value={rp(t.omzet)} count={t.omzet} fmt={rp} w={320} />
        <Kpi icon="users" label="Total WBP bekerja" value={n(t.wbp)} count={t.wbp} unit="orang" />
        <Kpi icon="wallet" label="Total upah WBP" value={rp(t.upah)} count={t.upah} fmt={rp} w={320} />
      </div>

      <FocusSection className="panel sectors" label="Ringkasan bidang pangan">
        <div className="bd-strip">
          {d.bidang.map((b) => {
            const key = String(b.id).toLowerCase();
            return (
              <div className="bd" key={b.id}>
                <div className="bd-n">
                  <span className="bd-icon"><Icon name={sectorIcons[key] || 'sprout'} size={15} /></span>
                  {b.nama}
                  <span>{b.upt_aktif} UPT</span>
                </div>
                <div className="bd-big"><strong>{n(b.hasil_kg)}</strong><small>kg</small></div>
                <div className="bd-stats">
                  <div className="bd-stat"><span>Omzet</span><b>{rp(b.omzet)}</b></div>
                  <div className="bd-stat dark"><span>WBP bekerja</span><b>{n(b.wbp)} orang</b></div>
                </div>
              </div>
            );
          })}
        </div>
      </FocusSection>

      <FocusSection className="panel pangan-section" label="Rincian hasil per UPT" focusKey="pangan-upt" style={{ flex: 1, minHeight: 0 }}>
        <header>
          <div className="panel-heading">
            <span className="p-ico"><Icon name="chart" size={21} /></span>
            <h3>Rincian hasil per UPT</h3>
            <span className="note">{`${all.length} UPT · data panen dan omzet per bidang`}</span>
          </div>
        </header>
        <div className="panel-body">
          <div className="table-tools">
            <input className="table-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama UPT..." aria-label="Cari nama UPT" />
            <select className="table-filter" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status data">
              <option value="semua">Semua status</option><option value="ada">Ada data</option><option value="nihil">Nihil</option><option value="belum">Belum lapor</option>
            </select>
            <span className="table-count">{all.length} dari {d.rows.length} UPT</span>
          </div>
          <TvPages key={JSON.stringify([query, status, tableFocused])} rows={all} size={tableFocused ? 12 : 9}>{(pageRows, offset) => (
          <div className="tbl-wrap">
            <table className="tbl">
              <colgroup>
                <col style={{ width: 34 }} />
                <col style={{ width: '18%' }} />
                {d.bidang_cols.flatMap((b) => [<col key={b.id + 'kg'} />, <col key={b.id + 'rp'} />])}
              </colgroup>
              <thead>
                <tr>
                  <th className="l" rowSpan={2}>#</th>
                  <th className="l" rowSpan={2}>Nama UPT</th>
                  {d.bidang_cols.map((b) => (
                    <th key={b.id} colSpan={2} className="grp">
                      <span><Icon name={sectorIcons[String(b.id).toLowerCase()] || 'sprout'} size={13} />{b.nama}</span>
                    </th>
                  ))}
                </tr>
                <tr>
                  {d.bidang_cols.map((b) => [
                    <th key={b.id + 'k'} className="sep">kg</th>,
                    <th key={b.id + 'r'}>omzet (Rp)</th>,
                  ])}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r, i) => (
                  <tr key={r.upt_id} className={r.status === 'ada' && offset + i === 0 ? 'top1' : ''}>
                    <td className="l rank"><span className="rank-badge">{offset + i + 1}</span></td>
                    <td className="l nm" title={r.nama}>{r.nama}</td>
                    {r.status === 'ada'
                      ? d.bidang_cols.map((b) => {
                          const c = r.cells[b.id];
                          return [
                            <td key={b.id + 'k'} className={'num sep' + (c ? '' : ' dim')}>{c ? n(c.hasil_kg) : '—'}</td>,
                            <td key={b.id + 'r'} className={'num money' + (c ? '' : ' dim')}>{c ? n(c.omzet) : '—'}</td>,
                          ];
                        })
                      : <td colSpan={d.bidang_cols.length * 2} className="status"><span>{r.status === 'nihil' ? 'Tidak ada hasil' : 'Belum melaporkan data'}</span></td>}
                  </tr>
                ))}
                {!all.length && <tr><td colSpan={2 + d.bidang_cols.length * 2} className="status">Tidak ada UPT yang cocok dengan pencarian.</td></tr>}
              </tbody>
              <tfoot>
                <tr className="total">
                  <td className="l" colSpan={2}>
                    <span className="total-label"><Icon name="check-circle" size={14} /> TOTAL KANWIL · {d.rows.length} UPT</span>
                  </td>
                  {d.bidang_cols.map((b) => [
                    <td key={b.id + 'k'} className="num">{n(d.table_total[b.id].hasil_kg)}</td>,
                    <td key={b.id + 'r'} className="num">{n(d.table_total[b.id].omzet)}</td>,
                  ])}
                </tr>
              </tfoot>
            </table>
          </div>
          )}</TvPages>
        </div>
      </FocusSection>
    </div>
  );
}
