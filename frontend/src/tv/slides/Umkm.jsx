import './Umkm.css';
import { useState } from 'react';
import { Kpi, FocusSection, Icon, useExpand } from '../charts.jsx';
import { TvPages } from '../TvPages.jsx';
import { n, rp, pc } from '../fmt.js';

const show = (value) => value == null ? '—' : n(value);
const short = (v) => v >= 1e9 ? `${n(v / 1e9, 2)} M` : v >= 1e6 ? `${n(v / 1e6, 1)} jt` : n(v);

export default function Umkm({ d }) {
  const { kpi, insight } = d;
  const { focusId } = useExpand();
  const [query, setQuery] = useState('');
  const rows = (d.products ?? []).filter((p) => `${p.produk} ${p.upt}`.toLowerCase().includes(query.trim().toLowerCase()));
  const trend = d.trend;
  const maxOmzet = Math.max(1, ...trend.map(({ omzet }) => omzet));
  return (
    <>
      <div className="kpis umkm-kpis">
        <Kpi icon="coin" tone="hero" label="Total omzet" value={rp(kpi.omzet)} count={kpi.omzet} fmt={rp} w={320} />
        <Kpi icon="bag" label="Total produk terjual" value={n(kpi.terjual)} count={kpi.terjual} unit="pcs" />
        <Kpi icon="trophy" label="UPT dengan omzet terbanyak" value={insight.top?.nama ?? '—'}
          sub={insight.top && <>{rp(insight.top.omzet)} · {pc(insight.top.share)} dari total omzet</>} />
      </div>
      <div className="trow umkm-layout">
        <FocusSection className="panel umkm-products" label="Produk per UPT" focusKey="umkm-produk">
          <header className="panel-heading"><span className="p-ico"><Icon name="box" size={21} /></span><h3>Produk per UPT</h3></header>
          <div className="panel-body">
            <input aria-label="Cari produk atau UPT" placeholder="Cari produk atau UPT…" value={query} onChange={(event) => setQuery(event.target.value)} />
            <small className="foot-note">Jumlah terjual dan sisa stok sesuai laporan bulan masing-masing. — berarti belum diisi.</small>
            <TvPages key={query} rows={rows} size={focusId === 'umkm-produk' ? 12 : 10}>{(pageRows) => (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th className="l">Nama UPT</th><th className="l">Nama produk</th><th className="umkm-stock">Jumlah terjual</th><th className="umkm-stock">Sisa stok</th><th>Bulan</th></tr></thead>
                <tbody>{pageRows.map((p) => <tr key={JSON.stringify([p.bulan, p.upt, p.produk])}>
                  <td className="l">{p.upt}</td><td className="l">{p.produk}</td><td className="umkm-stock">{show(p.terjual)}</td><td className="umkm-stock">{show(p.sisa_stok)}</td><td>{p.bulan}</td>
                </tr>)}
                {!rows.length && <tr><td colSpan={5} className="status">Belum ada produk yang cocok.</td></tr>}</tbody>
              </table></div>
            )}</TvPages>
          </div>
        </FocusSection>
        <FocusSection className="panel umkm-trend" label="Tren omzet per bulan">
          <header className="panel-heading"><span className="p-ico"><Icon name="trend" size={21} /></span><h3>Tren omzet per bulan</h3></header>
          <div className="panel-body">
            {trend.length ? <ul className="umkm-trend-list" aria-label="Omzet tiap bulan">
              {trend.map(({ bulan, label, omzet, kosong, nihil }) => (
                <li key={bulan} title={kosong ? 'Belum lapor' : rp(omzet)}>
                  <span>{label}</span>
                  <span className="umkm-trend-track" aria-hidden="true"><i style={{ width: `${100 * omzet / maxOmzet}%` }} /></span>
                  <strong className={kosong ? 'trend-pending' : nihil ? 'trend-nihil' : undefined}>
                    {kosong ? 'Belum lapor' : nihil ? 'Nihil' : short(omzet)}
                  </strong>
                </li>
              ))}
            </ul> : <p>Belum ada laporan omzet.</p>}
          </div>
        </FocusSection>
      </div>
    </>
  );
}
