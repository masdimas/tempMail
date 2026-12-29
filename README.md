# TempMail Free v2 — Vercel (Zero Cost, Tanpa Error CORS)

Email generator sementara yang **100% gratis** tanpa custom domain, tanpa database, tanpa API key, dan tanpa environment variable.

## Kenapa v2 ini pakai `/api/mail.js`?
- Request dari browser hanya memanggil **`/api/mail`** (same-origin) → **0 error CORS**.
- Server Vercel yang meneruskan request ke **Guerrilla Mail Public API** (`https://api.guerrillamail.com/ajax.php`) → **tidak terblokir ISP lokal**.

## Cara Deploy / Update di Vercel
1. Timpa isi repo GitHub lu dengan seluruh isi folder `vercel-temp-mail-free` ini (pastikan folder `api/`, `public/`, `package.json`, dan `vercel.json` ikut semua).
2. Push lewat **GitHub Desktop** → Vercel akan otomatis redeploy.
3. Pengaturan Vercel:
   - Framework Preset: **Other**
   - Build Command: *(kosongkan)*
   - Output Directory: `public`
   - Environment Variables: *(kosongkan)*

> Catatan: Kalau mau tes di lokal, jangan pakai Live Server (karena Live Server tidak menjalankan folder `api/`). Pakai `npx vercel dev` di Terminal, atau langsung push ke Vercel.
