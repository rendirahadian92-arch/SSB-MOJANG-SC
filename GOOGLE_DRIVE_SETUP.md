# Setup Google Drive Storage

Integrasi ini memakai Google Apps Script sebagai endpoint upload. File JSON service account jangan dimasukkan ke file HTML/JS karena aplikasi berjalan di browser dan credential akan bocor.

## 1. Buat Endpoint Upload

1. Buka [Google Apps Script](https://script.google.com/).
2. Buat project baru.
3. Tempel isi file `google_drive_upload_api.gs`.
4. Token sudah disiapkan otomatis:

```text
SSB_MOJANG_DRIVE_2026_9f7c2a15WH
```

   Biarkan sama dengan token di halaman pengaturan sistem.
5. Pastikan `DEFAULT_ROOT_FOLDER_ID` berisi:

```text
15WHhxVUmQY919-aMt2MMcLfyXdIKmqoZ
```

6. Deploy sebagai **Web app**.
7. Pilih **Execute as: Me**.
8. Pilih akses **Anyone** atau **Anyone with the link**.
9. Salin URL Web App yang berakhiran `/exec`.

## 2. Isi Pengaturan Aplikasi

Masuk ke halaman `pengaturan_sistem.html`, lalu isi:

- `Folder Root Google Drive`: `15WHhxVUmQY919-aMt2MMcLfyXdIKmqoZ`
- `URL Web App Upload Drive`: `https://script.google.com/macros/s/AKfycbxJ3FMcpGNdRQm4XPyDhZID7dw99IJFUL7zMfaKF726ZTtrAUoCcVn2zbABATmNOwfyWQ/exec`
- `Token Upload Drive`: `SSB_MOJANG_DRIVE_2026_9f7c2a15WH`
- `Akses File Drive`: pilih "Siapa pun dengan link bisa lihat" agar gambar bisa tampil di aplikasi

## 3. Struktur Folder Drive

Endpoint akan membuat subfolder otomatis di dalam folder root:

- `foto_atlet`
- `foto_pelatih`
- `laporan_spp`
- `qris`
- `foto_kegiatan`
- `foto_kegiatan_latihan`
- `foto_kegiatan_sparing`
- `foto_kegiatan_kompetisi`
- `desain_baju`
- `foto_atlet`
- `dokumen_lain`

Untuk bukti SPP, foldernya dibuat berlapis seperti `laporan_spp/2026/mei/Nama Atlet`.
Untuk kegiatan, foldernya dibuat terpisah per jenis, bulan, dan tanggal seperti `foto_kegiatan_latihan/2026/05_mei/2026-05-26 Latihan U-13`.
Halaman `galeri_foto.html` membaca foto dari data kegiatan yang sama, jadi atlet dapat melihat dan download foto tanpa akses edit.

## Catatan JSON Service Account

JSON dari Google Cloud hanya aman dipakai di backend seperti Cloud Run, Cloud Functions, atau server pribadi. Untuk aplikasi HTML statis, gunakan Apps Script di atas atau buat backend terpisah agar private key tidak pernah terkirim ke browser.
