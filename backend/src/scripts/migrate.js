import 'dotenv/config';
import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { config } from '../config.js';

const sql = fs.readFileSync(new URL('../../sql/schema.sql', import.meta.url), 'utf8')
  .replaceAll('tv_display', config.db.database);
const conn = await mysql.createConnection({ host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, multipleStatements: true });
await conn.query(sql);
await conn.end();
console.log(`✔ Skema database "${config.db.database}" berhasil dibuat`);
