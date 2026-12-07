import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api, qs } from '../api.js';
import { Field, MOD, useFetch } from '../ui.jsx';
import { useAuth } from '../App.jsx';

const reportFields = new Set(['periode', 'bulan', 'tanggal', 'kode_upt', 'status']);
const detailLists = {
  program: ['Berjalan', 'Proses Kerja Sama', 'Menunggu Tahun Ajaran Baru', 'Belum Ada'],
};
const types = { periode: 'month', bulan: 'month', tanggal: 'date' };
const textKeys = new Set(['produk', 'mitra', 'mulai']);
const decimals = new Set(['hasil', 'omzet', 'upah']);
const requiredDetails = new Set(['bidang', 'produk', 'terjual', 'total']);
const programKeys = ['berjalan', 'proses', 'menunggu', 'belum_ada'];
const detailSections = {
  pangan: [['Produksi dan hasil penjualan', 'bidang hasil omzet wbp upah']],
  umkm: [['Produk dan stok', 'produk kluster terjual sisa omzet']],
  pidana: [
    ['Jumlah penghuni', 'total jumlah_narapidana overstaying'],
    ['Narkotika', 'bandar pengedar pengguna'],
    ['Pidsus non-narkotika', 'teroris tipikor trafficking money_laundering illegal_logging illegal_fishing pidsus_lain'],
    ['Pidana umum', 'pembunuhan pencurian penggelapan uupa pelecehan_seksual penipuan penganiayaan perampokan pidum_lain'],
  ],
  pendidikan: [
    ['Jumlah penghuni', 'napi tahanan'],
    ['Jenjang pendidikan', 'buta_huruf tidak_tamat_sd sd smp sma d3 s1'],
    ['Peserta dan lulusan', 'paket_a paket_b paket_c lulus_a lulus_b lulus_c'],
    ['Program dan kerja sama', 'program mulai mitra'],
  ],
};
const hints = {
  mulai: 'Gunakan YYYY-MM-DD atau tahun saja.',
  omzet: 'Rupiah penuh. Contoh 150000.',
  pidum_lain: 'Isi jika sumber hanya mencatat total tanpa rincian.',
};

