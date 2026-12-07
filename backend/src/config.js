import 'dotenv/config';
const jwtSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET produksi harus berisi minimal 32 karakter');
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: jwtSecret || 'dev-secret-change-me',
  jwtExpires: process.env.JWT_EXPIRES || '12h',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 5,
  storeImportFiles: process.env.STORE_IMPORT_FILES === 'true',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'tv_display',
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true, verifyIdentity: true } } : {}),
  },
};
