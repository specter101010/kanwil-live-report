import { Kpi, Panel, Icon } from '../charts.jsx';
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
  const all = [...d.rows].sort(
    (a, b) => rank[a.status] - rank[b.status] || sumOmzet(b) - sumOmzet(a)
  );

  return (
    <div className="pangan-tv">
      <style>{`
        .pangan-tv{height:100%;min-height:0;display:flex;flex-direction:column;gap:12px;overflow:hidden;color:#1d3048}
        .pangan-tv *{box-sizing:border-box}
        .pangan-tv .kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;flex:none}
        .pangan-tv .panel{min-height:0;overflow:hidden}
        .pangan-tv .bd-strip{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0}
        .pangan-tv .bd{min-width:0;padding:11px 15px 10px;border-right:1px solid #e9eef3}
        .pangan-tv .bd:last-child{border-right:0}
        .pangan-tv .bd-n{display:flex;align-items:center;gap:7px;font-size:11px;line-height:1.2;font-weight:800;letter-spacing:.055em;color:#667990;text-transform:uppercase;white-space:nowrap}
        .pangan-tv .bd-n .bd-icon{width:25px;height:25px;display:grid;place-items:center;border-radius:8px;background:var(--soft);color:var(--accent);flex:none}
        .pangan-tv .bd-n>span:last-child{margin-left:auto;font-size:10px;font-weight:600;letter-spacing:0;color:#8a98a9;text-transform:none}
        .pangan-tv .bd-big{display:flex;align-items:baseline;gap:5px;margin:7px 0 8px;min-width:0}
        .pangan-tv .bd-big strong{font-size:clamp(22px,1.7vw,30px);line-height:1;font-weight:800;letter-spacing:-.045em;color:#1c3049;white-space:nowrap}
        .pangan-tv .bd-big small{font-size:11px;color:#8492a3}
        .pangan-tv .bd-stats{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;padding-top:7px;border-top:1px solid #edf1f5}
        .pangan-tv .bd-stat{min-width:0}
        .pangan-tv .bd-stat span{display:block;font-size:9px;color:#8a98a9;margin-bottom:2px}
        .pangan-tv .bd-stat b{display:block;font-size:11px;color:#28764f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .pangan-tv .bd-stat.dark b{color:#263950}
        .pangan-tv .section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 8px}
        .pangan-tv .section-label{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;color:#1c3049}
        .pangan-tv .section-label .section-icon{width:29px;height:29px;display:grid;place-items:center;border-radius:9px;background:#edf3f7;color:#60758f}
        .pangan-tv .section-note{font-size:10px;color:#8a98a9;white-space:nowrap}
        .pangan-tv .tbl-wrap{overflow:hidden}
        .pangan-tv .tbl{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}
        .pangan-tv .tbl th{height:27px;padding:4px 7px;background:#f7f9fb;color:#7c8b9d;font-size:9px;font-weight:750;text-transform:uppercase;letter-spacing:.045em;text-align:right;border-bottom:1px solid #e8edf2}
        .pangan-tv .tbl th.l{text-align:left}
        .pangan-tv .tbl th.grp{height:31px;text-align:center;color:#286d4b;background:#f3f8f4;border-bottom:1px solid #cfe1d4;font-size:10px}
        .pangan-tv .tbl th.grp span{display:inline-flex;align-items:center;justify-content:center;gap:5px}
        .pangan-tv .tbl th.grp svg{opacity:.85}
        .pangan-tv .tbl td{height:25px;padding:3px 7px;border-bottom:1px solid #edf1f5;font-size:11px;color:#263950;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .pangan-tv .tbl td.l{text-align:left}
        .pangan-tv .tbl td.nm{font-weight:650}
        .pangan-tv .tbl td.num{font-weight:650}
        .pangan-tv .tbl td.money{color:#24744b;font-weight:750}
        .pangan-tv .tbl td.dim{color:#b6c0cb;font-weight:400}
        .pangan-tv .tbl .sep{border-left:1px solid #edf1f5}
        .pangan-tv .tbl .rank{width:34px;color:#9aa6b4;font-weight:700;text-align:center}
        .pangan-tv .tbl .rank-badge{display:inline-grid;place-items:center;width:19px;height:19px;border-radius:7px;background:#f0f3f6;color:#738398;font-size:10px}
        .pangan-tv .tbl tr.top1 td{background:#f1f7f2}
        .pangan-tv .tbl tr.top1 .rank-badge{background:#dcefe2;color:#24744b}
        .pangan-tv .tbl tr.total td{height:28px;background:#eaf4ed;border-bottom:0;color:#216b47;font-weight:850;font-size:10px}
        .pangan-tv .tbl tr.total td:first-child{text-align:left;border-radius:0 0 0 7px}
        .pangan-tv .tbl .total-label{display:inline-flex;align-items:center;gap:6px}
        .pangan-tv .tbl .status{text-align:center;color:#8795a6;font-size:10px}
        .pangan-tv .panel>.bd{padding:0}
        @media(max-height:900px){
          .pangan-tv{gap:8px}
          .pangan-tv .bd{padding:8px 11px}
          .pangan-tv .bd-big{margin:5px 0 6px}
          .pangan-tv .tbl td{height:22px;padding:2px 6px;font-size:10px}
          .pangan-tv .tbl th{height:23px;padding:3px 6px;font-size:8px}
          .pangan-tv .tbl th.grp{height:26px}
          .pangan-tv .tbl tr.total td{height:24px}
          .pangan-tv .section-head{margin-bottom:6px}
        }
        @media(max-width:1100px){
          .pangan-tv .bd{padding:8px}
          .pangan-tv .bd-stat b{font-size:9px}
          .pangan-tv .tbl td{font-size:9px;padding:2px 4px}
          .pangan-tv .tbl th{padding:3px 4px}
        }
      `}</style>

      <div className="kpis">
        <Kpi icon="wheat" label="Total hasil panen" value={n(t.hasil_kg)} count={t.hasil_kg} unit="kg" />
        <Kpi icon="coin" tone="hero" label="Total omzet penjualan" value={rp(t.omzet)} count={t.omzet} fmt={rp} w={320} />
        <Kpi icon="users" label="Total WBP bekerja" value={n(t.wbp)} count={t.wbp} unit="orang" />
        <Kpi icon="wallet" label="Total upah WBP" value={rp(t.upah)} count={t.upah} fmt={rp} w={320} />
      </div>

      <section className="panel" aria-label="Ringkasan bidang">
        <div className="bd-strip">
          {d.bidang.map((b) => {
            const key = String(b.id).toLowerCase();
            const colors = {
              pertanian: ['#278253', '#eaf5ee'],
              peternakan: ['#b8792c', '#fbf2e6'],
              perikanan: ['#3978b8', '#edf4fb'],
              perkebunan: ['#6d963e', '#f0f5e9'],
              hortikultura: ['#8663b6', '#f3eff9'],
            };
            const [accent, soft] = colors[key] || colors.pertanian;
            return (
              <div className="bd" key={b.id} style={{ '--accent': accent, '--soft': soft }}>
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
      </section>

      <Panel icon="chart" title="Rincian hasil per UPT" note={`${all.length} UPT · data panen dan omzet per bidang`} style={{ flex: 1, minHeight: 0 }}>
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
              {all.map((r, i) => (
                <tr key={r.upt_id} className={r.status === 'ada' && i === 0 ? 'top1' : ''}>
                  <td className="l rank"><span className="rank-badge">{i + 1}</span></td>
                  <td className="l nm">{r.nama}</td>
                  {r.status === 'ada'
                    ? d.bidang_cols.map((b) => {
                        const c = r.cells[b.id];
                        return [
                          <td key={b.id + 'k'} className={'num sep' + (c ? '' : ' dim')}>{c ? n(c.hasil_kg) : '—'}</td>,
                          <td key={b.id + 'r'} className={'num money' + (c ? '' : ' dim')}>{c ? n(c.omzet) : '—'}</td>,
                        ];
                      })
                    : <td colSpan={10} className="status"><span>{r.status === 'nihil' ? 'Tidak ada hasil' : 'Belum melaporkan data'}</span></td>}
                </tr>
              ))}
              <tr className="total">
                <td className="l" colSpan={2}>
                  <span className="total-label"><Icon name="check-circle" size={14} /> TOTAL KANWIL · {all.length} UPT</span>
                </td>
                {d.bidang_cols.map((b) => [
                  <td key={b.id + 'k'} className="num">{n(d.table_total[b.id].hasil_kg)}</td>,
                  <td key={b.id + 'r'} className="num">{n(d.table_total[b.id].omzet)}</td>,
                ])}
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
