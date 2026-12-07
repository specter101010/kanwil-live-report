# Frontend — Dashboard TV Kanwil

React + Vite. Font Barlow dibundel (tanpa internet).
```bash
npm install
npm run dev      # admin: http://localhost:5173  (proxy /api -> :4000)
npm run build    # hasil di dist/ (sajikan di belakang reverse proxy yang meneruskan /api ke backend)
```
- **Layar TV** (publik): `/tv` — satu layar 1920×1080 (diskalakan ke TV 16:9), 5 slide.
  Kontrol: `← →` / `1–5` pindah slide, `Spasi` jeda/lanjut, `F` layar penuh. Langsung ke slide: `/tv/umkm`; tanpa putar otomatis: `/tv?rotate=0`.
- **Admin**: login → Beranda, Data per modul (upload Excel), Kelola Agenda, Pengaturan Layar TV, Master.
