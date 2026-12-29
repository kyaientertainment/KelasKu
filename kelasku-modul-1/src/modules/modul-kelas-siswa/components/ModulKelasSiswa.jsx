"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ambilProfilGuru,
  simpanProfilGuru,
  ambilTahunAjaran,
  tambahTahunAjaran,
  editTahunAjaran,
  ubahStatusArsipTA,
  hapusTahunAjaran,
  ambilKelas,
  tambahKelas,
  editKelas,
  hapusKelas,
  ambilSemuaSiswaKelas,
  tambahSiswa,
  editSiswa,
  arsipkanSiswa,
  pulihkanSiswa,
  hapusSiswaPermanen,
  importSiswaDariExcel,
  exportSiswaKeExcel,
  cariSiswaGanda,
  rapikanSiswaGanda,
  normalisasiNama,
} from "../services/kelasSiswaService";
import {
  LINK_HALAMAN_LOGO_MI,
  validasiInputLogo,
  kompresLogoFile,
  simpanCacheLogoLokal,
} from "@/lib/logoHelper";
import LogoSekolah from "@/components/LogoSekolah";
import KelolaMapelPanel from "@/components/KelolaMapelPanel";

export default function ModulKelasSiswa({
  user,
  profilAwal,
  onProfilBerubah,
  daftarMapel = [],
  onMapelBerubah,
}) {
  const [profil, setProfil] = useState(
    profilAwal || { namaGuru: "", namaSekolah: "MI Salafiyah Wareng", logoUrl: "" }
  );
  const [editProfil, setEditProfil] = useState(false);
  const [inputLogo, setInputLogo] = useState(profilAwal?.logoUrl || "");
  const [memprosesLogo, setMemprosesLogo] = useState(false);

  const [daftarTA, setDaftarTA] = useState([]);
  const [taTerpilih, setTaTerpilih] = useState("");
  const [inputTA, setInputTA] = useState("");
  const [editTaId, setEditTaId] = useState("");
  const [editTaNama, setEditTaNama] = useState("");

  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasTerpilih, setKelasTerpilih] = useState("");
  const [inputKelas, setInputKelas] = useState("");
  const [editKelasId, setEditKelasId] = useState("");
  const [editKelasNama, setEditKelasNama] = useState("");

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [tampilkanArsip, setTampilkanArsip] = useState(false);
  const [inputSiswa, setInputSiswa] = useState("");
  const [editSiswaId, setEditSiswaId] = useState("");
  const [editSiswaNama, setEditSiswaNama] = useState("");

  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState(null);

  const daftarSiswa = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );
  const daftarSiswaArsip = useMemo(
    () => semuaSiswa.filter((s) => s.diarsipkan),
    [semuaSiswa]
  );
  const siswaGanda = useMemo(() => cariSiswaGanda(daftarSiswa), [daftarSiswa]);

  useEffect(() => {
    if (profilAwal) {
      setProfil(profilAwal);
      setInputLogo(profilAwal.logoUrl || "");
    }
  }, [profilAwal]);

  useEffect(() => {
    async function muatAwal() {
      setLoading(true);
      try {
        const [dataProfil, ta] = await Promise.all([
          ambilProfilGuru(user.uid),
          ambilTahunAjaran(user.uid),
        ]);
        setProfil(dataProfil);
        setInputLogo(dataProfil.logoUrl || "");
        setDaftarTA(ta);
        const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
        if (aktif) setTaTerpilih(aktif.id);
      } catch (err) {
        setPesan({ tipe: "error", teks: "Gagal memuat data: " + err.message });
      } finally {
        setLoading(false);
      }
    }
    muatAwal();
  }, [user.uid]);

  useEffect(() => {
    if (!taTerpilih) {
      setDaftarKelas([]);
      setKelasTerpilih("");
      return;
    }
    ambilKelas(user.uid, taTerpilih).then((k) => {
      setDaftarKelas(k);
      setKelasTerpilih((prev) => (k.some((i) => i.id === prev) ? prev : k[0]?.id || ""));
    });
  }, [user.uid, taTerpilih]);

  useEffect(() => {
    if (!kelasTerpilih) {
      setSemuaSiswa([]);
      return;
    }
    ambilSemuaSiswaKelas(user.uid, kelasTerpilih).then(setSemuaSiswa);
  }, [user.uid, kelasTerpilih]);

  // --- PROFIL & LOGO ---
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
        teks: "Gambar logo siap disimpan. Klik tombol Simpan Profil untuk menerapkan.",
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
    try {
      const logoBersih = validasiInputLogo(inputLogo);
      await simpanProfilGuru(user.uid, {
        namaGuru: profil.namaGuru,
        namaSekolah: profil.namaSekolah,
        logoUrl: logoBersih,
      });
      const profilBaru = {
        ...profil,
        logoUrl: logoBersih,
      };
      setProfil(profilBaru);
      simpanCacheLogoLokal({
        logoUrl: logoBersih,
        namaSekolah: profilBaru.namaSekolah,
      });
      if (onProfilBerubah) onProfilBerubah(profilBaru);
      setEditProfil(false);
      setPesan({ tipe: "sukses", teks: "Profil & logo sekolah berhasil disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  // --- TAHUN AJARAN ---
  async function handleTambahTA(e) {
    e.preventDefault();
    if (!inputTA.trim()) return;
    const idBaru = await tambahTahunAjaran(user.uid, inputTA);
    setInputTA("");
    const ta = await ambilTahunAjaran(user.uid);
    setDaftarTA(ta);
    setTaTerpilih(idBaru);
    setPesan({ tipe: "sukses", teks: "Tahun ajaran berhasil ditambahkan." });
  }

  async function handleSimpanEditTA(e) {
    e.preventDefault();
    try {
      await editTahunAjaran(user.uid, editTaId, editTaNama);
      const ta = await ambilTahunAjaran(user.uid);
      setDaftarTA(ta);
      setEditTaId("");
      setEditTaNama("");
      setPesan({ tipe: "sukses", teks: "Nama tahun ajaran diperbarui." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleArsipTA(ta) {
    const konfirmasi = ta.diarsipkan
      ? `Aktifkan kembali tahun ajaran "${ta.nama}"?`
      : `Arsipkan tahun ajaran "${ta.nama}"?`;
    if (!confirm(konfirmasi)) return;
    await ubahStatusArsipTA(user.uid, ta.id, !ta.diarsipkan);
    setDaftarTA(await ambilTahunAjaran(user.uid));
  }

  async function handleHapusTA(ta) {
    if (
      !confirm(
        `Hapus tahun ajaran "${ta.nama}"? (Disarankan mengarsipkan jika masih memiliki data kelas/nilai lama.)`
      )
    )
      return;
    await hapusTahunAjaran(user.uid, ta.id);
    const baru = await ambilTahunAjaran(user.uid);
    setDaftarTA(baru);
    if (taTerpilih === ta.id) setTaTerpilih(baru[0]?.id || "");
    setPesan({ tipe: "sukses", teks: `Tahun ajaran "${ta.nama}" dihapus.` });
  }

  // --- KELAS ---
  async function handleTambahKelas(e) {
    e.preventDefault();
    if (!inputKelas.trim() || !taTerpilih) return;
    const idBaru = await tambahKelas(user.uid, {
      nama: inputKelas,
      tahunAjaranId: taTerpilih,
    });
    setInputKelas("");
    const k = await ambilKelas(user.uid, taTerpilih);
    setDaftarKelas(k);
    setKelasTerpilih(idBaru);
    setPesan({ tipe: "sukses", teks: "Kelas berhasil ditambahkan." });
  }

  async function handleSimpanEditKelas(e) {
    e.preventDefault();
    try {
      await editKelas(user.uid, editKelasId, editKelasNama);
      const k = await ambilKelas(user.uid, taTerpilih);
      setDaftarKelas(k);
      setEditKelasId("");
      setEditKelasNama("");
      setPesan({ tipe: "sukses", teks: "Nama kelas berhasil diperbarui." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleHapusKelas(kls) {
    if (
      !confirm(
        `Hapus kelas "${kls.nama}"? Data siswa/nilai lama di database tidak ikut terhapus otomatis.`
      )
    )
      return;
    await hapusKelas(user.uid, kls.id);
    const k = await ambilKelas(user.uid, taTerpilih);
    setDaftarKelas(k);
    if (kelasTerpilih === kls.id) setKelasTerpilih(k[0]?.id || "");
    setPesan({ tipe: "sukses", teks: `Kelas "${kls.nama}" dihapus.` });
  }

  // --- SISWA ---
  async function handleTambahSiswa(e) {
    e.preventDefault();
    if (!inputSiswa.trim() || !kelasTerpilih) return;
    const kunci = normalisasiNama(inputSiswa);
    const sudahAda = daftarSiswa.some((s) => normalisasiNama(s.nama) === kunci);
    if (sudahAda) {
      setPesan({
        tipe: "error",
        teks: `Siswa "${inputSiswa.trim()}" sudah ada di kelas ini (tidak ditambahkan ulang).`,
      });
      return;
    }
    await tambahSiswa(user.uid, { nama: inputSiswa, kelasId: kelasTerpilih });
    setInputSiswa("");
    setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
    setPesan({ tipe: "sukses", teks: "Siswa berhasil ditambahkan." });
  }

  async function handleSimpanEditSiswa(e) {
    e.preventDefault();
    const kunci = normalisasiNama(editSiswaNama);
    if (!kunci) return;
    const bentrok = daftarSiswa.some(
      (s) => s.id !== editSiswaId && normalisasiNama(s.nama) === kunci
    );
    if (bentrok) {
      setPesan({
        tipe: "error",
        teks: `Nama "${editSiswaNama.trim()}" sudah dipakai siswa lain di kelas ini.`,
      });
      return;
    }
    try {
      await editSiswa(user.uid, editSiswaId, editSiswaNama);
      setEditSiswaId("");
      setEditSiswaNama("");
      setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
      setPesan({ tipe: "sukses", teks: "Nama siswa berhasil diperbarui." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleArsipSiswa(s) {
    if (!confirm(`Arsipkan siswa "${s.nama}"? (Bisa dipulihkan kapan saja dari tab Arsip.)`))
      return;
    await arsipkanSiswa(user.uid, s.id);
    setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
  }

  async function handlePulihkanSiswa(s) {
    await pulihkanSiswa(user.uid, s.id);
    setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
    setPesan({ tipe: "sukses", teks: `Siswa "${s.nama}" dikembalikan ke daftar aktif.` });
  }

  async function handleHapusPermanenSiswa(s) {
    if (
      !confirm(
        `HAPUS PERMANEN siswa "${s.nama}"? Tindakan ini tidak bisa dibatalkan. (Gunakan tombol Arsip jika masih ingin menyimpan riwayat nilai/absensinya.)`
      )
    )
      return;
    await hapusSiswaPermanen(user.uid, s.id);
    setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
    setPesan({ tipe: "sukses", teks: `Siswa "${s.nama}" dihapus permanen.` });
  }

  async function handleRapikanDuplikat() {
    if (
      !confirm(
        `Ditemukan ${siswaGanda.length} nama ganda. Arsipkan salinan kembarnya dan sisakan 1 nama per siswa?`
      )
    )
      return;
    const jumlah = await rapikanSiswaGanda(user.uid, daftarSiswa);
    setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
    setPesan({
      tipe: "sukses",
      teks: `${jumlah} data siswa ganda berhasil dirapikan.`,
    });
  }

  async function handleImportExcel(e) {
    const file = e.target.files?.[0];
    if (!file || !kelasTerpilih) return;
    setPesan(null);
    try {
      const hasil = await importSiswaDariExcel(
        user.uid,
        kelasTerpilih,
        file,
        daftarSiswa
      );
      setSemuaSiswa(await ambilSemuaSiswaKelas(user.uid, kelasTerpilih));
      const infoLewat =
        hasil.dilewati > 0
          ? ` (${hasil.dilewati} nama duplikat dilewati otomatis)`
          : "";
      setPesan({
        tipe: hasil.ditambahkan > 0 ? "sukses" : "info",
        teks:
          hasil.ditambahkan > 0
            ? `${hasil.ditambahkan} siswa baru berhasil diimpor dari Excel${infoLewat}.`
            : `Tidak ada siswa baru ditambahkan karena seluruh ${hasil.dilewati} nama sudah ada di kelas ini.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      e.target.value = "";
    }
  }

  const objTA = daftarTA.find((t) => t.id === taTerpilih);
  const objKelas = daftarKelas.find((k) => k.id === kelasTerpilih);

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Memuat data kelas & siswa...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-sm flex justify-between items-center gap-2 border ${
            pesan.tipe === "error"
              ? "bg-red-50 text-red-700 border-red-200"
              : pesan.tipe === "info"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          <span>{pesan.teks}</span>
          <button onClick={() => setPesan(null)} className="font-bold px-2">
            ×
          </button>
        </div>
      )}

      {/* PROFIL & LOGO SEKOLAH */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LogoSekolah
              logoUrl={profil.logoUrl}
              namaSekolah={profil.namaSekolah}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                Identitas Madrasah / Guru
              </p>
              <h2 className="font-bold text-slate-800 text-base truncate">
                {profil.namaSekolah || "MI Salafiyah Wareng"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {profil.namaGuru || "Guru"} • Akun: {user.email?.replace("@kelasku.local", "")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditProfil(!editProfil);
              setInputLogo(profil.logoUrl || "");
            }}
            className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium"
          >
            {editProfil ? "Tutup Edit" : "Edit Profil & Logo"}
          </button>
        </div>

        {editProfil && (
          <form onSubmit={handleSimpanProfil} className="mt-4 pt-4 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Nama Lengkap Guru
                </label>
                <input
                  type="text"
                  required
                  value={profil.namaGuru || ""}
                  onChange={(e) => setProfil({ ...profil, namaGuru: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Nama Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  required
                  value={profil.namaSekolah || ""}
                  onChange={(e) => setProfil({ ...profil, namaSekolah: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Logo MI Salafiyah Wareng / Sekolah
                </p>
                <a
                  href={LINK_HALAMAN_LOGO_MI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-emerald-700 underline hover:text-emerald-800"
                >
                  Buka halaman ImgBB logo ↗
                </a>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer text-center shrink-0">
                  {memprosesLogo ? "Memproses..." : "Unggah File Logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUnggahLogo}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={inputLogo.startsWith("data:image/") ? "" : inputLogo}
                  onChange={(e) => setInputLogo(e.target.value)}
                  placeholder={
                    inputLogo.startsWith("data:image/")
                      ? "Logo tersimpan dari file unggahan"
                      : "Atau tempel Direct Link (https://i.ibb.co/...)"
                  }
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                />
                {inputLogo && (
                  <button
                    type="button"
                    onClick={() => setInputLogo("")}
                    className="px-2.5 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg shrink-0"
                  >
                    Hapus Logo
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Paling praktis: unggah file PNG/JPG logo langsung (otomatis dikompres ringan, tampil di login, sidebar, kop PDF & kartu siswa). Jika memakai ImgBB, gunakan <b>Direct link</b> (`https://i.ibb.co/...`), bukan link halaman pratinjau.
              </p>
            </div>

            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
            >
              Simpan Profil & Logo
            </button>
          </form>
        )}
      </section>

      {/* TAHUN AJARAN */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
          1. Tahun Ajaran
        </h3>
        <form onSubmit={handleTambahTA} className="flex gap-2">
          <input
            type="text"
            placeholder="Misal: 2026/2027"
            value={inputTA}
            onChange={(e) => setInputTA(e.target.value)}
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg shrink-0"
          >
            + Tambah
          </button>
        </form>

        {daftarTA.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada tahun ajaran.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {daftarTA.map((ta) => (
              <button
                key={ta.id}
                onClick={() => setTaTerpilih(ta.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  taTerpilih === ta.id
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-700 border-slate-300"
                }`}
              >
                {ta.nama} {ta.diarsipkan ? "(Arsip)" : ""}
              </button>
            ))}
          </div>
        )}

        {objTA && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            {editTaId === objTA.id ? (
              <form onSubmit={handleSimpanEditTA} className="flex flex-wrap items-center gap-1.5 w-full">
                <input
                  type="text"
                  autoFocus
                  value={editTaNama}
                  onChange={(e) => setEditTaNama(e.target.value)}
                  className="px-2.5 py-1 border border-emerald-400 rounded-lg text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-semibold"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => setEditTaId("")}
                  className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg"
                >
                  Batal
                </button>
              </form>
            ) : (
              <>
                <span className="text-slate-500">Aksi TA &quot;{objTA.nama}&quot;:</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditTaId(objTA.id);
                    setEditTaNama(objTA.nama);
                  }}
                  className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg font-medium"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleArsipTA(objTA)}
                  className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-medium"
                >
                  {objTA.diarsipkan ? "Aktifkan" : "Arsipkan"}
                </button>
                <button
                  type="button"
                  onClick={() => handleHapusTA(objTA)}
                  className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg font-medium"
                >
                  Hapus
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* MULTI-KELAS */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
          2. Pilih / Kelola Kelas
        </h3>
        {!taTerpilih ? (
          <p className="text-xs text-slate-500">
            Tambahkan Tahun Ajaran terlebih dahulu.
          </p>
        ) : (
          <>
            <form onSubmit={handleTambahKelas} className="flex gap-2">
              <input
                type="text"
                placeholder="Misal: Kelas 4A"
                value={inputKelas}
                onChange={(e) => setInputKelas(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg shrink-0"
              >
                + Kelas
              </button>
            </form>

            {daftarKelas.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada kelas pada tahun ajaran ini.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {daftarKelas.map((k) => (
                  <button
                    key={k.id}
                    onClick={() => setKelasTerpilih(k.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      kelasTerpilih === k.id
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-300"
                    }`}
                  >
                    {k.nama}
                  </button>
                ))}
              </div>
            )}

            {objKelas && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                {editKelasId === objKelas.id ? (
                  <form onSubmit={handleSimpanEditKelas} className="flex flex-wrap items-center gap-1.5 w-full">
                    <input
                      type="text"
                      autoFocus
                      value={editKelasNama}
                      onChange={(e) => setEditKelasNama(e.target.value)}
                      className="px-2.5 py-1 border border-emerald-400 rounded-lg text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-semibold"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditKelasId("")}
                      className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg"
                    >
                      Batal
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="text-slate-500">Aksi Kelas &quot;{objKelas.nama}&quot;:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditKelasId(objKelas.id);
                        setEditKelasNama(objKelas.nama);
                      }}
                      className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg font-medium"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHapusKelas(objKelas)}
                      className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg font-medium"
                    >
                      Hapus
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* DATA SISWA (Tambah, Edit, Arsip, Pulihkan, Hapus Permanen) */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
              3. Data Siswa {objKelas ? `— ${objKelas.nama}` : ""}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              {daftarSiswa.length} aktif
            </span>
          </div>

          {kelasTerpilih && (
            <div className="flex flex-wrap gap-1.5">
              <label className="px-2.5 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-medium cursor-pointer hover:bg-blue-100">
                Import Excel
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportExcel}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  exportSiswaKeExcel(daftarSiswa, objKelas?.nama || "Kelas")
                }
                disabled={daftarSiswa.length === 0}
                className="px-2.5 py-1.5 bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-200 disabled:opacity-50"
              >
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => setTampilkanArsip(!tampilkanArsip)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                  tampilkanArsip
                    ? "bg-amber-100 text-amber-900 border-amber-300"
                    : "bg-slate-50 text-slate-600 border-slate-300"
                }`}
              >
                Arsip ({daftarSiswaArsip.length})
              </button>
            </div>
          )}
        </div>

        {siswaGanda.length > 0 && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              Ditemukan <b>{siswaGanda.length} nama siswa ganda</b> di kelas ini.
            </span>
            <button
              type="button"
              onClick={handleRapikanDuplikat}
              className="px-2.5 py-1 bg-amber-600 text-white rounded-lg font-semibold"
            >
              Rapikan Otomatis
            </button>
          </div>
        )}

        {!kelasTerpilih ? (
          <p className="text-xs text-slate-500">
            Pilih atau buat kelas terlebih dahulu.
          </p>
        ) : (
          <>
            <form onSubmit={handleTambahSiswa} className="flex gap-2">
              <input
                type="text"
                placeholder="Nama lengkap siswa"
                value={inputSiswa}
                onChange={(e) => setInputSiswa(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg shrink-0"
              >
                + Siswa
              </button>
            </form>

            {!tampilkanArsip ? (
              daftarSiswa.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  Belum ada siswa aktif di kelas ini.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {daftarSiswa.map((s, idx) => (
                    <li
                      key={s.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      {editSiswaId === s.id ? (
                        <form
                          onSubmit={handleSimpanEditSiswa}
                          className="flex-1 flex flex-wrap gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editSiswaNama}
                            onChange={(e) => setEditSiswaNama(e.target.value)}
                            className="flex-1 min-w-[160px] px-2.5 py-1 border border-emerald-400 rounded-lg text-xs sm:text-sm text-slate-900"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditSiswaId("");
                              setEditSiswaNama("");
                            }}
                            className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs rounded-lg"
                          >
                            Batal
                          </button>
                        </form>
                      ) : (
                        <>
                          <span className="text-slate-800">
                            <span className="text-slate-400 mr-2 text-xs">
                              {idx + 1}.
                            </span>
                            {s.nama}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditSiswaId(s.id);
                                setEditSiswaNama(s.nama);
                              }}
                              className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArsipSiswa(s)}
                              className="px-2 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
                            >
                              Arsip
                            </button>
                            <button
                              type="button"
                              onClick={() => handleHapusPermanenSiswa(s)}
                              className="px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                            >
                              Hapus
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-amber-800">
                  Siswa Diarsipkan (tidak muncul di absensi/nilai baru, aman bagi riwayat lama)
                </p>
                {daftarSiswaArsip.length === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada siswa yang diarsipkan.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {daftarSiswaArsip.map((s) => (
                      <li
                        key={s.id}
                        className="py-2 flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-slate-500 line-through">{s.nama}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePulihkanSiswa(s)}
                            className="px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg"
                          >
                            Pulihkan
                          </button>
                          <button
                            type="button"
                            onClick={() => handleHapusPermanenSiswa(s)}
                            className="px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                          >
                            Hapus Permanen
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* PENGELOLA DAFTAR MATA PELAJARAN */}
      <KelolaMapelPanel
        uid={user.uid}
        daftarMapel={daftarMapel}
        onDaftarBerubah={onMapelBerubah}
        judul="4. Kelola Daftar Mata Pelajaran (Mapel)"
      />
    </div>
  );
}
