import './Pendidikan.css';
import { TvPages } from '../TvPages.jsx';
import { useMemo, useState } from 'react';
import { Kpi, FocusSection, HBars, StackedBars, MoreBtn, useLimit, useExpand, Icon } from '../charts.jsx';
import { n, pc } from '../fmt.js';

const PK = ['var(--tv-accent)', 'var(--tv-chart-2)', 'var(--tv-chart-3)'];
const PROG = [['berjalan', 'Berjalan', 'var(--tv-green)', 'check'], ['proses', 'Proses kerja sama', 'var(--tv-yellow)', 'doc'], ['menunggu', 'Menunggu tahun ajaran baru', 'var(--tv-accent)', 'clock']];

export default function Pendidikan({ d }) {
  const k = d.kpi;
  const { expanded, focusId } = useExpand();
  const [cariSatker, setCariSatker] = useState('');
  const paketFiltered = useMemo(() => d.paket_per_satker.filter((s) => s.nama.toLowerCase().includes(cariSatker.trim().toLowerCase())), [d.paket_per_satker, cariSatker]);
  const limitedPaket = useLimit(paketFiltered);
  const paket = focusId === 'pendidikan-peserta' ? paketFiltered : limitedPaket;
  const programExpanded = expanded || focusId === 'pendidikan-program';
  const lulusan = focusId === 'pendidikan-lulusan' ? d.lulusan : expanded ? d.lulusan.slice(0, 8) : d.lulusan.slice(0, 3);
  const names = (arr) => (programExpanded || arr.length <= 4 ? arr : [...arr.slice(0, 4), `+${arr.length - 4} lainnya`]).join(' · ');
  const top = d.levels.reduce((bi, l, i, a) => (!l.muted && l.value > a[bi].value ? i : bi), 0);
  const lv = d.levels.map((l) => ({ label: l.label, value: l.value, muted: l.muted, color: l.muted ? 'var(--tv-chart-6)' : undefined, right: <>{n(l.value)} <em className="tag">{pc(l.pct, 1)}</em></> }));
  const rest = [...d.program.belum_ada.map((x) => x), ...d.program.belum_lapor.map((x) => `${x} (belum lapor)`)];
  const icons = ['percent', 'trend', 'flag', 'trophy'];
  return (
    <>
      <div className="kpis" style={{ gridTemplateColumns: '1.15fr 1.3fr 1fr 1fr 0.9fr' }}>
        <Kpi icon="users" label="Total WBP" value={n(k.wbp)} count={k.wbp} w={200} sub={<>Napi <b>{n(k.napi)}</b> · Tahanan <b>{n(k.tahanan)}</b></>} />
        <Kpi icon="book" tone="hero" label="Peserta Paket A/B/C" value={n(k.peserta)} count={k.peserta} w={200} sub={<>A <b>{n(k.paket_a)}</b> · B <b>{n(k.paket_b)}</b> · C <b>{n(k.paket_c)}</b></>} />
        <Kpi icon="cap" tone="good" label="Lulus sejak kerja sama" value={n(k.lulus)} count={k.lulus} unit="orang" w={150} />
        <Kpi icon="check" label="Program berjalan" value={`${k.satker_berjalan} dari ${d.total_upt}`} w={170} />
        <Kpi icon="alert" tone="bad" label="WBP buta huruf" value={n(k.buta_huruf)} count={k.buta_huruf} w={120} />
      </div>
      <div className="trow" style={{ flex: 1 }}>
        <FocusSection className="panel pendidikan-section" label="Tingkat pendidikan WBP" style={{ width: 420, flex: 'none' }}>
          <header>
            <div className="panel-heading">
              <span className="p-ico"><Icon name="cap" size={21} /></span>
              <h3>Tingkat pendidikan WBP</h3>
              <span className="note">% dari total WBP</span>
            </div>
          </header>
          <div className="panel-body">
            <HBars rows={lv} labelW={150} size={21} gap={6} fmt={n} hi={top} />
            <small className="foot-note">“Belum terdata” = total WBP − jumlah terdata. Anak Binaan = LPKA.</small>
          </div>
        </FocusSection>
        <FocusSection className="panel pendidikan-section" label="Peserta Paket" focusKey="pendidikan-peserta" style={{ width: 530, flex: 'none' }}>
          <header>
            <div className="panel-heading">
              <span className="p-ico"><Icon name="book" size={21} /></span>
              <h3>Peserta Paket</h3>
              <span className="note">{<>{['A', 'B', 'C'].map((x, i) => <span key={x}><i className="dot" style={{ background: PK[i] }} />{x}</span>)}</>}</span>
            </div>
          </header>
          <div className="panel-body">
            <div className="dash-tools"><input aria-label="Cari satker pendidikan" placeholder="Cari satker..." value={cariSatker} onChange={(e) => setCariSatker(e.target.value)} /><MoreBtn total={paketFiltered.length} /> </div>
            <StackedBars rows={paket.map((s) => ({ label: s.nama + (s.anak ? ' *' : ''), vals: [s.a, s.b, s.c] }))} keys={PK.map((color) => ({ color }))} labelW={215} size={19} gap={3} />
            {d.paket_tanpa_peserta > 0 && <small className="foot-note">{d.paket_tanpa_peserta} satker belum ada peserta · * Anak Binaan</small>}
          </div>
        </FocusSection>
        <div className="col-flex pendidikan-details">
          <FocusSection className="panel pendidikan-section" label="Status program per satker" focusKey="pendidikan-program" style={{ flex: 2.3 }}>
            <header>
              <div className="panel-heading">
                <span className="p-ico"><Icon name="flag" size={21} /></span>
                <h3>Status program per satker</h3>
              </div>
            </header>
            <div className="panel-body">
              <div className="col-flex" style={{ flex: 1, gap: 8 }}>
                {PROG.map(([key, label, color, ico]) => (
                  <div className="prog-box" key={key} style={{ '--c': color }}>
                    <h4><span><Icon name={ico} size={22} />{label}</span><b>{d.program[key].length}</b></h4>
                    {programExpanded && d.program[key].length > 4
                      ? <TvPages rows={d.program[key]} size={4}>{(pageRows) => <p>{names(pageRows)}</p>}</TvPages>
                      : <p>{d.program[key].length ? names(d.program[key]) : '—'}</p>}
                  </div>
                ))}
                {rest.length > 0 && (
                  <TvPages rows={rest} size={4}>{(pageRows) => (
                    <small className="foot-note">Belum ada kerja sama / belum lapor: {pageRows.join(', ')}</small>
                  )}</TvPages>
                )}
              </div>
            </div>
          </FocusSection>
          <FocusSection className="panel pendidikan-section pendidikan-lulusan" label="Lulusan Paket per satker" focusKey="pendidikan-lulusan">
            <header>
              <div className="panel-heading">
                <span className="p-ico"><Icon name="trophy" size={21} /></span>
                <h3>Lulusan Paket per satker</h3>
                <span className="note">lulus ÷ peserta</span>
              </div>
            </header>
            <div className="panel-body">
              <div className="lulus">
                <TvPages rows={lulusan} size={focusId === 'pendidikan-lulusan' ? 10 : 3}>{(pageRows, offset) => pageRows.map((l, i) => <div key={l.nama} className={'lulus-row' + (offset + i === 0 ? ' first' : '')}><span title={l.nama}>{l.nama}</span><b className="num">{n(l.lulus)}</b><em className="tag">{l.rasio == null ? '-' : pc(l.rasio, 0)}</em></div>)}</TvPages>
                {d.lulusan.length > lulusan.length && <small className="foot-note">+{d.lulusan.length - lulusan.length} satker lainnya · tekan T</small>}
                {!d.lulusan.length && <small className="foot-note">Belum ada lulusan</small>}
              </div>
            </div>
          </FocusSection>
        </div>
      </div>
      <PendidikanInsights insights={d.insights} icons={icons} />
    </>
  );
}


function PendidikanInsights({ insights, icons }) {
  return (
    <div className="strip pendidikan-insights">
      {insights.map((item, index) => (
        <FocusSection className={`ins pendidikan-insight${index === 2 ? ' warn' : ''}`} label={item.text} key={item.text}>
          <span className="ins-ico"><Icon name={icons[index]} size={24} /></span>
          <div className="pendidikan-insight-copy">
            <div className="v">{item.value}</div>
            <div className="t">{item.text}</div>
            {item.sub && <div className="t">{item.sub}</div>}
          </div>
        </FocusSection>
      ))}
    </div>
  );
}
