# KelasKu — Versi Lengkap v2 (Dashboard + Hari Libur/Kegiatan + Pengaturan Terpadu + 7 Modul Inti)
Instansi Uji Coba Awal: **MI Salafiyah Wareng**

## Pembaruan Utama di Versi Ini
- **Menu Dashboard (Halaman Utama Baru):** Menjadi beranda pertama saat login (`modulAktif: "dashboard"`). Menampilkan jadwal mengajar hari ini (atau pilih tanggal/hari lain Senin–Sabtu), sinkronisasi otomatis materi terakhir dari `jurnalMengajar`, status PR/tugas aktif beserta tenggat dari `tugas`, banner otomatis Hari Libur / Kegiatan Sekolah, serta tombol pintas langsung ke Presensi, Jurnal Mengajar, dan Pelacak Tugas.
- **Hari Libur & Kegiatan Sekolah (`hariLiburKegiatan`):** Mendukung mode offline (`tulisDenganOffline`), kategori (*Libur Nasional/Sekolah*, *Rapat Guru*, *Kegiatan Sekolah/Lomba*), ikut dalam Backup/Restore JSON di Modul Sistem, dan menampilkan pengingat otomatis di Modul Presensi serta Dashboard.
- **Menu Pengaturan Terpadu:**
  - *Akun & Profil:* Ubah nama guru, nama madrasah/sekolah, unggah/tautkan logo resmi (`logoHelper.js`), serta ganti kata sandi Firebase Auth.
  - *Jadwal Mengajar Guru (`jadwalMengajarGuru`):* Input, edit, dan hapus jadwal mengajar per hari (Senin–Sabtu), jam ke-/waktu, kelas, dan mapel — tersinkron langsung ke Dashboard.
  - *Pengaturan Umum:* Tema Gelap/Terang, manajemen Mata Pelajaran (`KelolaMapelPanel`), Hari Libur & Kegiatan Sekolah, serta akses cepat Tahun Ajaran aktif.

## Daftar 7 Modul Inti (Tetap Utuh)
1. `src/modules/modul-kelas-siswa` — Login Username/Password, Profil + Logo Sekolah, Tahun Ajaran, Multi-Kelas, Data Siswa, Import/Export Excel + Cegah Nama Ganda, Daftar Mapel.
2. `src/modules/modul-presensi` — Absensi Cepat 1-Tap, Peringatan Hari Libur/Kegiatan Otomatis, Catatan Ketidakhadiran, Rekap Bulanan/Semester, Early Warning Alpa.
3. `src/modules/modul-akademik` — Buku Nilai Fleksibel, Kalkulator Nilai Akhir + Bobot + KKTP/KKM, Jurnal Mengajar Harian, Pelacak Tugas/PR.
4. `src/modules/modul-kurikulum` — Bank TP & ATP, Pelacak Remedial & Pengayaan, Progres Target Kurikulum, Laci Materi.
5. `src/modules/modul-walikelas` — Buku Kasus / Anekdot, Konseling & Home Visit (PIN SHA-256), Kas Kelas, Jadwal Pelajaran & Piket, Prestasi & Ekskul.
6. `src/modules/modul-laporan` — Export PDF & Excel Siap Cetak berkop Logo & Nama Sekolah, Kartu Laporan Siswa (PDF & PNG).
7. `src/modules/modul-sistem` — Offline-First, Generator Deskripsi Rapor, Dark Mode & PWA, Kloning Tahun Ajaran 1-Klik, Backup & Restore JSON (termasuk `hariLiburKegiatan` & `jadwalMengajarGuru`), Feedback.

## Cara Memperbarui di GitHub & Vercel
1. Ekstrak file `kelasku-lengkap-v2.zip`.
2. Buka repositori GitHub `kelasku` Anda → klik **Add file** → **Upload files**.
3. Seret seluruh isi folder hasil ekstrak (termasuk folder `public` dan `src`, tanpa folder pembungkusnya) → klik **Commit changes**.
4. Vercel akan otomatis membangun ulang aplikasi. 6 Environment Variables Firebase tidak perlu diisi ulang.
