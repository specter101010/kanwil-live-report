// Menghasilkan sql/seed.sql (untuk diimpor lewat phpMyAdmin / mysql CLI tanpa Node)
import fs from 'node:fs';
import { buildSeedStatements } from './data.js';
const out = new URL('../../sql/seed.sql', import.meta.url);
fs.writeFileSync(out, `-- Seeder data awal (20 UPT). Jalankan SETELAH schema.sql\nUSE tv_display;\n\n${buildSeedStatements().join('\n\n')}\n`);
console.log('✔ sql/seed.sql dibuat');
