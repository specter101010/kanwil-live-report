import './Agenda.css';
import { TvPages } from '../TvPages.jsx';
import { useMemo, useState } from 'react';
import { FocusSection, Icon } from '../charts.jsx';
import { hariOf, tglPendek, tglPanjang, addDays } from '../fmt.js';

const pad = (v) => String(v).padStart(2, '0');
const toMs = (d, t) => Date.parse(`${d}T${t}:00Z`);          // “jam dinding” dibandingkan sesama jam dinding
const statusOf = (a, now) => {
  if (a.dibatalkan) return 'Dibatalkan';
  const x = `${now.date} ${now.time}`;
  if (x < `${a.tanggal} ${a.jam_mulai}`) return 'Terjadwal';
  return x < `${a.tanggal} ${a.jam_selesai}` ? 'Berlangsung' : 'Selesai';
};
const HARI3 = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function countdown(target, now) {
  const s = Math.max(0, Math.floor((toMs(target.tanggal, target.jam_mulai) - (toMs(now.date, now.time) + Number(now.sec) * 1000)) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sc = s % 60;
  return d > 0 ? { big: `${d} hari ${h} jam`, small: '' } : { big: `${pad(h)}:${pad(m)}:${pad(sc)}`, small: '' };
}

export default function Agenda({ d, now }) {
  const [filterStatus, setFilterStatus] = useState('semua');
  const [cariAgenda, setCariAgenda] = useState('');
  const items = useMemo(() => d.items.map((a) => ({ ...a, status: statusOf(a, now) })), [d.items, now.date, now.time]);
  const today = items.filter((a) => a.tanggal === now.date);
  const live = items.find((a) => a.status === 'Berlangsung');
  const upcoming = items.filter((a) => a.status === 'Terjadwal').sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai));
  const next = upcoming[0];
  // jika hari ini tidak ada agenda → tampilkan agenda terdekat berikutnya (hari itu)
  const listDate = today.length ? now.date : next?.tanggal;
  const list = listDate ? items.filter((a) => a.tanggal === listDate
    && (filterStatus === 'semua' || a.status.toLowerCase() === filterStatus)
    && `${a.kegiatan} ${a.kategori} ${a.lokasi || ''} ${a.pic || ''}`.toLowerCase().includes(cariAgenda.trim().toLowerCase())) : [];
  const week = Array.from({ length: 7 }, (_, i) => addDays(d.week_start, i));
  const cd = next ? countdown(next, now) : null;

  return (
    <>
      <div className="trow agenda-layout">
        <FocusSection className="panel agenda-section tight" label={today.length ? 'Agenda hari ini' : 'Agenda terdekat'} style={{ flex: 1.15 }}>
          <header>
            <div className="panel-heading">
              <span className="p-ico"><Icon name="calendar" size={21} /></span>
              <h3>{today.length ? 'Agenda hari ini' : 'Agenda terdekat'}</h3>
              <span className="note">{listDate ? tglPanjang(listDate) : ''}</span>
            </div>
          </header>
          <div className="panel-body">
            <div className="agenda-tools">
              <input aria-label="Cari agenda" placeholder="Cari kegiatan, lokasi, atau PIC..." value={cariAgenda} onChange={(e) => setCariAgenda(e.target.value)} />
              <select aria-label="Filter status agenda" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="semua">Semua status</option><option value="terjadwal">Terjadwal</option><option value="berlangsung">Berlangsung</option><option value="selesai">Selesai</option><option value="dibatalkan">Dibatalkan</option>
              </select>
            </div>
            {list.length ? (
              <TvPages key={JSON.stringify([listDate, filterStatus, cariAgenda])} rows={list} size={7}>{(pageRows) => (
              <div className="ag-list">
                {!today.length && <div className="foot-note" style={{ padding: '4px 14px' }}>Tidak ada agenda hari ini — menampilkan agenda terdekat berikutnya.</div>}
                {pageRows.map((a) => (
                  <div key={a.id} className={'ag-row ' + a.status.toLowerCase().replace('dibatalkan', 'batal')}>
                    <div className="jam">{a.jam_mulai}<small>s.d. {a.jam_selesai}</small></div>
                    <div style={{ minWidth: 0 }}><div className="nm">{a.kegiatan} {a.penting && <span className="agenda-important">Penting</span>}</div><div className="mt"><span className={'kat k-' + a.kategori.toLowerCase().replace(/[^a-z]/g, '')}>{a.kategori}</span> · {a.lokasi || '-'} · PIC: {a.pic || '-'}</div></div>
                    <span className={'st ' + a.status.toLowerCase()}>{a.status}</span>
                  </div>
                ))}
              </div>
              )}</TvPages>
            ) : <div className="empty">Belum ada agenda terjadwal<small>Tambahkan lewat menu Agenda di panel admin</small></div>}
          </div>
        </FocusSection>
        <div className="col-flex" style={{ width: 640, flex: 'none' }}>
          {live ? (
            <FocusSection label="Agenda sedang berlangsung" className="panel next live" style={{ flex: 1.5 }}>
              <small><Icon name="users" size={24} /> Sedang berlangsung · Mode rapat</small>
              <div className="nm">{live.kegiatan} {live.penting && <span className="agenda-important">Penting</span>}</div>
              <div className="mt">{live.jam_mulai} – {live.jam_selesai} · {live.lokasi || '-'} · PIC: {live.pic || '-'}</div>
              {live.poin_pembahasan ? <div className="poin">{live.poin_pembahasan}</div> : <div className="mt" style={{ marginTop: 'auto' }}>Belum ada poin pembahasan.</div>}
              {next && <div className="mt" style={{ borderTop: '1px solid rgba(255,255,255,.3)', paddingTop: 6 }}>Berikutnya: <b>{next.jam_mulai}</b> {next.kegiatan}</div>}
            </FocusSection>
          ) : next ? (
            <FocusSection label="Agenda berikutnya" className="panel next" style={{ flex: 1.5 }}>
              <small><Icon name="clock" size={24} /> Agenda berikutnya{next.tanggal !== now.date ? ` · ${hariOf(next.tanggal)}, ${tglPendek(next.tanggal)}` : ''}</small>
              <div className="nm">{next.kegiatan} {next.penting && <span className="agenda-important">Penting</span>}</div>
              <div className="mt"><Icon name="clock" size={22} /> {next.jam_mulai} – {next.jam_selesai} &nbsp;<Icon name="pin" size={22} /> {next.lokasi || '-'}</div>
              <div className="mt">{next.kategori} · PIC: {next.pic || '-'}</div>
              <div className="count">{cd.big}<small>lagi</small></div>
            </FocusSection>
          ) : <FocusSection label="Agenda berikutnya" className="panel next" style={{ flex: 1.5 }}><small><Icon name="calendar" size={24} /> Agenda berikutnya</small><div className="nm" style={{ marginTop: 'auto', marginBottom: 'auto' }}>Tidak ada agenda mendatang</div></FocusSection>}
          <FocusSection className="panel agenda-section" label="Agenda minggu ini" style={{ flex: 1 }}>
            <header>
              <div className="panel-heading">
                <span className="p-ico"><Icon name="chart" size={21} /></span>
                <h3>Agenda minggu ini</h3>
                <span className="note">Senin – Minggu</span>
              </div>
            </header>
            <div className="panel-body">
              <div className="week">
                {week.map((day, i) => {
                  const n = items.filter((a) => a.tanggal === day && !a.dibatalkan).length;
                  return (
                    <div key={day} className={'wd' + (day === now.date ? ' today' : day < now.date ? ' past' : '')}>
                      <small>{HARI3[i]}</small><b>{Number(day.slice(8, 10))}</b>
                      <span className="pips">{Array.from({ length: Math.min(n, 6) }).map((_, j) => <i key={j} />)}</span>
                      <span className="cnt">{n ? `${n} agenda` : '—'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </FocusSection>
        </div>
      </div>
      {d.running_text && <div className="ticker"><b>INFO</b><div className="run">{d.running_text}</div></div>}
    </>
  );
}
