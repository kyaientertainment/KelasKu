# KelasKu — Versi Lengkap (29 Fitur • 7 Modul)
Instansi Uji Coba Awal: **MI Salafiyah Wareng**

## Daftar Modul Aktif (Semua Lengkap)
1. `src/modules/modul-kelas-siswa` — Login Username/Password, Profil + Logo Sekolah, Tahun Ajaran (Tambah/Edit/Arsip/Hapus), Multi-Kelas (Tambah/Edit/Hapus), Data Siswa (Tambah/Edit/Arsip/Pulihkan/Hapus Permanen), Import/Export Excel + Cegah & Rapikan Nama Ganda, serta Pengelola Daftar Mapel (Tambah/Edit/Hapus).
2. `src/modules/modul-presensi` — Absensi Cepat 1-Tap, Catatan Ketidakhadiran, Edit & Hapus Catatan Tanggal, Rekap & Persentase Bulanan/Semester, Early Warning Alpa.
3. `src/modules/modul-akademik` — Buku Nilai Fleksibel (Tambah/Edit/Hapus, terhubung Bank TP & Mapel), Kalkulator Nilai Akhir + Bobot + KKTP/KKM, Jurnal Mengajar Harian (Tambah/Edit/Hapus), Pelacak Tugas/PR (Tambah/Edit/Hapus).
4. `src/modules/modul-kurikulum` — Bank TP & ATP (Tambah/Edit/Hapus), Pelacak Remedial & Pengayaan Otomatis, Progres Target Kurikulum, Laci Materi / Resource Vault (Tambah/Edit/Hapus).
5. `src/modules/modul-walikelas` — Buku Kasus / Catatan Anekdot, Catatan Konseling & Home Visit (Terkunci PIN SHA-256), Manajemen Kas Kelas, Jadwal Pelajaran & Piket, Log Prestasi & Ekskul (semua mendukung Tambah/Edit/Hapus).
6. `src/modules/modul-laporan` — Export PDF & Excel Siap Cetak berkop Logo & Nama Sekolah (Rekap Absensi, Leger Nilai, Jurnal Mengajar, Kas Kelas), serta Kartu Laporan Siswa (PDF & Gambar PNG siap kirim ke orang tua).
7. `src/modules/modul-sistem` — Indikator Offline-First, Generator Deskripsi Rapor Otomatis, Dark Mode & PWA (Manifest + Service Worker), Kloning Tahun Ajaran 1-Klik, Backup & Restore Mandiri (JSON), Feedback & Lapor Bug.

## Cara Memperbarui di GitHub & Vercel
1. Ekstrak file `kelasku-lengkap-v1.zip`.
2. Buka repositori GitHub `kelasku` Anda → klik **Add file** → **Upload files**.
3. Seret seluruh isi folder hasil ekstrak (termasuk folder `public` dan `src`, tanpa folder pembungkusnya) → klik **Commit changes**.
4. Vercel akan otomatis menginstal pustaka tambahan (`jspdf`, `jspdf-autotable`) dan membangun ulang aplikasi. 6 Environment Variables Firebase tidak perlu diisi ulang.
