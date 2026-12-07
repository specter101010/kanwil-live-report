import { TvPages } from './TvPages.jsx';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';

import { n } from './fmt.js';

/**
 * Shared dashboard controls.
 * Keep the existing public API so dashboard pages can continue using
 * TvCtx, useExpand, useLimit, and MoreBtn without changes.
 */
export const LIMIT = 10;

export const TvCtx = createContext({
  expanded: false,
  toggle: () => {},
  focusId: null,
  setFocusId: () => {},
});

export const useExpand = () => useContext(TvCtx);

export const useLimit = (rows = [], limit = LIMIT) => {
  const { expanded } = useExpand();
  return expanded ? rows : rows.slice(0, limit);
};

export function MoreBtn({ total = 0, limit = LIMIT }) {
  const { expanded, toggle } = useExpand();

  if (total <= limit) return null;

  return (
    <button
      type="button"
      className="more"
      aria-expanded={expanded}
      onClick={(event) => {
        event.stopPropagation();
        toggle();
      }}
    >
      {expanded ? `Ringkas · ${limit} data` : `Tampilkan semua · ${total} data`}
    </button>
  );
}

/* ------------------------------ Icons ------------------------------ */

const P = {
  expand: <path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  pie: <><path d="M10 3a9 9 0 1 0 11 11H10z" /><path d="M14 3v7h7a9 9 0 0 0-7-7Z" /></>,
  beef: <><path d="M7 7C3 8 2 12 4 16s7 5 10 2l5-5c3-3 1-8-3-8-3 0-5 2-9 2Z" /><path d="M7 13c0 2 2 3 4 2" /></>,
  fish: <path d="M3 12 7 8v3c5-6 10-5 15 1-5 6-10 7-15 1v3l-4-4Zm15 0h.01" />,
  trees: <path d="m10 3-6 8h3l-4 6h14l-4-6h3l-6-8Zm0 14v4m8-15 4 7h-3l3 5h-3v3" />,
  sprout: <path d="M12 21v-7m0 1C6 15 3 12 3 6c6 0 9 3 9 9Zm0-2c0-6 3-9 9-9 0 6-3 9-9 9Z" />,
  'check-circle': <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  wheat: <path d="M12 21V9m0 0c0-3 2-5 5-5 0 3-2 5-5 5Zm0 4c0-3-2-5-5-5 0 3 2 5 5 5Zm0 4c0-2.5 1.8-4 4.5-4 0 2.5-1.8 4-4.5 4ZM5 21h14" />,
  coin: <><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><circle cx="12" cy="12" r="2.8" /><path d="M6 12h.01M18 12h.01" /></>,
  users: <><circle cx="9" cy="8" r="3.4" /><path d="M2.8 20c0-3.5 2.8-5.8 6.2-5.8s6.2 2.3 6.2 5.8" /><circle cx="17.2" cy="9" r="2.5" /><path d="M17 14.2c2.5 0 4.4 1.7 4.4 4.3" /></>,
  wallet: <><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3" /><path d="M3 7.5V18a2 2 0 0 0 2 2h14a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 19 8H5.5A2.5 2.5 0 0 1 3 7.5Z" /><circle cx="16.5" cy="13.5" r="1.1" /></>,
  bag: <path d="M5 8h14l-1 12H6L5 8Zm4 0V6.5a3 3 0 0 1 6 0V8" />,
  store: <path d="m4 9 1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.3 3 2.7 3S9.3 10.7 9.3 9c0 1.7 1.3 3 2.7 3s2.7-1.3 2.7-3c0 1.7 1.3 3 2.7 3S20 10.7 20 9M10 20v-5h4v5" />,
  chart: <path d="M4 20V10m6 10V4m6 16v-7m6 7H2" />,
  trend: <path d="m3 17 6-6 4 4 8-8m-6 0h6v6" />,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V13m0 3.5v.5" /></>,
  shield: <path d="m12 3 8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Zm0 5v5m0 3v.5" />,
  pill: <path d="M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7l-10 10Zm-2-12 7 7" />,
  scale: <path d="M12 3v18M6 21h12M4 7h16M4 7l-2.5 7a3.5 3.5 0 0 0 5 0L4 7Zm16 0-2.5 7a3.5 3.5 0 0 0 5 0L20 7Z" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Zm0 14a2 2 0 0 1 2-2h13" />,
  cap: <path d="m2 9 10-5 10 5-10 5L2 9Zm4 2.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v4m8-4v4m-8 7h3m2 0h3m-8 3h3" />,
  pin: <><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  trophy: <path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v1a3 3 0 0 0 3 3m9-4h4v1a3 3 0 0 1-3 3m-5 3v4m-4 3h8m-6-3h4" />,
  percent: <><path d="M19 5 5 19" /><circle cx="7" cy="7" r="2" /><circle cx="17" cy="17" r="2" /></>,
  flag: <path d="M5 21V4m0 0h11l-2 4 2 4H5" />,
  doc: <path d="M7 3h8l4 4v14H7zM15 3v4h4m-9 5h6m-6 4h6" />,
  hourglass: <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9m10-18c0 5-5 6-5 9s5 4 5 9" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  box: <path d="m3 7.5 9-4.5 9 4.5v9L12 21l-9-4.5v-9Zm0 0 9 4.5 9-4.5M12 12v9" />,
};