function ReportField({ column, value, change, options, clusterDefault }) {
  const { key, header } = column;
  const required = reportFields.has(key) || requiredDetails.has(key) || key === 'omzet' && column.requireOmzet || key === 'kluster' && !clusterDefault;
  const type = types[key] || (textKeys.has(key) ? 'text' : 'number');
  return (
    <Field label={header + (required ? ' *' : '')} hint={hints[key]}>
      {options ? (
        <select required={required} value={value ?? ''} onChange={(event) => change(event.target.value)}>
          <option value="">{key === 'kluster' && clusterDefault ? 'Tidak diklasifikasikan' : 'Pilih ' + header.toLowerCase()}</option>
          {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      ) : (
        <input required={required} type={type} min={type === 'number' ? 0 : undefined}
          step={type === 'number' ? (decimals.has(key) ? '0.01' : '1') : undefined}
          maxLength={{ produk: 120, mitra: 150, mulai: 30 }[key]}
          placeholder={key === 'mulai' ? 'YYYY-MM-DD' : undefined}
          value={value ?? ''} onChange={(event) => change(type === 'number' && event.target.value !== '' ? event.target.valueAsNumber : event.target.value)} />
      )}
    </Field>
  );
}

function ReportForm({ module }) {
  const { data: columns, loading, error } = useFetch(`/imports/manual/${module}`);
  const { data: upts } = useFetch('/master/upt');
  const { data: bidang } = useFetch(module === 'pangan' ? '/master/bidang' : null);
  const { data: kluster } = useFetch(module === 'umkm' ? '/master/kluster' : null);
  const [report, setReport] = useState({ status: 'ADA' });
  const [details, setDetails] = useState([{ id: 1 }]);
  const [nextId, setNextId] = useState(2);
  const [sumber, setSumber] = useState('');
  const [cakupan, setCakupan] = useState('');
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  const [issues, setIssues] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const periodKey = { pangan: 'periode', umkm: 'bulan' }[module] || 'tanggal';
  const repeatable = module === 'pangan' || module === 'umkm';

  async function loadReport() {
    setBusy(true);
    setMessage('');
    setIssues([]);
    setFailed(false);
    try {
      const existing = await api.get(`/imports/manual/${module}/report${qs({ upt: report.kode_upt, period: report[periodKey] })}`);
      setReport({ ...report, status: existing.status === 'nihil' ? 'NIHIL' : 'ADA' });
      setDetails(existing.rows.length ? existing.rows.map((row, i) => ({ ...row, id: i + 1 })) : [{ id: 1 }]);
      setNextId(Math.max(2, existing.rows.length + 1));
      setSumber(existing.meta?.sumber || '');
      setCakupan(existing.meta?.cakupan || '');
      setLoaded(true);
      setMessage(existing.status ? 'Laporan dari database dimuat. Periksa seluruh rincian sebelum menyimpan.' : 'Belum ada laporan untuk UPT dan periode ini.');
    } catch (error) {
      setFailed(true);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function changeReport(key, value) {
    setReport({ ...report, [key]: value });
    if (key === periodKey || key === 'kode_upt') {
      setLoaded(false);
      setMessage('');
      setIssues([]);
      setDetails([{ id: 1 }]);
      setNextId(2);
      setSumber('');
      setCakupan('');
    }
  }

  async function review(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setFailed(false);
    setIssues([]);
    try {
      const rows = report.status === 'NIHIL' ? [report] : details.map(({ id, ...row }) => ({
        ...row, ...report,
        ...(module === 'umkm' ? { kluster: row.kluster || 'Tidak diklasifikasikan' } : {}),
      }));
      setPreview(await api.post(`/imports/manual/${module}`, { rows, sumber, cakupan }));
    } catch (error) {
      setFailed(true);
      setMessage(error.message);
      setIssues(error.data?.rows?.filter((row) => row.status !== 'valid') ?? []);
    } finally {
      setBusy(false);
    }
  }

  async function complete(action) {
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      await api.post(`/imports/session/${preview.session_id}/${action}`);
      setPreview(null);
      if (action === 'confirm') {
        setLoaded(false);
        setMessage('Laporan tersimpan. TV memperbarui data jika periode ini sedang tayang.');
      }
    } catch (error) {
      setFailed(true);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading || !columns) return <p>{error || 'Memuat formulir…'}</p>;
  const clusterDefault = kluster?.some(({ nama }) => nama === 'Tidak diklasifikasikan');
  const options = {
    kode_upt: (upts ?? []).filter((u) => Number(u.is_active)).map((u) => [u.kode, u.nama_singkat || u.nama]),
    bidang: (bidang ?? []).map((item) => [item.kode, item.nama]),
    kluster: (kluster ?? []).filter(({ nama }) => nama !== 'Tidak diklasifikasikan').map((item) => [item.nama, item.nama]),
    status: [['ADA', 'Ada data'], ['NIHIL', 'Nihil']],
    program: detailLists.program.map((item, i) => [programKeys[i], item]),
  };

  return (
    <div className="manual-entry">
      <div className="page-head"><div><h1>Input manual {MOD[module].label}</h1><p>Satu laporan untuk satu UPT dan periode.</p></div>
        <Link className="btn" to={`/data/${module}`}>Kembali ke data</Link></div>
      {message && <p className={`alert ${failed ? 'err' : 'info'}`} role={failed ? 'alert' : 'status'}>{message}</p>}
      {issues.length > 0 && <ul className="alert err">{issues.map((row) => <li key={row.row}>Baris {row.row}: {row.message}</li>)}</ul>}
      {preview ? (
        <section className="card">
          <h2>Konfirmasi laporan</h2>
          <p><strong>{options.kode_upt.find(([code]) => code === report.kode_upt)?.[1]}</strong> · {report[periodKey]} · {report.status === 'NIHIL' ? 'Nihil' : 'Ada data'}</p>
          <p>{preview.summary.valid_rows} baris valid. {preview.summary.to_update > 0 && 'Laporan lama untuk UPT dan periode ini akan diganti seluruhnya.'}</p>
          {preview.rows.some((row) => row.warn) && <ul>
            {preview.rows.filter((row) => row.warn).map((row) => <li key={row.row}>{row.warn}</li>)}
          </ul>}
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => complete('cancel')}>Kembali ke formulir</button>
            <button className="btn primary" disabled={busy} onClick={() => complete('confirm')}>Simpan laporan</button>
          </div>
        </section>
      ) : (
        <form onSubmit={review}>
          <fieldset disabled={busy} className="manual-fields">
            <section className="card manual-card">
              <h2>Identitas laporan</h2>
              <div className="form-grid">
                {['kode_upt', periodKey, 'status'].map((key) => <ReportField key={key}
                  column={{ ...columns.find((column) => column.key === key), ...(key === 'kode_upt' ? { header: 'Nama UPT' } : {}) }}
                  value={report[key]} options={options[key]} change={(value) => changeReport(key, value)} />)}
              </div>
              <div className="manual-load">
                <button type="button" className="btn" disabled={!report.kode_upt || !report[periodKey]} onClick={loadReport}>Muat dari database</button>
                <small>{loaded ? 'Data sesuai pilihan UPT dan periode.' : 'Muat laporan lama untuk mengedit rincian yang sudah tersimpan.'}</small>
              </div>
              <div className="form-grid">
                <Field label="Sumber data *"><input required minLength={3} maxLength={255} value={sumber} onChange={(event) => setSumber(event.target.value)} /></Field>
                {module === 'pidana' && <Field label="Cakupan"><input maxLength={80} value={cakupan} onChange={(event) => setCakupan(event.target.value)} /></Field>}
              </div>
            </section>
            {report.status === 'NIHIL' ? <p className="alert info">Laporan Nihil hanya menyimpan status. Rincian sebelumnya untuk UPT dan periode ini akan dihapus saat disimpan.</p> : <>
              <p className="manual-note">Kolom bertanda * wajib diisi. Angka 0 berarti tercatat nol. Kosong berarti belum tercatat.</p>
              {details.map((row, index) => (
                <section className="card manual-card" key={row.id}>
                  {repeatable && <header className="manual-detail-head">
                    <h2>{module === 'umkm' ? 'Produk' : 'Bidang'} {index + 1}</h2>
                    {details.length > 1 && <button type="button" className="btn sm" onClick={() => setDetails(details.filter(({ id }) => id !== row.id))}>Hapus baris</button>}
                  </header>}
                  {detailSections[module].map(([title, keys]) => (
                    <fieldset key={title} className="manual-group">
                      <legend>{title}</legend>
                      <div className="form-grid">
                        {keys.split(' ').map((key) => <ReportField key={key}
                          column={{ ...columns.find((column) => column.key === key), requireOmzet: module === 'umkm' }}
                          value={key === 'kluster' && row[key] === 'Tidak diklasifikasikan' ? '' : row[key]} options={options[key]} clusterDefault={clusterDefault} change={(value) => setDetails(details.map((item) => item.id === row.id ? { ...item, [key]: value } : item))} />)}
                      </div>
                    </fieldset>
                  ))}
                </section>
              ))}
            </>}
          </fieldset>
          <div className="row manual-actions">
            {repeatable && report.status === 'ADA' && <button type="button" className="btn" disabled={busy || details.length >= 100} onClick={() => {
              setDetails([...details, { id: nextId }]);
              setNextId(nextId + 1);
            }}>Tambah rincian</button>}
            <button className="btn primary" disabled={busy}>Periksa laporan</button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ManualEntry() {
  const { module } = useParams();
  const { user } = useAuth();
  if (module === 'agenda') return <Navigate to="/agenda" replace />;
  if (!Object.hasOwn(MOD, module) || !['admin', 'operator'].includes(user.role)) return <Navigate to="/admin" replace />;
  return <ReportForm key={module} module={module} />;
}
