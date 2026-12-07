import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

export const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
export const nf = (n, d = 0) => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
export const dt = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '-');
export const dtt = (s) => (s ? dt(s) + ' ' + String(s).slice(11, 16) : '-');
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const periodLabel = (p) => (p ? `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}` : '-');

const STATUS = { ada: ['Ada data', 'green'], nihil: ['NIHIL', 'amber'], belum: ['Belum lapor', 'gray'], Terjadwal: ['Terjadwal', 'blue'], Berlangsung: ['Berlangsung', 'green'], Selesai: ['Selesai', 'gray'], Dibatalkan: ['Dibatalkan', 'red'] };
export const Badge = ({ status, text, color }) => {
  const [t, c] = STATUS[status] || [text || status, color || 'gray'];
  return <span className={`badge ${color || c}`}>{text || t}</span>;
};

export function Modal({ title, onClose, children, wide, footer }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-head"><h3>{title}</h3><button className="btn ghost" onClick={onClose}>✕</button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const Field = ({ label, error, children, hint }) => (
  <label className={'field' + (error ? ' has-error' : '')}>
    <span className="field-label">{label}</span>
    {children}
    {hint && !error && <small className="hint">{hint}</small>}
    {error && <small className="err">{error}</small>}
  </label>
);

export function MoneyInput({ value, onChange, ...rest }) {
  return (
    <div className="money">
      <input type="number" min="0" step="1" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
      <small>{value !== '' && value != null && Number(value) >= 0 ? rp(value) : ''}</small>
    </div>
  );
}

export function Pager({ page, total, limit, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pager">
      <span>{total} data</span>
      <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Sebelumnya</button>
      <span>Hal. {page} / {pages}</span>
      <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Berikutnya ›</button>
    </div>
  );
}

export function useFetch(path, deps = []) {
  const [state, set] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    if (!path) return;
    set((s) => ({ ...s, loading: true }));
    try { set({ data: await api.get(path), loading: false, error: null }); }
    catch (e) { set({ data: null, loading: false, error: e.message }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export const Toast = ({ t, onClose }) => t ? (
  <div className={'toast ' + t.type} onClick={onClose}>{t.msg}</div>
) : null;

export function useToast() {
  const [t, setT] = useState(null);
  const show = useCallback((msg, type = 'ok') => { setT({ msg, type }); setTimeout(() => setT(null), 4500); }, []);
  return [t, show, () => setT(null)];
}

export const MOD = {
  pangan: { label: 'Pangan', color: '#2f7d4f', hint: 'Hasil panen, omzet, WBP bekerja & upah per UPT dan bidang' },
  umkm: { label: 'UMKM', color: '#c26a12', hint: 'Penjualan Gerai Karya Warga Binaan di Lounge Imigrasi' },
  pidana: { label: 'Tindak Pidana', color: '#ab3a3a', hint: 'Komposisi penghuni menurut jenis perkara' },
  pendidikan: { label: 'Pendidikan', color: '#2a62a8', hint: 'Tingkat pendidikan, Paket A/B/C, status kerja sama' },
  agenda: { label: 'Agenda', color: '#5f4a9e', hint: 'Jadwal rapat & kegiatan pimpinan' },
};
export const keyLabel = (module, k) => {
  if (!k) return '-';
  if (module === 'pangan') return periodLabel(k);
  if (module === 'umkm') return `Tahun ${k}`;
  return dt(k);
};
