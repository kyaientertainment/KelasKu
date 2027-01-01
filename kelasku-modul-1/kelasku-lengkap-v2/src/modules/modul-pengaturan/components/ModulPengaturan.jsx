"use client";
import { useEffect, useMemo, useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import {
  simpanProfilGuru,
  ambilTahunAjaran,
  tambahTahunAjaran,
  editTahunAjaran,
  ubahStatusArsipTA,
  hapusTahunAjaran,
  ambilKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import {
  LINK_HALAMAN_LOGO_MI,
  validasiInputLogo,
  kompresLogoFile,
  simpanCacheLogoLokal,
} from "@/lib/logoHelper";
import {
  DAFTAR_HARI_MENGAJAR,
  ambilJadwalMengajarGuru,
  simpanJadwalMengajarGuru,
  hapusJadwalMengajarGuru,
} from "@/lib/jadwalGuruService";
import { ambilHariLiburKegiatan } from "@/lib/hariLiburService";
import LogoSekolah from "@/components/LogoSekolah";
import KelolaMapelPanel from "@/components/KelolaMapelPanel";
import KelolaHariLiburPanel from "@/components/KelolaHariLiburPanel";

export default function ModulPengaturan({
  user,
  profil,
  onProfilBerubah,
  daftarMapel = [],
  onMapelBerubah,
  darkMode,
  onToggleDarkMode,
  konteksAwal,
}) {
  const [subTab, setSubTab] = useState("akun"); // "akun" | "jadwal" | "umum"
  const [pesan, setPesan] = useState(null);

  // --- STATE AKUN & PROFIL ---
  const [namaGuru, setNamaGuru] = useState(profil?.namaGuru || "");
  const [namaSekolah, setNamaSekolah] = useState(
    profil?.namaSekolah || "MI Salafiyah Wareng"
  );
  const [inputLogo, setInputLogo] = useState(profil?.logoUrl || "");
  const [memprosesLogo, setMemprosesLogo] = useState(false);
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);

  // --- STATE GANTI PASSWORD ---
  const [sandiLama, setSandiLama] = useState("");
  const [sandiBaru, setSandiBaru] = useState("");
  const [konfirmasiSandi, setKonfirmasiSandi] = useState("");
  const [menyimpanSandi, setMenyimpanSandi] = useState(false);

  // --- STATE TAHUN AJARAN & KELAS ---
  const [daftarTA, setDaftarTA] = useState([]);
  const [taPilihanJadwal, setTaPilihanJadwal] = useState("");
  const [daftarKelasJadwal, setDaftarKelasJadwal] = useState([]);
  const [inputTaBaru, setInputTaBaru] = useState("");
  const [editTaId, setEditTaId] = useState("");
  const [editTaNama, setEditTaNama] = useState("");

  // --- STATE JADWAL MENGAJAR GURU ---
  const [daftarJadwal, setDaftarJadwal] = useState([]);
  const [filterHari, setFilterHari] = useState("Semua");
  const [editJadwalId, setEditJadwalId] = useState(null);
  const [formHari, setFormHari] = useState("Senin");
  const [formJamKe, setFormJamKe] = useState("JP 1–2");
  const [formWaktu, setFormWaktu] = useState("07.00–08.10");
  const [formKelasId, setFormKelasId] = useState("");
  const [formMapel, setFormMapel] = useState(daftarMapel[0] || "Matematika");
  const [formCatatan, setFormCatatan] = useState("");
  const [menyimpanJadwal, setMenyimpanJadwal] = useState(false);

  // --- STATE HARI LIBUR ---
  const [daftarHariLibur, setDaftarHariLibur] = useState([]);

  useEffect(() => {
    if (konteksAwal?.subTab) {
      setSubTab(konteksAwal.subTab);
    }
  }, [konteksAwal]);

  useEffect(() => {
    setNamaGuru(profil?.namaGuru || "");
    setNamaSekolah(profil?.namaSekolah || "MI Salafiyah Wareng");
    setInputLogo(profil?.logoUrl || "");
  }, [profil]);

  useEffect(() => {
    if (daftarMapel.length > 0 && !daftarMapel.includes(formMapel)) {
      setFormMapel(daftarMapel[0]);
    }
  }, [daftarMapel]);

  useEffect(() => {
    async function muatDataPengaturan() {
      try {
        const [ta, jadwal, libur] = await Promise.all([
          ambilTahunAjaran(user.uid),
          ambilJadwalMengajarGuru(user.uid),
          ambilHariLiburKegiatan(user.uid),
        ]);
        setDaftarTA(ta);
        setDaftarJadwal(jadwal);
        setDaftarHariLibur(libur);
        const taAktif = ta.find((t) => !t.diarsipkan) || ta[0];
        if (taAktif) setTaPilihanJadwal(taAktif.id);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat pengaturan: ${err.message}`,
        });
      }
    }
    muatDataPengaturan();
  }, [user.uid]);

  useEffect(() => {
    if (!taPilihanJadwal) {
      setDaftarKelasJadwal([]);
      setFormKelasId("");
      return;
    }
    ambilKelas(user.uid, taPilihanJadwal)
      .then((kls) => {
        setDaftarKelasJadwal(kls);
        setFormKelasId((prev) =>
          kls.some((k) => k.id === prev) ? prev : kls[0]?.id || ""
        );
      })
      .catch(() => setDaftarKelasJadwal([]));
  }, [user.uid, taPilihanJadwal]);

  const usernameAktif = useMemo(() => {
    if (profil?.username) return profil.username;
    return String(user?.email || "").replace(/@kelasku\.local$/i, "");
  }, [profil, user]);

  // --- HANDLER PROFIL & LOGO ---
  async function handleUnggahLogo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMemprosesLogo(true);
    setPesan(null);
    try {
      const dataUrl = await kompresLogoFile(file);
      setInputLogo(dataUrl);
      setPesan({
        tipe: "info",
        teks: "Gambar logo siap disimpan. Klik Simpan Profil untuk menerapkan.",
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemprosesLogo(false);
      e.target.value = "";
    }
  }

  async function handleSimpanProfil(e) {
    e.preventDefault();
    setMenyimpanProfil(true);
    setPesan(null);
    try {
      const logoBersih = validasiInputLogo(inputLogo);
      const dataBaru = {
        ...profil,
        namaGuru: namaGuru.trim() || "Guru",
        namaSekolah: namaSekolah.trim() || "MI Salafiyah Wareng",
        logoUrl: logoBersih,
      };
      await simpanProfilGuru(user.uid, dataBaru);
      simpanCacheLogoLokal({
        logoUrl: logoBersih,
        namaSekolah: dataBaru.namaSekolah,
      });
      if (onProfilBerubah) onProfilBerubah(dataBaru);
      setPesan({
        tipe: "sukses",
        teks: "Profil guru, nama madrasah, dan logo berhasil diperbarui.",
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMenyimpanProfil(false);
    }
  }

  // --- HANDLER GANTI KATA SANDI FIREBASE AUTH ---
  async function handleGantiSandi(e) {
    e.preventDefault();
    setPesan(null);
    if (sandiBaru.length < 6) {
      setPesan({ tipe: "error", teks: "Kata sandi baru minimal 6 karakter." });
      return;
    }
    if (sandiBaru !== konfirmasiSandi) {
      setPesan({
        tipe: "error",
        teks: "Konfirmasi kata sandi baru tidak cocok.",
      });
      return;
    }
    setMenyimpanSandi(true);
    try {
      const cred = EmailAuthProvider.credential(user.email, sandiLama);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, sandiBaru);
      setSandiLama("");
      setSandiBaru("");
      setKonfirmasiSandi("");
      setPesan({
        tipe: "sukses",
        teks: "Kata sandi akun berhasil diubah. Gunakan kata sandi baru saat login berikutnya.",
      });
    } catch (err) {
      let msg = err.message;
      if (
        err.code === "auth/wrong-password" ||
        err.code === "auth/invalid-credential"
      ) {
        msg = "Kata sandi lama tidak sesuai.";
      } else if (err.code === "auth/weak-password") {
        msg = "Kata sandi baru terlalu lemah (minimal 6 karakter).";
      } else if (err.code === "auth/requires-recent-login") {
        msg = "Sesi login terlalu lama. Silakan keluar lalu login ulang terlebih dahulu.";
      } else if (err.code === "auth/network-request-failed") {
        msg = "Koneksi internet diperlukan untuk mengganti kata sandi.";
      }
      setPesan({ tipe: "error", teks: msg });
    } finally {
      setMenyimpanSandi(false);
    }
  }

  // --- HANDLER JADWAL MENGAJAR GURU ---
  function resetFormJadwal() {
    setEditJadwalId(null);
    setFormJamKe("JP 1–2");
    setFormWaktu("07.00–08.10");
    setFormCatatan("");
  }

  function mulaiEditJadwal(item) {
    setEditJadwalId(item.id);
    setFormHari(item.hari || "Senin");
    setFormJamKe(item.jamKe || "");
    setFormWaktu(item.waktu || "");
    if (item.tahunAjaranId && item.tahunAjaranId !== taPilihanJadwal) {
      setTaPilihanJadwal(item.tahunAjaranId);
    }
    setFormKelasId(item.kelasId || "");
    setFormMapel(item.mapel || daftarMapel[0] || "Matematika");
    setFormCatatan(item.catatan || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSimpanJadwal(e) {
    e.preventDefault();
    setMenyimpanJadwal(true);
    setPesan(null);
    try {
      const kelasObj = daftarKelasJadwal.find((k) => k.id === formKelasId);
      const res = await simpanJadwalMengajarGuru(user.uid, {
        id: editJadwalId,
        hari: formHari,
        jamKe: formJamKe,
        waktu: formWaktu,
        kelasId: formKelasId,
        namaKelas: kelasObj?.nama || "",
        tahunAjaranId: taPilihanJadwal,
        mapel: formMapel,
        catatan: formCatatan,
      });

      const urutanHari = {
        Senin: 1,
        Selasa: 2,
        Rabu: 3,
        Kamis: 4,
        Jumat: 5,
        Sabtu: 6,
      };
      setDaftarJadwal((prev) =>
        [res.payload, ...prev.filter((j) => j.id !== res.payload.id)].sort(
          (a, b) => {
            const hA = urutanHari[a.hari] || 99;
            const hB = urutanHari[b.hari] || 99;
            if (hA !== hB) return hA - hB;
            return String(a.jamKe || "").localeCompare(String(b.jamKe || ""));
          }
        )
      );
      resetFormJadwal();
      setPesan({
        tipe: res.offline ? "info" : "sukses",
        teks: res.offline
          ? "Jadwal disimpan offline & langsung tampil di Dashboard."
          : editJadwalId
          ? "Jadwal mengajar berhasil diperbarui."
          : "Jadwal mengajar berhasil ditambahkan & disinkronkan ke Dashboard.",
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMenyimpanJadwal(false);
    }
  }

  async function handleHapusJadwal(item) {
    if (
      !confirm(
        `Hapus jadwal ${item.hari} (${item.jamKe || item.waktu}) - ${item.mapel} ${item.namaKelas}?`
      )
    ) {
      return;
    }
    try {
      await hapusJadwalMengajarGuru(user.uid, item.id);
      setDaftarJadwal((prev) => prev.filter((j) => j.id !== item.id));
      if (editJadwalId === item.id) resetFormJadwal();
      setPesan({ tipe: "sukses", teks: "Jadwal mengajar berhasil dihapus." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  const jadwalTerfilter = useMemo(() => {
    if (filterHari === "Semua") return daftarJadwal;
    return daftarJadwal.filter((j) => j.hari === filterHari);
  }, [daftarJadwal, filterHari]);

  // --- HANDLER TAHUN AJARAN CEPAT ---
  async function handleTambahTA(e) {
    e.preventDefault();
    if (!inputTaBaru.trim()) return;
    try {
      await tambahTahunAjaran(user.uid, inputTaBaru);
      const taBaru = await ambilTahunAjaran(user.uid);
      setDaftarTA(taBaru);
      setInputTaBaru("");
      setPesan({ tipe: "sukses", teks: "Tahun ajaran baru berhasil ditambahkan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleSimpanEditTA(e) {
    e.preventDefault();
    if (!editTaNama.trim()) return;
    try {
      await editTahunAjaran(user.uid, editTaId, editTaNama);
      setDaftarTA(await ambilTahunAjaran(user.uid));
      setEditTaId("");
      setEditTaNama("");
      setPesan({ tipe: "sukses", teks: "Nama tahun ajaran diperbarui." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleToggleArsipTA(ta) {
    try {
      await ubahStatusArsipTA(user.uid, ta.id, !ta.diarsipkan);
      setDaftarTA(await ambilTahunAjaran(user.uid));
      setPesan({
        tipe: "sukses",
        teks: ta.diarsipkan
          ? `TA ${ta.nama} diaktifkan kembali.`
          : `TA ${ta.nama} diarsipkan.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleHapusTA(ta) {
    if (!confirm(`Hapus Tahun Ajaran "${ta.nama}"?`)) return;
    try {
      await hapusTahunAjaran(user.uid, ta.id);
      setDaftarTA(await ambilTahunAjaran(user.uid));
      setPesan({ tipe: "sukses", teks: `TA ${ta.nama} dihapus.` });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  return (
    <div className="space-y-4 pb-16">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-xs sm:text-sm border flex justify-between gap-2 ${
            pesan.tipe === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : pesan.tipe === "info"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{pesan.teks}</span>
          <button onClick={() => setPesan(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* SUB-TAB NAVIGASI PENGATURAN TERPADU */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setSubTab("akun");
            setPesan(null);
          }}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
            subTab === "akun"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-600"
          }`}
        >
          Akun & Profil
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab("jadwal");
            setPesan(null);
          }}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
            subTab === "jadwal"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-600"
          }`}
        >
          Jadwal Mengajar
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab("umum");
            setPesan(null);
          }}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
            subTab === "umum"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-600"
          }`}
        >
          Pengaturan Umum
        </button>
      </div>

      {/* ================= TAB 1: AKUN & PROFIL ================= */}
      {subTab === "akun" && (
        <div className="space-y-4">
          <section className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <LogoSekolah
                logoUrl={inputLogo}
                namaSekolah={namaSekolah}
                size="xl"
              />
              <div className="min-w-0">
                <h3 className="font-bold text-slate-800 text-sm sm:text-base">
                  Profil Guru & Identitas Madrasah
                </h3>
                <p className="text-xs text-slate-500">
                  Username login: <strong>{usernameAktif}</strong>
                </p>
                <p className="text-[11px] text-slate-400">
                  Logo & nama sekolah otomatis tampil di sidebar, dashboard, dan
                  kop cetak PDF.
                </p>
              </div>
            </div>

            <form onSubmit={handleSimpanProfil} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Lengkap Guru
                  </label>
                  <input
                    type="text"
                    required
                    value={namaGuru}
                    onChange={(e) => setNamaGuru(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzi, S.Pd.I"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Madrasah / Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={namaSekolah}
                    onChange={(e) => setNamaSekolah(e.target.value)}
                    placeholder="MI Salafiyah Wareng"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Logo Resmi Sekolah / Madrasah
                  </label>
                  <a
                    href={LINK_HALAMAN_LOGO_MI}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-emerald-700 font-semibold hover:underline"
                  >
                    Buka Referensi Logo MI Salafiyah Wareng ↗
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold cursor-pointer hover:bg-emerald-100">
                    {memprosesLogo ? "Memproses..." : "Unggah File Logo (PNG/JPG)"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUnggahLogo}
                      className="hidden"
                    />
                  </label>
                  {inputLogo && (
                    <button
                      type="button"
                      onClick={() => setInputLogo("")}
                      className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-semibold hover:bg-red-100"
                    >
                      Hapus Logo
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Atau tempel link gambar langsung (Direct link berawalan
                    https://i.ibb.co/...)
                  </label>
                  <input
                    type="text"
                    value={
                      inputLogo.startsWith("data:image/")
                        ? "(Logo terunggah dari file perangkat)"
                        : inputLogo
                    }
                    onChange={(e) => setInputLogo(e.target.value)}
                    disabled={inputLogo.startsWith("data:image/")}
                    placeholder="https://i.ibb.co/.../logo.png"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white disabled:bg-slate-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={menyimpanProfil || memprosesLogo}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                {menyimpanProfil ? "Menyimpan..." : "Simpan Profil & Logo"}
              </button>
            </form>
          </section>

          {/* GANTI KATA SANDI */}
          <section className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base">
                Ganti Kata Sandi Akun
              </h3>
              <p className="text-xs text-slate-500">
                Masukkan kata sandi lama untuk verifikasi keamanan akun Firebase
                Auth.
              </p>
            </div>
            <form onSubmit={handleGantiSandi} className="space-y-2.5 max-w-md">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kata Sandi Lama
                </label>
                <input
                  type="password"
                  required
                  value={sandiLama}
                  onChange={(e) => setSandiLama(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kata Sandi Baru (minimal 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={sandiBaru}
                  onChange={(e) => setSandiBaru(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={konfirmasiSandi}
                  onChange={(e) => setKonfirmasiSandi(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={menyimpanSandi}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                {menyimpanSandi ? "Memperbarui..." : "Perbarui Kata Sandi"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ================= TAB 2: JADWAL MENGAJAR GURU ================= */}
      {subTab === "jadwal" && (
        <div className="space-y-4">
          <section className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base">
                {editJadwalId
                  ? "Edit Jadwal Mengajar Guru"
                  : "Tambah Jadwal Mengajar Guru"}
              </h3>
              <p className="text-xs text-slate-500">
                Jadwal yang disimpan di sini langsung muncul di halaman Dashboard
                beserta materi jurnal terakhir & status PR.
              </p>
            </div>

            <form onSubmit={handleSimpanJadwal} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Hari
                  </label>
                  <select
                    value={formHari}
                    onChange={(e) => setFormHari(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                  >
                    {DAFTAR_HARI_MENGAJAR.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Jam Ke-
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: JP 1–2"
                    value={formJamKe}
                    onChange={(e) => setFormJamKe(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Waktu (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 07.00–08.10"
                    value={formWaktu}
                    onChange={(e) => setFormWaktu(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tahun Ajaran
                  </label>
                  <select
                    value={taPilihanJadwal}
                    onChange={(e) => setTaPilihanJadwal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                  >
                    {daftarTA.length === 0 ? (
                      <option value="">Belum ada TA</option>
                    ) : (
                      daftarTA.map((t) => (
                        <option key={t.id} value={t.id}>
                          TA {t.nama} {t.diarsipkan ? "(Arsip)" : ""}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Kelas
                  </label>
                  <select
                    required
                    value={formKelasId}
                    onChange={(e) => setFormKelasId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                  >
                    {daftarKelasJadwal.length === 0 ? (
                      <option value="">Buat kelas dulu di Modul 1</option>
                    ) : (
                      daftarKelasJadwal.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Mata Pelajaran
                  </label>
                  <select
                    value={formMapel}
                    onChange={(e) => setFormMapel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                  >
                    {(daftarMapel.length > 0 ? daftarMapel : ["Matematika"]).map(
                      (m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan Singkat (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Ruang Kelas 5A / Bawa alat peraga"
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={menyimpanJadwal || daftarKelasJadwal.length === 0}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                >
                  {menyimpanJadwal
                    ? "Menyimpan..."
                    : editJadwalId
                    ? "Simpan Perubahan Jadwal"
                    : "+ Simpan Jadwal"}
                </button>
                {editJadwalId && (
                  <button
                    type="button"
                    onClick={resetFormJadwal}
                    className="px-3 py-2 bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* DAFTAR JADWAL TERSIMPAN */}
          <section className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800 text-sm">
                Daftar Jadwal Mengajar ({daftarJadwal.length})
              </h3>
              <div className="flex flex-wrap gap-1">
                {["Semua", ...DAFTAR_HARI_MENGAJAR].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setFilterHari(h)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                      filterHari === h
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {jadwalTerfilter.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Belum ada jadwal mengajar pada pilihan hari ini.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {jadwalTerfilter.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
                          {item.hari}
                        </span>
                        <span className="text-slate-600 font-medium">
                          {[item.jamKe, item.waktu].filter(Boolean).join(" • ")}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {item.namaKelas || "Kelas"}
                        </span>
                      </div>
                      <div className="font-bold text-slate-800 text-sm">
                        {item.mapel}
                      </div>
                      {item.catatan && (
                        <div className="text-slate-500">{item.catatan}</div>
                      )}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => mulaiEditJadwal(item)}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHapusJadwal(item)}
                        className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ================= TAB 3: PENGATURAN UMUM ================= */}
      {subTab === "umum" && (
        <div className="space-y-4">
          {/* TEMA GELAP / TERANG */}
          <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-800 text-sm">
                Preferensi Tema Aplikasi
              </h3>
              <p className="text-xs text-slate-500">
                Tema aktif saat ini:{" "}
                <strong>{darkMode ? "Mode Gelap" : "Mode Terang"}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
            >
              {darkMode ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
            </button>
          </section>

          {/* AKSES CEPAT TAHUN AJARAN AKTIF */}
          <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div>
              <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
                Akses Cepat Tahun Ajaran Aktif
              </h3>
              <p className="text-[11px] text-slate-500">
                Kelola tahun ajaran aktif atau arsipkan tahun ajaran yang sudah
                selesai.
              </p>
            </div>

            <form onSubmit={handleTambahTA} className="flex gap-2">
              <input
                type="text"
                placeholder="Tambah TA baru (misal: 2026/2027)"
                value={inputTaBaru}
                onChange={(e) => setInputTaBaru(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium rounded-lg shrink-0"
              >
                + TA
              </button>
            </form>

            {daftarTA.length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada tahun ajaran tercatat.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {daftarTA.map((ta) => (
                  <li
                    key={ta.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    {editTaId === ta.id ? (
                      <form
                        onSubmit={handleSimpanEditTA}
                        className="flex-1 flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={editTaNama}
                          onChange={(e) => setEditTaNama(e.target.value)}
                          className="flex-1 px-2.5 py-1 border border-emerald-400 rounded-lg text-xs text-slate-900"
                        />
                        <button className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-semibold">
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditTaId("");
                            setEditTaNama("");
                          }}
                          className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg"
                        >
                          Batal
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 text-sm">
                            TA {ta.nama}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              ta.diarsipkan
                                ? "bg-slate-100 text-slate-500"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {ta.diarsipkan ? "Arsip" : "Aktif"}
                          </span>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditTaId(ta.id);
                              setEditTaNama(ta.nama);
                            }}
                            className="px-2 py-1 text-blue-700 bg-blue-50 border border-blue-200 rounded-lg"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArsipTA(ta)}
                            className="px-2 py-1 text-amber-800 bg-amber-50 border border-amber-200 rounded-lg"
                          >
                            {ta.diarsipkan ? "Aktifkan" : "Arsipkan"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleHapusTA(ta)}
                            className="px-2 py-1 text-red-700 bg-red-50 border border-red-200 rounded-lg"
                          >
                            Hapus
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* MANAJEMEN MATA PELAJARAN */}
          <KelolaMapelPanel
            uid={user.uid}
            daftarMapel={daftarMapel}
            onDaftarBerubah={onMapelBerubah}
            judul="Manajemen Mata Pelajaran"
          />

          {/* HARI LIBUR & KEGIATAN SEKOLAH */}
          <KelolaHariLiburPanel
            uid={user.uid}
            daftarKegiatan={daftarHariLibur}
            onDaftarBerubah={setDaftarHariLibur}
          />
        </div>
      )}
    </div>
  );
}
