"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ambilProfilGuru,
  simpanProfilGuru,
  ambilTahunAjaran,
  tambahTahunAjaran,
  ubahStatusArsipTA,
  ambilKelas,
  tambahKelas,
  ambilSiswa,
  tambahSiswa,
  arsipkanSiswa,
  normalisasiNama,
  cariSiswaGanda,
  rapikanSiswaGanda,
  importSiswaDariExcel,
  exportSiswaKeExcel,
  logoutGuru,
} from "../services/kelasSiswaService";

export default function ModulKelasSiswa({
  user,
  hideHeader = false,
  editProfilEksternal = false,
  onTutupEditProfil,
  onProfilBerubah,
  onBukaPresensi,
  onBukaAkademik,
}) {
  const [profil, setProfil] = useState({
    namaGuru: "",
    namaSekolah: "MI Salafiyah Wareng",
  });
  const [editProfilInternal, setEditProfilInternal] = useState(false);

  const tampilkanEditProfil = hideHeader ? editProfilEksternal : editProfilInternal;

  const [daftarTA, setDaftarTA] = useState([]);
  const [taAktif, setTaAktif] = useState("");
  const [inputTA, setInputTA] = useState("");

  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasAktif, setKelasAktif] = useState(null);
  const [inputKelas, setInputKelas] = useState("");

  const [daftarSiswa, setDaftarSiswa] = useState([]);
  const [inputSiswa, setInputSiswa] = useState("");
  const [mengimpor, setMengimpor] = useState(false);
  const [merapikan, setMerapikan] = useState(false);
  const [pesan, setPesan] = useState(null); // { tipe: "sukses" | "info" | "error", teks }

  useEffect(() => {
    async function muatAwal() {
      const p = await ambilProfilGuru(user.uid);
      setProfil(p);
      if (onProfilBerubah) onProfilBerubah(p);
      const ta = await ambilTahunAjaran(user.uid);
      setDaftarTA(ta);
      const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
      if (aktif) setTaAktif(aktif.id);
    }
    muatAwal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid]);

  useEffect(() => {
    if (!taAktif) {
      setDaftarKelas([]);
      setKelasAktif(null);
      return;
    }
    async function muatKelas() {
      const k = await ambilKelas(user.uid, taAktif);
      setDaftarKelas(k);
      setKelasAktif(k[0] || null);
    }
    muatKelas();
  }, [user.uid, taAktif]);

  useEffect(() => {
    if (!kelasAktif) {
      setDaftarSiswa([]);
      return;
    }
    async function muatSiswa() {
      const s = await ambilSiswa(user.uid, kelasAktif.id);
      setDaftarSiswa(s);
    }
    muatSiswa();
  }, [user.uid, kelasAktif]);

  const daftarGanda = useMemo(() => cariSiswaGanda(daftarSiswa), [daftarSiswa]);

  function tutupProfil() {
    if (hideHeader && onTutupEditProfil) {
      onTutupEditProfil();
    } else {
      setEditProfilInternal(false);
    }
  }

  async function handleSimpanProfil(e) {
    e.preventDefault();
    await simpanProfilGuru(user.uid, profil);
    if (onProfilBerubah) onProfilBerubah(profil);
    tutupProfil();
    setPesan({ tipe: "sukses", teks: "Profil guru & sekolah berhasil diperbarui." });
  }

  async function handleTambahTA(e) {
    e.preventDefault();
    if (!inputTA.trim()) return;
    const idBaru = await tambahTahunAjaran(user.uid, inputTA);
    const ta = await ambilTahunAjaran(user.uid);
    setDaftarTA(ta);
    setTaAktif(idBaru);
    setInputTA("");
  }

  async function handleArsipTA(ta) {
    await ubahStatusArsipTA(user.uid, ta.id, !ta.diarsipkan);
    setDaftarTA(await ambilTahunAjaran(user.uid));
  }

  async function handleTambahKelas(e) {
    e.preventDefault();
    if (!inputKelas.trim() || !taAktif) return;
    const idBaru = await tambahKelas(user.uid, {
      nama: inputKelas,
      tahunAjaranId: taAktif,
    });
    const k = await ambilKelas(user.uid, taAktif);
    setDaftarKelas(k);
    setKelasAktif(k.find((item) => item.id === idBaru) || k[0]);
    setInputKelas("");
  }

  async function handleTambahSiswa(e) {
    e.preventDefault();
    const namaBersih = inputSiswa.trim().replace(/\s+/g, " ");
    if (!namaBersih || !kelasAktif) return;

    const sudahAda = daftarSiswa.some(
      (s) => normalisasiNama(s.nama) === normalisasiNama(namaBersih)
    );
    if (sudahAda) {
      const lanjut = confirm(
        `Nama "${namaBersih}" sudah ada di kelas ${kelasAktif.nama}. Tetap tambahkan sebagai siswa berbeda?`
      );
      if (!lanjut) return;
    }

    await tambahSiswa(user.uid, { nama: namaBersih, kelasId: kelasAktif.id });
    setDaftarSiswa(await ambilSiswa(user.uid, kelasAktif.id));
    setInputSiswa("");
  }

  async function handleHapusSiswa(siswaId) {
    if (!confirm("Arsipkan siswa ini dari daftar kelas?")) return;
    await arsipkanSiswa(user.uid, siswaId);
    setDaftarSiswa(await ambilSiswa(user.uid, kelasAktif.id));
  }

  async function handleRapikanGanda() {
    if (!kelasAktif || daftarGanda.length === 0) return;
    const setuju = confirm(
      `Ditemukan ${daftarGanda.length} baris nama siswa ganda di kelas ${kelasAktif.nama}. Sistem akan mengarsipkan salinan gandanya dan menyisakan 1 nama untuk setiap siswa. Lanjutkan?`
    );
    if (!setuju) return;

    setMerapikan(true);
    try {
      const jml = await rapikanSiswaGanda(user.uid, daftarSiswa);
      setDaftarSiswa(await ambilSiswa(user.uid, kelasAktif.id));
      setPesan({
        tipe: "sukses",
        teks: `Berhasil merapikan ${jml} baris nama siswa ganda. Data riwayat lama tetap aman.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: `Gagal merapikan: ${err.message}` });
    } finally {
      setMerapikan(false);
    }
  }

  async function handleImportExcel(e) {
    const file = e.target.files?.[0];
    if (!file || !kelasAktif) return;
    setMengimpor(true);
    setPesan(null);
    try {
      const hasil = await importSiswaDariExcel(
        user.uid,
        kelasAktif.id,
        file,
        daftarSiswa
      );
      setDaftarSiswa(await ambilSiswa(user.uid, kelasAktif.id));

      const contohDilewati = hasil.daftarDilewati.slice(0, 3).join(", ");
      const sisa = hasil.dilewati > 3 ? `, dan ${hasil.dilewati - 3} lainnya` : "";

      if (hasil.ditambahkan > 0 && hasil.dilewati === 0) {
        setPesan({
          tipe: "sukses",
          teks: `Berhasil mengimpor ${hasil.ditambahkan} siswa baru ke kelas ${kelasAktif.nama}.`,
        });
      } else if (hasil.ditambahkan > 0 && hasil.dilewati > 0) {
        setPesan({
          tipe: "info",
          teks: `Berhasil menambahkan ${hasil.ditambahkan} siswa baru. ${hasil.dilewati} nama ganda otomatis dilewati agar tidak masuk dua kali (${contohDilewati}${sisa}).`,
        });
      } else {
        setPesan({
          tipe: "info",
          teks: `Tidak ada siswa baru yang ditambahkan. Semua ${hasil.dilewati} nama di file sudah ada di kelas ${kelasAktif.nama} atau tertulis ganda di dalam file.`,
        });
      }
    } catch (err) {
      setPesan({ tipe: "error", teks: `Gagal impor: ${err.message}` });
    } finally {
      setMengimpor(false);
      e.target.value = "";
    }
  }

  const taObj = daftarTA.find((t) => t.id === taAktif);

  return (
    <div className={hideHeader ? "" : "min-h-screen bg-slate-50 pb-12"}>
      {!hideHeader && (
        <header className="bg-emerald-700 text-white p-4 shadow-sm">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
            <div>
              <h1 className="font-bold text-lg">KelasKu</h1>
              <p className="text-xs text-emerald-100">
                {profil.namaGuru} • {profil.namaSekolah}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditProfilInternal(!editProfilInternal)}
                className="text-xs bg-emerald-600 hover:bg-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-500"
              >
                Profil
              </button>
              <button
                onClick={logoutGuru}
                className="text-xs bg-emerald-800 hover:bg-emerald-900 px-3 py-1.5 rounded-lg"
              >
                Keluar
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="max-w-2xl mx-auto p-4 space-y-5">
        {pesan && (
          <div
            className={`p-3 rounded-lg text-sm border flex justify-between gap-2 ${
              pesan.tipe === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : pesan.tipe === "info"
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            <span>{pesan.teks}</span>
            <button onClick={() => setPesan(null)} className="font-bold ml-2">
              ×
            </button>
          </div>
        )}

        {/* Form Ubah Profil Singkat */}
        {tampilkanEditProfil && (
          <section className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-800">Ubah Profil Guru & Sekolah</h2>
            <form onSubmit={handleSimpanProfil} className="space-y-3">
              <input
                type="text"
                placeholder="Nama Guru"
                value={profil.namaGuru}
                onChange={(e) => setProfil({ ...profil, namaGuru: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <input
                type="text"
                placeholder="Nama Madrasah / Sekolah"
                value={profil.namaSekolah}
                onChange={(e) => setProfil({ ...profil, namaSekolah: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <div className="flex gap-2">
                <button className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg">
                  Simpan Profil
                </button>
                <button
                  type="button"
                  onClick={tutupProfil}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-sm rounded-lg"
                >
                  Batal
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Bagian 1: Tahun Ajaran */}
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-semibold text-slate-800">1. Tahun Ajaran</h2>
          <form onSubmit={handleTambahTA} className="flex gap-2">
            <input
              type="text"
              placeholder="Contoh: 2026/2027"
              value={inputTA}
              onChange={(e) => setInputTA(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            />
            <button className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg">
              + Tambah
            </button>
          </form>

          {daftarTA.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={taAktif}
                onChange={(e) => setTaAktif(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
              >
                {daftarTA.map((ta) => (
                  <option key={ta.id} value={ta.id}>
                    {ta.nama} {ta.diarsipkan ? "(Diarsipkan)" : "(Aktif)"}
                  </option>
                ))}
              </select>
              {taObj && (
                <button
                  onClick={() => handleArsipTA(taObj)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  {taObj.diarsipkan ? "Aktifkan" : "Arsipkan"}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Bagian 2: Multi-Kelas */}
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h2 className="font-semibold text-slate-800">2. Daftar Kelas</h2>
          {!taAktif ? (
            <p className="text-sm text-slate-500">
              Buat Tahun Ajaran terlebih dahulu di atas.
            </p>
          ) : (
            <>
              <form onSubmit={handleTambahKelas} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Contoh: Kelas 4A"
                  value={inputKelas}
                  onChange={(e) => setInputKelas(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
                <button className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg">
                  + Kelas
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {daftarKelas.map((k) => (
                  <button
                    key={k.id}
                    onClick={() => setKelasAktif(k)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                      kelasAktif?.id === k.id
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-300"
                    }`}
                  >
                    {k.nama}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Bagian 3: Data Siswa Ringkas + Import/Export Excel */}
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-800">
              3. Data Siswa {kelasAktif ? `(${kelasAktif.nama})` : ""}
            </h2>
            {kelasAktif && (
              <div className="flex gap-2">
                <label className="cursor-pointer px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-medium">
                  {mengimpor ? "Mengimpor..." : "Import Excel"}
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={mengimpor}
                    onChange={handleImportExcel}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={() => exportSiswaKeExcel(daftarSiswa, kelasAktif.nama)}
                  disabled={daftarSiswa.length === 0}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-medium disabled:opacity-40"
                >
                  Export Excel
                </button>
              </div>
            )}
          </div>

          {!kelasAktif ? (
            <p className="text-sm text-slate-500">
              Pilih atau buat kelas terlebih dahulu.
            </p>
          ) : (
            <>
              {/* Peringatan Otomatis jika Ada Nama Ganda dari Import Sebelumnya */}
              {daftarGanda.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-amber-900">
                    Terdeteksi <strong>{daftarGanda.length} nama siswa ganda</strong>{" "}
                    di kelas ini.
                  </div>
                  <button
                    type="button"
                    onClick={handleRapikanGanda}
                    disabled={merapikan}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                  >
                    {merapikan ? "Merapikan..." : "Rapikan (Sisakan 1)"}
                  </button>
                </div>
              )}

              <form onSubmit={handleTambahSiswa} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ketik nama siswa..."
                  value={inputSiswa}
                  onChange={(e) => setInputSiswa(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
                <button className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg">
                  + Siswa
                </button>
              </form>

              <p className="text-xs text-slate-500">
                Tip Import Excel: siapkan kolom berjudul{" "}
                <strong>Nama Siswa</strong>. Nama yang sudah ada (atau tertulis
                kembar di dalam file) akan otomatis dilewati agar tidak masuk dua kali.
              </p>

              <ul className="divide-y divide-slate-100">
                {daftarSiswa.length === 0 ? (
                  <li className="py-4 text-center text-sm text-slate-400">
                    Belum ada siswa di kelas ini.
                  </li>
                ) : (
                  daftarSiswa.map((s, idx) => (
                    <li
                      key={s.id}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-800">
                        <span className="text-slate-400 mr-2">{idx + 1}.</span>
                        {s.nama}
                      </span>
                      <button
                        onClick={() => handleHapusSiswa(s.id)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Arsipkan
                      </button>
                    </li>
                  ))
                )}
              </ul>

              {daftarSiswa.length > 0 && (onBukaPresensi || onBukaAkademik) && (
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {onBukaPresensi && (
                    <button
                      type="button"
                      onClick={onBukaPresensi}
                      className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs sm:text-sm font-semibold transition"
                    >
                      Isi Presensi {kelasAktif.nama} →
                    </button>
                  )}
                  {onBukaAkademik && (
                    <button
                      type="button"
                      onClick={onBukaAkademik}
                      className="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs sm:text-sm font-semibold transition"
                    >
                      Nilai & Jurnal {kelasAktif.nama} →
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
