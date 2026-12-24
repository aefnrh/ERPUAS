# Pengaturan lupa kata sandi (Supabase)

1. Pasang pustaka: `npm install @supabase/supabase-js`
2. Isi SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, dan SUPABASE_SECRET_KEY di `.env`.
3. Authentication > URL Configuration > Site URL: alamat toko (lokal: http://localhost:3000).
4. Authentication > Emails > SMTP Settings: aktifkan custom SMTP (wajib untuk mengirim ke pelanggan).
5. Authentication > Emails > Templates > Reset Password, ganti isinya:

```html
<h2>Atur ulang kata sandi Tumbler Gluglu</h2>
<p><a href="{{ .SiteURL }}/atur-sandi?token_hash={{ .TokenHash }}">Buat kata sandi baru</a></p>
<p>Abaikan email ini bila Anda tidak memintanya.</p>
```
