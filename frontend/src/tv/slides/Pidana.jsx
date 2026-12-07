import './Pidana.css';
import { useState } from 'react';
import { FocusSection, Icon, Kpi, useExpand } from '../charts.jsx';
import { TvPages } from '../TvPages.jsx';
import { n, pc } from '../fmt.js';

const groups = [
  ['Narkotika', [['bandar', 'Bandar'], ['pengedar', 'Pengedar'], ['pengguna', 'Pengguna']]],
  ['Pidsus non-narkotika', [['teroris', 'Terorisme'], ['tipikor', 'Korupsi'], ['trafficking', 'Perdagangan orang'], ['money_laundering', 'Pencucian uang'], ['illegal_logging', 'Illegal logging'], ['illegal_fishing', 'Illegal fishing'], ['pidsus_lain', 'Pidsus lainnya']]],
  ['Pidana umum', [['pembunuhan', 'Pembunuhan'], ['pencurian', 'Pencurian'], ['penggelapan', 'Penggelapan'], ['uupa', 'UUPA'], ['pelecehan_seksual', 'Pelecehan seksual'], ['penipuan', 'Penipuan'], ['penganiayaan', 'Penganiayaan'], ['perampokan', 'Perampokan']]],
  ['Belum terklasifikasi', [['belum', 'Belum terklasifikasi']]],
];
const previewLimit = 4;
const overviewKey = 'pidana-rincian';
const categoryKey = (index) => `pidana-kategori-${index}`;
const columnClass = (boundary) => boundary ? 'pidana-boundary' : undefined;
const show = (value) => value == null ? '—' : n(value);
const metricNote = (metric) => {
  if (metric?.value == null) return 'Belum tercatat';
  return metric.partial ? 'Data sebagian UPT' : undefined;
};

export default function Pidana({ d }) {
  const [query, setQuery] = useState('');
  const { focusId, setFocusId } = useExpand();
  const totals = { ...d.case_totals, belum: d.kpi.belum };
  const category = groups.findIndex((_, index) => focusId === categoryKey(index));
  const activeGroup = groups[category];
  const overviewOpen = focusId === overviewKey;
  const focused = overviewOpen || Boolean(activeGroup);
  const visibleGroups = groups.flatMap(([label, columns], index) => {
    if (activeGroup && index !== category) return [];
    const availableColumns = columns.filter(([key]) => totals[key] != null || !['penipuan', 'penganiayaan', 'perampokan'].includes(key));
    const visibleColumns = activeGroup ? columns : availableColumns.length > previewLimit
      ? [...availableColumns].sort(([a], [b]) => (totals[b] ?? -1) - (totals[a] ?? -1)).slice(0, previewLimit)
      : availableColumns;
    return [{ label, columns: visibleColumns, index, hidden: columns.length - visibleColumns.length }];
  });
  const cases = visibleGroups.flatMap(({ columns }) => columns.map(([key, name], index) => ({
    key, name, boundary: index === 0,
  })));
  const heading = activeGroup?.[0] ?? 'Jenis perkara per UPT';
  const all = d.case_rows ?? [];
  const rows = all.filter((row) => row.nama.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  return (
    <>
      <div className="kpis pidana-kpis">
        <Kpi icon="users" label="Jumlah narapidana" value={show(d.kpi.jumlah_narapidana?.value)}
          sub={metricNote(d.kpi.jumlah_narapidana)} />
        <Kpi icon="scale" label="Total Pidum" onFocusRequest={() => setFocusId(categoryKey(2))} value={n(d.kpi.pidum)} />
        <Kpi icon="shield" label="Total Pidsus" value={n(d.kpi.pidsus)} />
        <Kpi icon="doc" label="Overstaying" value={show(d.kpi.overstaying?.value)} sub={metricNote(d.kpi.overstaying)} />
      </div>
      <div className="trow pidana-layout">
        <FocusSection className={activeGroup ? 'panel pidana-cases pidana-category' : 'panel pidana-cases'} focusKey={activeGroup ? categoryKey(category) : overviewKey} label={heading}>
          <header className="panel-heading"><span className="p-ico"><Icon name="shield" size={21} /></span><h3>{heading}</h3></header>
          <div className="panel-body">
            <div className="pidana-tools">
              {activeGroup && <button type="button" className="more" onClick={() => setFocusId(overviewKey)}>Lihat tabel ringkas</button>}
              <input aria-label="Cari UPT pidana" placeholder="Cari UPT…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <small className="foot-note">Komposisi dihitung dari total penghuni Kanwil. — berarti belum tercatat. Total Pidana Umum mencakup rekap lama yang belum dirinci.</small>
            <TvPages key={JSON.stringify([query, focusId])} rows={rows} size={focused ? 12 : 9}>{(pageRows) => (
              <div className="tbl-wrap"><table className="tbl">
                <colgroup><col className="pidana-upt-col" /></colgroup>
                {visibleGroups.map(({ label, columns }) => (
                  <colgroup key={label}>
                    {columns.map(([key]) => <col key={key} className={key === 'belum' ? 'pidana-unclassified-col' : undefined} />)}
                  </colgroup>
                ))}
                <thead>
                  <tr><th className="l pidana-upt" rowSpan={2}>UPT</th>
                    {visibleGroups.map(({ label, columns, index, hidden }) => (
                      <th className="grp pidana-boundary" key={label} scope="colgroup" colSpan={columns.length}>
                        {activeGroup ? label : (
                          <button type="button" className="pidana-category-button" onClick={() => setFocusId(categoryKey(index))}
                            aria-label={`Lihat semua perkara kategori ${label}`}>
                            {label}{hidden > 0 && <span className="pidana-more-count">+{hidden}</span>}
                          </button>
                        )}
                      </th>
                    ))}
                  </tr>
                  <tr>{cases.map(({ key, name, boundary }) => <th className={columnClass(boundary)} key={key} scope="col">{key === 'belum' ? 'Jumlah' : name}</th>)}</tr>
                </thead>
                <tbody>{pageRows.map((row) => <tr key={row.id}><td className="l">{row.nama}</td>
                  {cases.map(({ key, boundary }) => <td className={columnClass(boundary)} key={key}>{show(row[key])}</td>)}
                </tr>)}
                  {!rows.length && <tr><td className="status" colSpan={cases.length + 1}>Belum ada data UPT yang cocok.</td></tr>}
                </tbody>
                <tfoot><tr className="total"><td className="l">Total Kanwil</td>
                  {cases.map(({ key, boundary }) => <td className={columnClass(boundary)} key={key}>{show(totals[key])}</td>)}
                </tr><tr className="pidana-share"><th className="l" scope="row">Komposisi Kanwil</th>
                  {cases.map(({ key, boundary }) => <td className={columnClass(boundary)} key={key}>{totals[key] == null || !d.kpi.total ? '—' : pc(totals[key] * 100 / d.kpi.total, 1)}</td>)}
                </tr></tfoot>
              </table></div>
            )}</TvPages>
          </div>
        </FocusSection>
      </div>
    </>
  );
}