export function Icon({ name = 'chart', size = 24, className = '' }) {
  return (
    <svg
      className={`ico ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {P[name] || P.chart}
    </svg>
  );
}

/* --------------------------- Value display -------------------------- */

export function Num({ to = 0, fmt = n, ms = 1100 }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setValue(to);
      return undefined;
    }

    let frame;
    let start;

    const step = (time) => {
      if (start === undefined) start = time;
      const progress = Math.min(1, (time - start) / Math.max(ms, 1));
      const eased = 1 - (1 - progress) ** 3;
      setValue(to * eased);
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, ms]);

  return fmt(Math.round(value));
}

export function Fit({
  children,
  base = 56,
  w = 300,
  len,
  min = 20,
  className = '',
}) {
  const length = len ?? String(children ?? '').length;
  const fontSize = Math.max(min, Math.min(base, w / (Math.max(length, 1) * 0.56)));

  return (
    <span className={className} style={{ '--fit-size': `${fontSize}px` }}>
      {children}
    </span>
  );
}

/* --------------------------- Dashboard cards ------------------------ */

export function Kpi({
  label,
  value,
  unit,
  sub,
  tone,
  icon = 'chart',
  count,
  fmt = n,
  w = 300,
  base = 54,
  onFocusRequest,
}) {
  const { focusId, setFocusId } = useExpand();
  const id = useId();
  const focused = focusId === id;

  const toggleFocus = () => setFocusId(focused ? null : id);

  return (
    <button
      type="button"
      className={`kpi focus-target${focused ? ' focus-active' : ''}${tone ? ` t-${tone}` : ''}`}
      aria-label={`Fokus pada ${label}`}
      aria-pressed={focused}
      onClick={onFocusRequest ?? toggleFocus}
    >
      <span className="kpi-ico"><Icon name={icon} size={30} /></span>
      <span className="kpi-txt">
        <span className="kpi-label">{label}</span>
        <span className="kpi-value">
          <Fit base={base} w={w} len={String(value ?? count ?? '').length}>
            {count !== undefined ? <Num to={count} fmt={fmt} /> : value}
          </Fit>
          {unit && <small>{unit}</small>}
        </span>
        {sub && <span className="kpi-sub">{sub}</span>}
      </span>
      {focused && <span className="focus-close" aria-hidden="true">× <span>Tutup fokus</span></span>}
    </button>
  );
}

export function FocusSection({ label, focusKey, className = '', style, children }) {
  const { focusId, setFocusId } = useExpand();
  const generatedId = useId();
  const id = focusKey ?? generatedId;
  const focused = focusId === id;
  const toggleFocus = () => setFocusId(focused ? null : id);

  function handleClick(event) {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('.focus-target') !== event.currentTarget) return;
    if (event.target.closest('button, input, select, textarea, option, label, a, [role="button"]')) return;
    if (window.getSelection()?.isCollapsed === false) return;
    if (!focused) toggleFocus();
  }

  return (
    <section
      className={`focus-target ${className}${focused ? ' focus-active' : ''}`}
      style={style}
      aria-label={label}
      onClick={handleClick}
    >
      {children}
      <button
        type="button"
        className="section-focus-btn"
        aria-label={focused ? `Tutup fokus: ${label}` : `Fokus: ${label}`}
        aria-pressed={focused}
        onClick={toggleFocus}
      >
        <Icon name={focused ? 'close' : 'expand'} size={18} />
      </button>
    </section>
  );
}

/* ------------------------------ Charts ------------------------------ */

export function Donut({
  segments = [],
  size = 250,
  thick = 46,
  center,
  sub,
}) {
  const total = useMemo(
    () => segments.reduce((sum, segment) => sum + Math.max(0, segment.value || 0), 0),
    [segments],
  );
  const radius = (size - thick) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  if (!total) {
    return (
      <div className="donut donut-empty" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth={thick} />
        </svg>
        <div className="donut-c"><b>{center ?? '—'}</b>{sub && <span>{sub}</span>}</div>
      </div>
    );
  }

  return (
    <div
      className="donut"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Diagram donat dengan total ${total}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={thick}
        />
        {segments.map((segment, index) => {
          const value = Math.max(0, segment.value || 0);
          const length = (value / total) * circumference;
          const currentOffset = offset;
          offset += length;

          if (!value) return null;

          return (
            <circle
              key={`${segment.label || 'segment'}-${index}`}
              className="donut-seg"
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color || 'var(--m)'}
              strokeWidth={thick}
              strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
              strokeDashoffset={-currentOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            >
              <title>{`${segment.label || `Bagian ${index + 1}`}: ${value}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="donut-c"><b>{center ?? total}</b>{sub && <span>{sub}</span>}</div>
    </div>
  );
}

export function Legend({ items = [] }) {
  if (!items.length) return <p className="chart-empty">Belum ada data untuk ditampilkan.</p>;

  return (
    <ul className="legend">
      {items.map((item, index) => (
        <li key={`${item.label || 'legend'}-${index}`}>
          <i style={{ background: item.color || 'var(--m)' }} aria-hidden="true" />
          <span className="lg-l">{item.label}</span>
          <b>{item.value}</b>
          {item.extra && <em>{item.extra}</em>}
        </li>
      ))}
    </ul>
  );
}

export function HBars({
  rows = [],
  color = 'var(--m)',
  fmt = n,
  labelW = 200,
  max,
  gap = 6,
  size = 20,
  hi = 0,
}) {
  const maximum = max ?? Math.max(1, ...rows.map((row) => row.value || 0));

  if (!rows.length) return <p className="chart-empty">Belum ada data untuk ditampilkan.</p>;

  return (
    <TvPages rows={rows} size={LIMIT}>{(pageRows, offset) => (
    <div
      className="hbars has-hl"
      style={{ '--lw': `${labelW}px`, '--gap': `${gap}px`, fontSize: size }}
    >
      {pageRows.map((row, index) => {
        const value = Math.max(0, row.value || 0);
        const width = Math.max((value / maximum) * 100, value > 0 ? 1.5 : 0);

        return (
          <div
            className={`hb${row.muted ? ' muted' : ''}${offset + index === hi ? ' hl' : ''}`}
            key={`${row.label || 'row'}-${index}`}
            title={`${row.label}: ${row.tag || row.right || fmt(value)}`}
          >
            <span className="hb-l" title={row.label}>{row.label}</span>
            <span className="hb-t" aria-hidden="true">
              <i
                className="hb-f"
                style={{
                  width: `${width}%`,
                  background: row.color || color,
                  animationDelay: `${index * 25}ms`,
                }}
              />
            </span>
            <b className="hb-v">
              {row.tag ? <em className="tag">{row.tag}</em> : (row.right ?? fmt(value))}
            </b>
          </div>
        );
      })}
    </div>
    )}</TvPages>
  );
}

export function StackedBars({
  rows = [],
  keys = [],
  labelW = 180,
  size = 19,
  gap = 5,
}) {
  const maximum = Math.max(
    1,
    ...rows.map((row) => (row.vals || []).reduce((sum, value) => sum + value, 0)),
  );

  if (!rows.length) return <p className="chart-empty">Belum ada data untuk ditampilkan.</p>;

  return (
    <TvPages rows={rows} size={LIMIT}>{(pageRows, offset) => (
    <div
      className="hbars stacked has-hl"
      style={{ '--lw': `${labelW}px`, '--gap': `${gap}px`, fontSize: size }}
    >
      {pageRows.map((row, index) => {
        const values = row.vals || [];
        const total = values.reduce((sum, value) => sum + value, 0);

        return (
          <div
            className={`hb${offset + index === 0 ? ' hl' : ''}`}
            key={`${row.label || 'row'}-${index}`}
            title={`${row.label}: ${n(total)}`}
          >
            <span className="hb-l" title={row.label}>{row.label}</span>
            <span className="hb-t" style={{ background: 'transparent' }} aria-hidden="true">
              <span
                className="hb-stack"
                style={{
                  width: `${(total / maximum) * 100}%`,
                  animationDelay: `${index * 25}ms`,
                }}
              >
                {values.map((value, valueIndex) => (
                  value > 0 && (
                    <i
                      key={`${keys[valueIndex]?.label || 'value'}-${valueIndex}`}
                      style={{
                        flex: value,
                        background: keys[valueIndex]?.color || 'var(--m)',
                      }}
                    />
                  )
                ))}
              </span>
            </span>
            <b className="hb-v">{n(total)}</b>
          </div>
        );
      })}
    </div>
    )}</TvPages>
  );
}

export function Columns({ items = [], fmt = n, height = 190 }) {
  const maximum = Math.max(1, ...items.map((item) => item.value || 0));

  if (!items.length) return <p className="chart-empty">Belum ada data untuk ditampilkan.</p>;

  return (
    <div className="cols" style={{ '--h': `${height}px` }}>
      {items.map((item, index) => {
        const barHeight = item.flag
          ? 6
          : Math.max(((item.value || 0) / maximum) * 100, 2);

        return (
          <div
            className={`col${item.flag ? ' flag' : ''}`}
            key={`${item.label || 'column'}-${index}`}
            title={`${item.label}: ${item.flag || fmt(item.value || 0)}`}
          >
            <span className="col-v">{item.flag || fmt(item.value || 0)}</span>
            <span className="col-bar" aria-hidden="true">
              <i
                style={{
                  height: `${barHeight}%`,
                  animationDelay: `${index * 50}ms`,
                }}
              />
            </span>
            <span className="col-l">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export const Dot = ({ color }) => (
  <i className="dot" style={{ background: color || 'var(--m)' }} aria-hidden="true" />
);

export function StatusTag({ status }) {
  if (status === 'nihil') return <em className="tag nihil">NIHIL</em>;
  if (status === 'belum') return <em className="tag belum">BELUM LAPOR</em>;
  return null;
}
