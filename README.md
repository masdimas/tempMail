# TempMail Free — Vercel (Zero Cost)

Email generator sementara yang **100% gratis** tanpa custom domain, tanpa database, tanpa API key, dan tanpa environment variable.

## Stack
- **Frontend**: Plain HTML + Tailwind CSS + Alpine.js (JavaScript, tanpa TypeScript/React)
- **Email Provider**: [Mail.gw](https://mail.gw) REST API (`https://api.mail.gw`), dipanggil langsung dari browser
- **Hosting**: Vercel (static hosting)

## Cara Deploy ke Vercel

1. Ekstrak folder `vercel-temp-mail-free` lalu push ke repository GitHub (bisa lewat GitHub Desktop).
2. Import repo ke **Vercel**.
3. Pengaturan project:
   - Framework Preset: **Other**
   - Build Command: *(kosongkan)*
   - Output Directory: `public`
4. Klik **Deploy** — selesai, langsung bisa dipakai.

## Catatan Penting (Sesuai Ketentuan Mail.gw)
- **Rate limit**: 8 request/detik per IP (karena request langsung dari browser, tiap pengunjung memakai kuota IP masing-masing).
- **Atribusi**: Link ke `https://mail.gw` di footer **jangan dihapus** (diwajibkan oleh Terms of Use Mail.gw).
- **Larangan**: Tidak boleh dipakai untuk proxy/mirror API atau dijual ulang sebagai layanan berbayar.
- **Keamanan**: Isi email HTML dirender di dalam `<iframe sandbox="">` supaya aman dari XSS.
- **Sesi**: Alamat email dan token disimpan di `localStorage` browser pengguna.
