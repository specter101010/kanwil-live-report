import { useEffect, useState } from 'react';

// Pagination tampilan. Baris sumber dan urutannya tetap milik slide.
export function TvPages({ rows, size, children }) {
  const [index, setIndex] = useState(0);
  const count = Math.max(1, Math.ceil(rows.length / size));
  const page = index % count;
  const offset = page * size;

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setTimeout(() => setIndex((page + 1) % count), 8000);
    return () => clearTimeout(timer);
  }, [count, page]);

  return (
    <div className="tv-pages">
      {children(rows.slice(offset, offset + size), offset)}
      {count > 1 && (
        <div className="tv-pages-nav">
          <button type="button" onClick={() => setIndex((page + count - 1) % count)} aria-label="Halaman sebelumnya">‹</button>
          <span>Halaman {page + 1} / {count}</span>
          <button type="button" onClick={() => setIndex((page + 1) % count)} aria-label="Halaman berikutnya">›</button>
        </div>
      )}
    </div>
  );
}
