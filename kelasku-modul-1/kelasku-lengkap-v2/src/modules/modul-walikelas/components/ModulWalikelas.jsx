"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
  getTanggalHariIni,
  DAFTAR_HARI,
  ambilAnekdotKelas,
  simpanAnekdot,
  hapusAnekdot,
  ambilStatusPinKonseling,
  buatAtauGantiPinKonseling,
  verifikasiPinKonseling,
  ambilKonselingKelas,
  simpanKonseling,
  hapusKonseling,
  ambilKasKelas,
  simpanKas,
  hapusKas,
  ambilJadwalKelas,
  simpanJadwal,
  hapusJadwal,
  ambilPiketKelas,
  simpanPiketKelas,
  ambilPrestasiKelas,
  simpanPrestasi,
  hapusPrestasi,
} from "../services/walikelasService";
import { formatRupiah } from "@/lib/firestoreHelper";

export default function ModulWalikelas({ user, daftarMapel = [] }) {
  const [tab, setTab] = useState("anekdot");
  const [daftarTA, setDaftarTA] = useState([]);
  const [taTerpilih, setTaTerpilih] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasTerpilih, setKelasTerpilih] = useState("");
  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState(null);

  // Data per tab
  const [anekdotList, setAnekdotList] = useState([]);
  const [konselingList, setKonselingList] = useState([]);
  const [kasList, setKasList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [piketMap, setPiketMap] = useState({});
  const [prestasiList, setPrestasiList] = useState([]);

  // PIN Konseling
  const [pinConfig, setPinConfig] = useState(null);
  const [konselingTerbuka, setKonselingTerbuka] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBaru, setPinBaru] = useState("");
  const [modeGantiPin, setModeGantiPin] = useState(false);

  // Form states
  const [formAnekdot, setFormAnekdot] = useState({
    id: "",
    siswaId: "",
    tanggal: getTanggalHariIni(),
    jenis: "Positif",
    kategori: "Sikap",
    catatan: "",
    tindakLanjut: "",
  });
  const [formKonseling, setFormKonseling] = useState({
    id: "",
    siswaId: "",
    tanggal: getTanggalHariIni(),
    jenis: "Konseling",
    permasalahan: "",
    hasilSolusi: "",
    pihakTerkait: "",
  });
  const [formKas, setFormKas] = useState({
    id: "",
    tanggal: getTanggalHariIni(),
    jenis: "masuk",
    nominal: "",
    keterangan: "",
  });
  const [formJadwal, setFormJadwal] = useState({
    id: "",
    hari: "Senin",
    jamKe: "1-2",
    mapel: daftarMapel[0] || "Matematika",
    catatan: "",
  });
  const [formPrestasi, setFormPrestasi] = useState({
    id: "",
    siswaId: "",
    tanggal: getTanggalHariIni(),
    jenis: "Prestasi",
    judul: "",
    tingkat: "Sekolah",
    catatan: "",
  });

  const siswaAktif = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );

  const ringkasanKas = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    kasList.forEach((k) => {
      if (k.jenis === "keluar") keluar += Number(k.nominal) || 0;
      else masuk += Number(k.nominal) || 0;
    });
    return { masuk, keluar, saldo: masuk - keluar };
  }, [kasList]);

  useEffect(() => {
    async function muatAwal() {
      setLoading(true);
      try {
        const [ta, pin] = await Promise.all([
          ambilTahunAjaran(user.uid),
          ambilStatusPinKonseling(user.uid),
        ]);
        setDaftarTA(ta);
        setPinConfig(pin);
        const aktif = ta.find((t) => !t.diarsipkan) || ta[0];
        if (aktif) setTaTerpilih(aktif.id);
      } catch (err) {
        setPesan({ tipe: "error", teks: "Gagal memuat: " + err.message });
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
      setKelasTerpilih((prev) =>
        k.some((i) => i.id === prev) ? prev : k[0]?.id || ""
      );
    });
  }, [user.uid, taTerpilih]);

  useEffect(() => {
    if (!kelasTerpilih) {
      setSemuaSiswa([]);
      return;
    }
    Promise.all([
      ambilSemuaSiswaKelas(user.uid, kelasTerpilih),
      ambilAnekdotKelas(user.uid, kelasTerpilih),
      ambilKasKelas(user.uid, kelasTerpilih),
      ambilJadwalKelas(user.uid, kelasTerpilih),
      ambilPiketKelas(user.uid, kelasTerpilih),
      ambilPrestasiKelas(user.uid, kelasTerpilih),
    ]).then(([s, a, k, j, p, pr]) => {
      setSemuaSiswa(s);
      setAnekdotList(a);
      setKasList(k);
      setJadwalList(j);
      setPiketMap(p);
      setPrestasiList(pr);
      const firstId = s.find((x) => !x.diarsipkan)?.id || "";
      setFormAnekdot((f) => ({ ...f, siswaId: f.siswaId || firstId }));
      setFormKonseling((f) => ({ ...f, siswaId: f.siswaId || firstId }));
      setFormPrestasi((f) => ({ ...f, siswaId: f.siswaId || firstId }));
    });
    if (konselingTerbuka) {
      ambilKonselingKelas(user.uid, kelasTerpilih).then(setKonselingList);
    }
  }, [user.uid, kelasTerpilih, konselingTerbuka]);

  // --- HANDLERS ANEKDOT ---
  async function handleSimpanAnekdot(e) {
    e.preventDefault();
    const siswa = semuaSiswa.find((s) => s.id === formAnekdot.siswaId);
    if (!siswa || !formAnekdot.catatan.trim()) return;
    try {
      await simpanAnekdot(user.uid, {
        ...formAnekdot,
        kelasId: kelasTerpilih,
        tahunAjaranId: taTerpilih,
        namaSiswa: siswa.nama,
      });
      setAnekdotList(await ambilAnekdotKelas(user.uid, kelasTerpilih));
      setFormAnekdot({
        id: "",
        siswaId: siswa.id,
        tanggal: getTanggalHariIni(),
        jenis: "Positif",
        kategori: "Sikap",
        catatan: "",
        tindakLanjut: "",
      });
      setPesan({ tipe: "sukses", teks: "Catatan anekdot disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  // --- HANDLERS KONSELING + PIN ---
  async function handleBuatPin(e) {
    e.preventDefault();
    try {
      const res = await buatAtauGantiPinKonseling(user.uid, pinBaru);
      setPinConfig(res.config);
      setPinBaru("");
      setModeGantiPin(false);
      setKonselingTerbuka(true);
      setKonselingList(await ambilKonselingKelas(user.uid, kelasTerpilih));
      setPesan({ tipe: "sukses", teks: "PIN Konseling berhasil disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleBukaPin(e) {
    e.preventDefault();
    const valid = await verifikasiPinKonseling(pinInput, pinConfig);
    if (!valid) {
      setPesan({ tipe: "error", teks: "PIN salah. Coba lagi." });
      return;
    }
    setPinInput("");
    setKonselingTerbuka(true);
    setKonselingList(await ambilKonselingKelas(user.uid, kelasTerpilih));
  }

  async function handleSimpanKonseling(e) {
    e.preventDefault();
    const siswa = semuaSiswa.find((s) => s.id === formKonseling.siswaId);
    if (!siswa || !formKonseling.permasalahan.trim()) return;
    try {
      await simpanKonseling(user.uid, {
        ...formKonseling,
        kelasId: kelasTerpilih,
        tahunAjaranId: taTerpilih,
        namaSiswa: siswa.nama,
      });
      setKonselingList(await ambilKonselingKelas(user.uid, kelasTerpilih));
      setFormKonseling({
        id: "",
        siswaId: siswa.id,
        tanggal: getTanggalHariIni(),
        jenis: "Konseling",
        permasalahan: "",
        hasilSolusi: "",
        pihakTerkait: "",
      });
      setPesan({ tipe: "sukses", teks: "Catatan konseling rahasia disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  // --- HANDLERS KAS ---
  async function handleSimpanKas(e) {
    e.preventDefault();
    try {
      await simpanKas(user.uid, {
        ...formKas,
        kelasId: kelasTerpilih,
        tahunAjaranId: taTerpilih,
      });
      setKasList(await ambilKasKelas(user.uid, kelasTerpilih));
      setFormKas({
        id: "",
        tanggal: getTanggalHariIni(),
        jenis: "masuk",
        nominal: "",
        keterangan: "",
      });
      setPesan({ tipe: "sukses", teks: "Transaksi kas disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  // --- HANDLERS JADWAL & PIKET ---
  async function handleSimpanJadwal(e) {
    e.preventDefault();
    try {
      await simpanJadwal(user.uid, {
        ...formJadwal,
        kelasId: kelasTerpilih,
        tahunAjaranId: taTerpilih,
      });
      setJadwalList(await ambilJadwalKelas(user.uid, kelasTerpilih));
      setFormJadwal({
        id: "",
        hari: formJadwal.hari,
        jamKe: "",
        mapel: formJadwal.mapel,
        catatan: "",
      });
      setPesan({ tipe: "sukses", teks: "Jadwal pelajaran disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  async function handleSimpanPiket() {
    try {
      await simpanPiketKelas(user.uid, kelasTerpilih, piketMap);
      setPesan({ tipe: "sukses", teks: "Jadwal piket kebersihan disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  // --- HANDLERS PRESTASI ---
  async function handleSimpanPrestasi(e) {
    e.preventDefault();
    const siswa = semuaSiswa.find((s) => s.id === formPrestasi.siswaId);
    if (!siswa || !formPrestasi.judul.trim()) return;
    try {
      await simpanPrestasi(user.uid, {
        ...formPrestasi,
        kelasId: kelasTerpilih,
        tahunAjaranId: taTerpilih,
        namaSiswa: siswa.nama,
      });
      setPrestasiList(await ambilPrestasiKelas(user.uid, kelasTerpilih));
      setFormPrestasi({
        id: "",
        siswaId: siswa.id,
        tanggal: getTanggalHariIni(),
        jenis: "Prestasi",
        judul: "",
        tingkat: "Sekolah",
        catatan: "",
      });
      setPesan({ tipe: "sukses", teks: "Log prestasi/ekskul disimpan." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Memuat modul wali kelas...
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
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          <span>{pesan.teks}</span>
          <button onClick={() => setPesan(null)} className="font-bold px-2">
            ×
          </button>
        </div>
      )}

      {/* FILTER TA & KELAS */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Tahun Ajaran</label>
          <select
            value={taTerpilih}
            onChange={(e) => setTaTerpilih(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          >
            {daftarTA.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nama}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Kelas</label>
          <select
            value={kelasTerpilih}
            onChange={(e) => setKelasTerpilih(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          >
            {daftarKelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* SUB-TAB NAVIGASI */}
      <div className="flex flex-wrap gap-1.5 bg-slate-200/70 p-1 rounded-xl">
        {[
          { id: "anekdot", label: "Buku Kasus" },
          { id: "konseling", label: "Konseling (PIN)" },
          { id: "kas", label: "Kas Kelas" },
          { id: "jadwal", label: "Jadwal & Piket" },
          { id: "prestasi", label: "Prestasi & Ekskul" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === t.id
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!kelasTerpilih ? (
        <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Pilih atau buat kelas terlebih dahulu di menu <b>Kelas & Siswa</b>.
        </div>
      ) : (
        <>
          {/* ========== TAB 1: ANEKDOT ========== */}
          {tab === "anekdot" && (
            <div className="space-y-4">
              <form
                onSubmit={handleSimpanAnekdot}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
              >
                <h3 className="font-semibold text-slate-800 text-sm">
                  {formAnekdot.id ? "Edit Catatan Anekdot" : "Tambah Catatan Anekdot / Buku Kasus"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    required
                    value={formAnekdot.siswaId}
                    onChange={(e) =>
                      setFormAnekdot({ ...formAnekdot, siswaId: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {siswaAktif.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    required
                    value={formAnekdot.tanggal}
                    onChange={(e) =>
                      setFormAnekdot({ ...formAnekdot, tanggal: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                  />
                  <select
                    value={formAnekdot.jenis}
                    onChange={(e) =>
                      setFormAnekdot({ ...formAnekdot, jenis: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                  >
                    <option value="Positif">Perilaku Positif</option>
                    <option value="Pembinaan">Perlu Pembinaan / Kasus</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Deskripsi kejadian / perilaku yang diamati..."
                  value={formAnekdot.catatan}
                  onChange={(e) =>
                    setFormAnekdot({ ...formAnekdot, catatan: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Tindak lanjut (opsional)"
                  value={formAnekdot.tindakLanjut}
                  onChange={(e) =>
                    setFormAnekdot({ ...formAnekdot, tindakLanjut: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg"
                  >
                    {formAnekdot.id ? "Simpan Perubahan" : "Simpan Catatan"}
                  </button>
                  {formAnekdot.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormAnekdot({
                          id: "",
                          siswaId: siswaAktif[0]?.id || "",
                          tanggal: getTanggalHariIni(),
                          jenis: "Positif",
                          kategori: "Sikap",
                          catatan: "",
                          tindakLanjut: "",
                        })
                      }
                      className="px-3 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
                <h4 className="font-semibold text-slate-800 text-sm">
                  Riwayat Catatan ({anekdotList.length})
                </h4>
                {anekdotList.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada catatan anekdot.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {anekdotList.map((a) => (
                      <li key={a.id} className="py-2.5 flex flex-wrap justify-between gap-2 text-xs sm:text-sm">
                        <div className="space-y-0.5 max-w-xl">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">
                              {a.namaSiswa}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                a.jenis === "Positif"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-amber-50 text-amber-800 border border-amber-200"
                              }`}
                            >
                              {a.jenis}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {a.tanggal}
                            </span>
                          </div>
                          <p className="text-slate-600">{a.catatan}</p>
                          {a.tindakLanjut && (
                            <p className="text-[11px] text-slate-500">
                              Tindak lanjut: {a.tindakLanjut}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1.5 items-start">
                          <button
                            onClick={() => setFormAnekdot(a)}
                            className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-lg"
                          >
                            Edit
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm("Hapus catatan anekdot ini?")) return;
                              await hapusAnekdot(user.uid, a.id);
                              setAnekdotList(
                                await ambilAnekdotKelas(user.uid, kelasTerpilih)
                              );
                            }}
                            className="px-2 py-1 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* ========== TAB 2: KONSELING & HOME VISIT (PIN) ========== */}
          {tab === "konseling" && (
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
              {!pinConfig || modeGantiPin ? (
                <form onSubmit={handleBuatPin} className="max-w-sm space-y-3">
                  <h3 className="font-semibold text-slate-800 text-sm">
                    {pinConfig
                      ? "Ganti PIN Konseling"
                      : "Buat PIN Pengaman Konseling (Rahasia)"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Catatan konseling & home visit dikunci dengan PIN 4–6 angka yang dienkripsi (SHA-256) dan tidak ikut tercetak di Kartu Laporan Siswa.
                  </p>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="Masukkan 4–6 angka PIN"
                    value={pinBaru}
                    onChange={(e) => setPinBaru(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg"
                    >
                      Simpan PIN
                    </button>
                    {modeGantiPin && (
                      <button
                        type="button"
                        onClick={() => setModeGantiPin(false)}
                        className="px-3 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </form>
              ) : !konselingTerbuka ? (
                <form onSubmit={handleBukaPin} className="max-w-sm space-y-3">
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Area Terkunci — Masukkan PIN Konseling
                  </h3>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="PIN 4–6 angka"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg"
                  >
                    Buka Catatan Konseling
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-800 text-sm">
                      Catatan Konseling & Home Visit (Terbuka)
                    </h3>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setModeGantiPin(true)}
                        className="px-2.5 py-1 text-xs bg-slate-100 text-slate-700 border border-slate-300 rounded-lg"
                      >
                        Ganti PIN
                      </button>
                      <button
                        onClick={() => setKonselingTerbuka(false)}
                        className="px-2.5 py-1 text-xs bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-medium"
                      >
                        Kunci Lagi
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleSimpanKonseling} className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        required
                        value={formKonseling.siswaId}
                        onChange={(e) =>
                          setFormKonseling({ ...formKonseling, siswaId: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                      >
                        <option value="">-- Pilih Siswa --</option>
                        {siswaAktif.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nama}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        required
                        value={formKonseling.tanggal}
                        onChange={(e) =>
                          setFormKonseling({ ...formKonseling, tanggal: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                      />
                      <select
                        value={formKonseling.jenis}
                        onChange={(e) =>
                          setFormKonseling({ ...formKonseling, jenis: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                      >
                        <option value="Konseling">Konseling Siswa</option>
                        <option value="Home Visit">Home Visit</option>
                        <option value="Panggilan Ortu">Panggilan Orang Tua</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      required
                      placeholder="Pokok permasalahan / topik..."
                      value={formKonseling.permasalahan}
                      onChange={(e) =>
                        setFormKonseling({ ...formKonseling, permasalahan: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                    />
                    <input
                      type="text"
                      placeholder="Hasil kesepakatan / solusi"
                      value={formKonseling.hasilSolusi}
                      onChange={(e) =>
                        setFormKonseling({ ...formKonseling, hasilSolusi: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                      >
                        {formKonseling.id ? "Simpan Perubahan" : "Simpan Rahasia"}
                      </button>
                      {formKonseling.id && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormKonseling({
                              id: "",
                              siswaId: siswaAktif[0]?.id || "",
                              tanggal: getTanggalHariIni(),
                              jenis: "Konseling",
                              permasalahan: "",
                              hasilSolusi: "",
                              pihakTerkait: "",
                            })
                          }
                          className="px-3 py-2 bg-slate-200 text-slate-700 text-xs rounded-lg"
                        >
                          Batal
                        </button>
                      )}
                    </div>
                  </form>

                  <ul className="divide-y divide-slate-100">
                    {konselingList.length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada catatan konseling.</p>
                    ) : (
                      konselingList.map((k) => (
                        <li key={k.id} className="py-2.5 flex flex-wrap justify-between gap-2 text-xs sm:text-sm">
                          <div>
                            <p className="font-semibold text-slate-800">
                              {k.namaSiswa}{" "}
                              <span className="text-[11px] font-normal text-slate-500">
                                • {k.jenis} • {k.tanggal}
                              </span>
                            </p>
                            <p className="text-slate-600">{k.permasalahan}</p>
                            {k.hasilSolusi && (
                              <p className="text-[11px] text-emerald-700">
                                Solusi: {k.hasilSolusi}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-1.5 items-start">
                            <button
                              onClick={() => setFormKonseling(k)}
                              className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-lg"
                            >
                              Edit
                            </button>
                            <button
                              onClick={async () => {
                                if (!confirm("Hapus catatan konseling ini?")) return;
                                await hapusKonseling(user.uid, k.id);
                                setKonselingList(
                                  await ambilKonselingKelas(user.uid, kelasTerpilih)
                                );
                              }}
                              className="px-2 py-1 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg"
                            >
                              Hapus
                            </button>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ========== TAB 3: KAS KELAS ========== */}
          {tab === "kas" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  <p className="text-[11px] text-emerald-700 font-medium">Total Pemasukan</p>
                  <p className="text-lg font-bold text-emerald-800">
                    {formatRupiah(ringkasanKas.masuk)}
                  </p>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-[11px] text-red-700 font-medium">Total Pengeluaran</p>
                  <p className="text-lg font-bold text-red-800">
                    {formatRupiah(ringkasanKas.keluar)}
                  </p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                  <p className="text-[11px] text-blue-700 font-medium">Saldo Saat Ini</p>
                  <p className="text-lg font-bold text-blue-800">
                    {formatRupiah(ringkasanKas.saldo)}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSimpanKas}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
              >
                <h3 className="font-semibold text-slate-800 text-sm">
                  {formKas.id ? "Edit Transaksi Kas" : "Catat Pemasukan / Pengeluaran Kas"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="date"
                    required
                    value={formKas.tanggal}
                    onChange={(e) => setFormKas({ ...formKas, tanggal: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                  <select
                    value={formKas.jenis}
                    onChange={(e) => setFormKas({ ...formKas, jenis: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  >
                    <option value="masuk">Pemasukan (+)</option>
                    <option value="keluar">Pengeluaran (-)</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="Nominal (Rp)"
                    value={formKas.nominal}
                    onChange={(e) => setFormKas({ ...formKas, nominal: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Keterangan"
                    value={formKas.keterangan}
                    onChange={(e) => setFormKas({ ...formKas, keterangan: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg"
                  >
                    {formKas.id ? "Simpan Perubahan" : "Simpan Transaksi"}
                  </button>
                  {formKas.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormKas({
                          id: "",
                          tanggal: getTanggalHariIni(),
                          jenis: "masuk",
                          nominal: "",
                          keterangan: "",
                        })
                      }
                      className="px-3 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <ul className="divide-y divide-slate-100">
                  {kasList.length === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada transaksi kas.</p>
                  ) : (
                    kasList.map((k) => (
                      <li key={k.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm">
                        <div>
                          <p className="font-medium text-slate-800">{k.keterangan}</p>
                          <p className="text-[11px] text-slate-400">{k.tanggal}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold ${
                              k.jenis === "keluar" ? "text-red-600" : "text-emerald-700"
                            }`}
                          >
                            {k.jenis === "keluar" ? "-" : "+"}
                            {formatRupiah(k.nominal)}
                          </span>
                          <button
                            onClick={() => setFormKas(k)}
                            className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-lg"
                          >
                            Edit
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm("Hapus transaksi kas ini?")) return;
                              await hapusKas(user.uid, k.id);
                              setKasList(await ambilKasKelas(user.uid, kelasTerpilih));
                            }}
                            className="px-2 py-1 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          )}

          {/* ========== TAB 4: JADWAL & PIKET ========== */}
          {tab === "jadwal" && (
            <div className="space-y-4">
              <form
                onSubmit={handleSimpanJadwal}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
              >
                <h3 className="font-semibold text-slate-800 text-sm">
                  {formJadwal.id ? "Edit Jadwal Pelajaran" : "Tambah Jadwal Pelajaran"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={formJadwal.hari}
                    onChange={(e) => setFormJadwal({ ...formJadwal, hari: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  >
                    {DAFTAR_HARI.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Jam ke / Waktu (misal: 07.00-08.10)"
                    value={formJadwal.jamKe}
                    onChange={(e) => setFormJadwal({ ...formJadwal, jamKe: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                  <select
                    value={formJadwal.mapel}
                    onChange={(e) => setFormJadwal({ ...formJadwal, mapel: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  >
                    {(daftarMapel.length > 0 ? daftarMapel : ["Umum"]).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Catatan (opsional)"
                    value={formJadwal.catatan}
                    onChange={(e) => setFormJadwal({ ...formJadwal, catatan: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                  >
                    {formJadwal.id ? "Simpan Perubahan" : "+ Tambah Jadwal"}
                  </button>
                  {formJadwal.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormJadwal({
                          id: "",
                          hari: "Senin",
                          jamKe: "",
                          mapel: daftarMapel[0] || "Matematika",
                          catatan: "",
                        })
                      }
                      className="px-3 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {DAFTAR_HARI.map((hari) => {
                  const items = jadwalList
                    .filter((j) => j.hari === hari)
                    .sort((a, b) => (a.jamKe || "").localeCompare(b.jamKe || ""));
                  return (
                    <div key={hari} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm space-y-2">
                      <h4 className="font-bold text-emerald-700 text-sm border-b border-slate-100 pb-1">
                        {hari}
                      </h4>
                      {items.length === 0 ? (
                        <p className="text-[11px] text-slate-400">Belum ada jadwal.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs">
                          {items.map((j) => (
                            <li key={j.id} className="flex justify-between items-start gap-1">
                              <div>
                                <p className="font-semibold text-slate-800">{j.mapel}</p>
                                <p className="text-[11px] text-slate-500">
                                  {j.jamKe} {j.catatan ? `• ${j.catatan}` : ""}
                                </p>
                              </div>
                              <div className="flex gap-1 shrink-0">
                                <button
                                  onClick={() => setFormJadwal(j)}
                                  className="text-blue-600 text-[11px] hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={async () => {
                                    if (!confirm("Hapus jadwal ini?")) return;
                                    await hapusJadwal(user.uid, j.id);
                                    setJadwalList(
                                      await ambilJadwalKelas(user.uid, kelasTerpilih)
                                    );
                                  }}
                                  className="text-red-600 text-[11px] hover:underline"
                                >
                                  Hapus
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold text-slate-800 text-sm">
                    Jadwal Piket Kebersihan Kelas
                  </h4>
                  <button
                    onClick={handleSimpanPiket}
                    className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Simpan Piket
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {DAFTAR_HARI.map((hari) => (
                    <div key={hari}>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {hari}
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Daftar nama siswa piket..."
                        value={piketMap[hari] || ""}
                        onChange={(e) =>
                          setPiketMap({ ...piketMap, [hari]: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========== TAB 5: PRESTASI & EKSKUL ========== */}
          {tab === "prestasi" && (
            <div className="space-y-4">
              <form
                onSubmit={handleSimpanPrestasi}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
              >
                <h3 className="font-semibold text-slate-800 text-sm">
                  {formPrestasi.id ? "Edit Log Prestasi / Ekskul" : "Catat Prestasi / Ekstrakurikuler"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    required
                    value={formPrestasi.siswaId}
                    onChange={(e) =>
                      setFormPrestasi({ ...formPrestasi, siswaId: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {siswaAktif.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    required
                    value={formPrestasi.tanggal}
                    onChange={(e) =>
                      setFormPrestasi({ ...formPrestasi, tanggal: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                  <select
                    value={formPrestasi.jenis}
                    onChange={(e) =>
                      setFormPrestasi({ ...formPrestasi, jenis: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  >
                    <option value="Prestasi">Prestasi / Lomba</option>
                    <option value="Ekskul">Keaktifan Ekskul</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Nama prestasi / kegiatan ekskul"
                    value={formPrestasi.judul}
                    onChange={(e) =>
                      setFormPrestasi({ ...formPrestasi, judul: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Tingkat (Sekolah / Kecamatan / Kabupaten)"
                    value={formPrestasi.tingkat}
                    onChange={(e) =>
                      setFormPrestasi({ ...formPrestasi, tingkat: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg"
                  >
                    {formPrestasi.id ? "Simpan Perubahan" : "Simpan Log"}
                  </button>
                  {formPrestasi.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormPrestasi({
                          id: "",
                          siswaId: siswaAktif[0]?.id || "",
                          tanggal: getTanggalHariIni(),
                          jenis: "Prestasi",
                          judul: "",
                          tingkat: "Sekolah",
                          catatan: "",
                        })
                      }
                      className="px-3 py-2 bg-slate-100 text-slate-700 text-xs rounded-lg"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <ul className="divide-y divide-slate-100">
                  {prestasiList.length === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada log prestasi/ekskul.</p>
                  ) : (
                    prestasiList.map((pr) => (
                      <li key={pr.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {pr.namaSiswa} — {pr.judul}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {pr.jenis} • Tingkat {pr.tingkat} • {pr.tanggal}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setFormPrestasi(pr)}
                            className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-lg"
                          >
                            Edit
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm("Hapus log ini?")) return;
                              await hapusPrestasi(user.uid, pr.id);
                              setPrestasiList(
                                await ambilPrestasiKelas(user.uid, kelasTerpilih)
                              );
                            }}
                            className="px-2 py-1 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg"
                          >
                            Hapus
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
