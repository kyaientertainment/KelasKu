"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
  ambilPresensiKelas,
  simpanPresensiHarian,
  getTanggalHariIni,
  getBulanDariTanggal,
  getSemesterDariTanggal,
  formatTanggalIndonesia,
  formatBulanIndonesia,
  hitungAlpaBulanMap,
  hitungRekapPresensi,
} from "../services/presensiService";
import {
  ambilHariLiburKegiatan,
  cariKegiatanTanggal,
} from "@/lib/hariLiburService";
import KelolaHariLiburPanel from "@/components/KelolaHariLiburPanel";

const STATUS_STYLE = {
  H: "bg-emerald-600 text-white border-emerald-600",
  S: "bg-blue-600 text-white border-blue-600",
  I: "bg-amber-500 text-white border-amber-500",
  A: "bg-red-600 text-white border-red-600",
};

const BANNER_LIBUR_STYLE = {
  "Libur Nasional/Sekolah": "bg-red-50 border-red-200 text-red-900",
  "Rapat Guru": "bg-amber-50 border-amber-200 text-amber-900",
  "Kegiatan Sekolah/Lomba": "bg-blue-50 border-blue-200 text-blue-900",
};

const URUTAN_STATUS = ["H", "S", "I", "A"];

export default function ModulPresensi({ user, onBukaKelasSiswa, konteksAwal }) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taAktif, setTaAktif] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasAktif, setKelasAktif] = useState(null);

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [semuaPresensi, setSemuaPresensi] = useState([]);
  const [daftarHariLibur, setDaftarHariLibur] = useState([]);
  const [modalLiburBuka, setModalLiburBuka] = useState(false);
  const [memuat, setMemuat] = useState(true);

  const [subTab, setSubTab] = useState("input");
  const [tanggal, setTanggal] = useState(
    konteksAwal?.tanggal || getTanggalHariIni()
  );
  const [targetKelasId, setTargetKelasId] = useState(
    konteksAwal?.kelasId || ""
  );

  const [draftCatatan, setDraftCatatan] = useState({});
  const [sudahTersimpan, setSudahTersimpan] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState(null);

  const [modeRekap, setModeRekap] = useState("bulan");
  const [bulanRekap, setBulanRekap] = useState(
    getBulanDariTanggal(konteksAwal?.tanggal || getTanggalHariIni())
  );
  const [semesterRekap, setSemesterRekap] = useState(
    getSemesterDariTanggal(konteksAwal?.tanggal || getTanggalHariIni())
  );

  // Tangkap konteks pintasan dari Dashboard (kelasId & tanggal)
  useEffect(() => {
    if (!konteksAwal) return;
    if (konteksAwal.tanggal) {
      setTanggal(konteksAwal.tanggal);
      setBulanRekap(getBulanDariTanggal(konteksAwal.tanggal));
      setSemesterRekap(getSemesterDariTanggal(konteksAwal.tanggal));
    }
    if (konteksAwal.kelasId) {
      setTargetKelasId(konteksAwal.kelasId);
      setSubTab("input");
    }
  }, [konteksAwal]);

  useEffect(() => {
    async function muatAwal() {
      setMemuat(true);
      try {
        const [ta, libur] = await Promise.all([
          ambilTahunAjaran(user.uid),
          ambilHariLiburKegiatan(user.uid).catch(() => []),
        ]);
        setDaftarTA(ta);
        setDaftarHariLibur(libur);
        const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
        if (aktif) setTaAktif(aktif.id);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat tahun ajaran: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatAwal();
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
      if (targetKelasId) {
        const ketemu = k.find((item) => item.id === targetKelasId);
        if (ketemu) {
          setKelasAktif(ketemu);
          setTargetKelasId("");
          return;
        }
      }
      setKelasAktif((prev) =>
        prev && k.some((item) => item.id === prev.id) ? prev : k[0] || null
      );
    }
    muatKelas();
  }, [user.uid, taAktif, targetKelasId]);

  useEffect(() => {
    if (!kelasAktif) {
      setSemuaSiswa([]);
      setSemuaPresensi([]);
      return;
    }
    async function muatDataKelas() {
      setMemuat(true);
      try {
        const [siswa, presensi] = await Promise.all([
          ambilSemuaSiswaKelas(user.uid, kelasAktif.id),
          ambilPresensiKelas(user.uid, kelasAktif.id),
        ]);
        setSemuaSiswa(siswa);
        setSemuaPresensi(presensi);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat data kelas: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatDataKelas();
  }, [user.uid, kelasAktif]);

  const siswaAktif = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );

  // Cek apakah tanggal yang dipilih masuk daftar Hari Libur / Kegiatan Sekolah
  const kegiatanTanggalDipilih = useMemo(
    () => cariKegiatanTanggal(daftarHariLibur, tanggal),
    [daftarHariLibur, tanggal]
  );

  useEffect(() => {
    const dokTanggal = semuaPresensi.find((d) => d.tanggal === tanggal);
    const draft = {};

    if (dokTanggal) {
      setSudahTersimpan(true);
      siswaAktif.forEach((s) => {
        const saved = dokTanggal.catatanSiswa?.[s.id];
        draft[s.id] = {
          nama: s.nama,
          status: saved?.status || "H",
          keterangan: saved?.keterangan || "",
        };
      });
      Object.entries(dokTanggal.catatanSiswa || {}).forEach(([sid, val]) => {
        if (!draft[sid]) {
          draft[sid] = {
            nama: val?.nama || "Siswa (Diarsipkan)",
            status: val?.status || "H",
            keterangan: val?.keterangan || "",
            diarsipkan: true,
          };
        }
      });
    } else {
      setSudahTersimpan(false);
      siswaAktif.forEach((s) => {
        draft[s.id] = {
          nama: s.nama,
          status: "H",
          keterangan: "",
        };
      });
    }

    setDraftCatatan(draft);
  }, [tanggal, siswaAktif, semuaPresensi]);

  const ringkasanInput = useMemo(() => {
    const hitung = { H: 0, S: 0, I: 0, A: 0 };
    Object.values(draftCatatan).forEach((item) => {
      if (hitung[item.status] !== undefined) hitung[item.status] += 1;
    });
    return hitung;
  }, [draftCatatan]);

  const bulanTanggalAktif = getBulanDariTanggal(tanggal);
  const alpaBulanIni = useMemo(
    () => hitungAlpaBulanMap(semuaPresensi, bulanTanggalAktif),
    [semuaPresensi, bulanTanggalAktif]
  );

  const tanggalTersimpanBulanIni = useMemo(
    () =>
      semuaPresensi
        .filter(
          (d) => (d.bulan || getBulanDariTanggal(d.tanggal)) === bulanTanggalAktif
        )
        .map((d) => d.tanggal)
        .sort((a, b) => (a < b ? 1 : -1)),
    [semuaPresensi, bulanTanggalAktif]
  );

  const dokRekapTerfilter = useMemo(() => {
    if (modeRekap === "bulan") {
      return semuaPresensi.filter(
        (d) => (d.bulan || getBulanDariTanggal(d.tanggal)) === bulanRekap
      );
    }
    return semuaPresensi.filter(
      (d) => (d.semester || getSemesterDariTanggal(d.tanggal)) === semesterRekap
    );
  }, [semuaPresensi, modeRekap, bulanRekap, semesterRekap]);

  const hasilRekap = useMemo(
    () =>
      hitungRekapPresensi({
        daftarDokumen: dokRekapTerfilter,
        daftarSiswaSemua: semuaSiswa,
      }),
    [dokRekapTerfilter, semuaSiswa]
  );

  function ubahStatus(siswaId, statusBaru) {
    setDraftCatatan((prev) => {
      const lama = prev[siswaId] || { nama: "", status: "H", keterangan: "" };
      return {
        ...prev,
        [siswaId]: {
          ...lama,
          status: statusBaru,
          keterangan: statusBaru === "H" ? "" : lama.keterangan,
        },
      };
    });
  }

  function putarStatus1Tap(siswaId) {
    const lama = draftCatatan[siswaId]?.status || "H";
    const nextIdx = (URUTAN_STATUS.indexOf(lama) + 1) % URUTAN_STATUS.length;
    ubahStatus(siswaId, URUTAN_STATUS[nextIdx]);
  }

  function ubahKeterangan(siswaId, teks) {
    setDraftCatatan((prev) => ({
      ...prev,
      [siswaId]: {
        ...prev[siswaId],
        keterangan: teks,
      },
    }));
  }

  function semuaHadir() {
    setDraftCatatan((prev) => {
      const baru = {};
      Object.entries(prev).forEach(([id, val]) => {
        baru[id] = { ...val, status: "H", keterangan: "" };
      });
      return baru;
    });
  }

  async function handleSimpanAbsensi() {
    if (!kelasAktif || Object.keys(draftCatatan).length === 0) return;
    setMenyimpan(true);
    setPesan(null);

    try {
      const catatanBersih = {};
      Object.entries(draftCatatan).forEach(([sid, val]) => {
        catatanBersih[sid] = {
          nama: val.nama || "Siswa",
          status: val.status || "H",
          keterangan: val.status === "H" ? "" : (val.keterangan || "").trim(),
        };
      });

      const hasil = await simpanPresensiHarian(user.uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        tanggal,
        catatanSiswa: catatanBersih,
      });

      setSemuaPresensi((prev) => {
        const sisa = prev.filter((d) => d.tanggal !== tanggal);
        return [hasil.payload, ...sisa].sort((a, b) =>
          a.tanggal < b.tanggal ? 1 : -1
        );
      });
      setSudahTersimpan(true);

      if (hasil.offline) {
        setPesan({
          tipe: "info",
          teks: "Tersimpan di perangkat (Offline / sinyal lemah). Data akan otomatis disinkronkan saat internet kembali.",
        });
      } else {
        setPesan({
          tipe: "sukses",
          teks: `Presensi ${kelasAktif.nama} tanggal ${formatTanggalIndonesia(
            tanggal
          )} berhasil disimpan (hemat kuota: 1 catatan).`,
        });
      }
    } catch (err) {
      setPesan({
        tipe: "error",
        teks: `Gagal menyimpan presensi: ${err.message}`,
      });
    } finally {
      setMenyimpan(false);
    }
  }

  const daftarUrutInput = useMemo(
    () =>
      Object.entries(draftCatatan)
        .map(([id, data]) => ({ id, ...data }))
        .sort((a, b) => (a.nama || "").localeCompare(b.nama || "")),
    [draftCatatan]
  );

  return (
    <main className="max-w-3xl mx-auto p-4 space-y-4 pb-20">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-sm border flex justify-between gap-2 ${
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

      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">Presensi & Kehadiran</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModalLiburBuka(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
            >
              Kalender Libur / Kegiatan ({daftarHariLibur.length})
            </button>
            {daftarTA.length > 0 && (
              <select
                value={taAktif}
                onChange={(e) => setTaAktif(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-800 bg-white"
              >
                {daftarTA.map((ta) => (
                  <option key={ta.id} value={ta.id}>
                    TA {ta.nama} {ta.diarsipkan ? "(Arsip)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {daftarKelas.length === 0 ? (
          <div className="text-sm text-slate-500 space-y-2">
            <p>Belum ada kelas di Tahun Ajaran ini.</p>
            {onBukaKelasSiswa && (
              <button
                onClick={onBukaKelasSiswa}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium"
              >
                + Buat Kelas di Tab Kelas & Siswa
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {daftarKelas.map((k) => (
              <button
                key={k.id}
                onClick={() => {
                  setKelasAktif(k);
                  setPesan(null);
                }}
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
        )}
      </section>

      {kelasAktif && (
        <div className="grid grid-cols-2 gap-2 bg-slate-200/70 p-1 rounded-xl">
          <button
            onClick={() => setSubTab("input")}
            className={`py-2 rounded-lg text-sm font-semibold transition ${
              subTab === "input"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Absensi Harian (1-Tap)
          </button>
          <button
            onClick={() => setSubTab("rekap")}
            className={`py-2 rounded-lg text-sm font-semibold transition ${
              subTab === "rekap"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Rekap & Peringatan
          </button>
        </div>
      )}

      {kelasAktif && subTab === "input" && (
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Pilih Tanggal Presensi
              </label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => {
                  const t = e.target.value;
                  if (t) {
                    setTanggal(t);
                    setBulanRekap(getBulanDariTanggal(t));
                    setSemesterRekap(getSemesterDariTanggal(t));
                    setPesan(null);
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {formatTanggalIndonesia(tanggal)} •{" "}
                {sudahTersimpan ? (
                  <span className="text-emerald-700 font-semibold">
                    Sudah tersimpan (bisa diedit)
                  </span>
                ) : (
                  <span className="text-amber-700 font-medium">
                    Belum disimpan
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setModalLiburBuka(true)}
                className="px-3 py-2 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-lg hover:bg-amber-100"
              >
                + Tandai Libur/Kegiatan
              </button>
              <button
                type="button"
                onClick={semuaHadir}
                disabled={daftarUrutInput.length === 0}
                className="px-3 py-2 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg disabled:opacity-40"
              >
                Reset Semua Hadir
              </button>
            </div>
          </div>

          {/* NOTIFIKASI OTOMATIS HARI LIBUR / KEGIATAN SEKOLAH */}
          {kegiatanTanggalDipilih.length > 0 && (
            <div className="space-y-2">
              {kegiatanTanggalDipilih.map((keg) => (
                <div
                  key={keg.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    BANNER_LIBUR_STYLE[keg.kategori] ||
                    "bg-amber-50 border-amber-200 text-amber-900"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wide text-[11px]">
                      Pemberitahuan Kalender: {keg.kategori}
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalLiburBuka(true)}
                      className="underline font-semibold text-[11px]"
                    >
                      Ubah / Kelola
                    </button>
                  </div>
                  <p className="text-sm font-bold">{keg.keterangan}</p>
                  <p className="opacity-90">
                    Tanggal <strong>{formatTanggalIndonesia(tanggal)}</strong>{" "}
                    tercatat sebagai hari libur/kegiatan sekolah. Pastikan Anda
                    tidak salah menyimpan presensi agar rekap kehadiran bulanan
                    tetap rapi.
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-emerald-50 border border-emerald-100 rounded-lg py-2">
              <div className="text-lg font-bold text-emerald-700">
                {ringkasanInput.H}
              </div>
              <div className="text-[11px] text-emerald-800">Hadir</div>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-lg py-2">
              <div className="text-lg font-bold text-blue-700">
                {ringkasanInput.S}
              </div>
              <div className="text-[11px] text-blue-800">Sakit</div>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-lg py-2">
              <div className="text-lg font-bold text-amber-700">
                {ringkasanInput.I}
              </div>
              <div className="text-[11px] text-amber-800">Izin</div>
            </div>
            <div className="bg-red-50 border border-red-100 rounded-lg py-2">
              <div className="text-lg font-bold text-red-700">
                {ringkasanInput.A}
              </div>
              <div className="text-[11px] text-red-800">Alpa</div>
            </div>
          </div>

          {memuat ? (
            <p className="py-6 text-center text-sm text-slate-400">
              Memuat daftar siswa...
            </p>
          ) : daftarUrutInput.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Belum ada siswa di kelas <strong>{kelasAktif.nama}</strong>.
              </p>
              {onBukaKelasSiswa && (
                <button
                  onClick={onBukaKelasSiswa}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium"
                >
                  + Tambah / Import Siswa Dulu
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-500">
                Status bawaan semua siswa adalah <strong>Hadir (H)</strong>.
                Ketuk tombol <strong>S / I / A</strong> (atau ketuk nama siswa)
                untuk mengubah status.
              </p>

              <ul className="divide-y divide-slate-100">
                {daftarUrutInput.map((siswa, idx) => {
                  const jmlAlpaBln = alpaBulanIni[siswa.id] || 0;
                  return (
                    <li key={siswa.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => putarStatus1Tap(siswa.id)}
                          className="flex-1 text-left"
                        >
                          <div className="text-sm font-medium text-slate-800">
                            <span className="text-slate-400 mr-2">
                              {idx + 1}.
                            </span>
                            {siswa.nama}
                            {siswa.diarsipkan && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                Diarsipkan
                              </span>
                            )}
                          </div>
                          {jmlAlpaBln > 3 && (
                            <span className="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                              ⚠ Peringatan: Alpa {jmlAlpaBln}x bulan ini
                            </span>
                          )}
                          {jmlAlpaBln >= 2 && jmlAlpaBln <= 3 && (
                            <span className="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                              Waspada: Alpa {jmlAlpaBln}x bulan ini
                            </span>
                          )}
                        </button>

                        <div className="flex gap-1 shrink-0">
                          {URUTAN_STATUS.map((st) => {
                            const aktif = siswa.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => ubahStatus(siswa.id, st)}
                                className={`w-9 h-9 rounded-lg text-xs font-bold border transition ${
                                  aktif
                                    ? STATUS_STYLE[st]
                                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {siswa.status !== "H" && (
                        <input
                          type="text"
                          placeholder={`Catatan ${
                            siswa.status === "S"
                              ? "sakit (misal: Ada surat dokter)"
                              : siswa.status === "I"
                              ? "izin (misal: Acara keluarga)"
                              : "alpa (opsional)"
                          }`}
                          value={siswa.keterangan || ""}
                          onChange={(e) =>
                            ubahKeterangan(siswa.id, e.target.value)
                          }
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      )}
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={handleSimpanAbsensi}
                disabled={menyimpan}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
              >
                {menyimpan
                  ? "Menyimpan..."
                  : sudahTersimpan
                  ? "Perbarui Absensi Tanggal Ini"
                  : "Simpan Absensi Tanggal Ini"}
              </button>
            </>
          )}

          {tanggalTersimpanBulanIni.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs font-medium text-slate-600">
                Tanggal tersimpan di {formatBulanIndonesia(bulanTanggalAktif)}:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {tanggalTersimpanBulanIni.map((tgl) => (
                  <button
                    key={tgl}
                    type="button"
                    onClick={() => setTanggal(tgl)}
                    className={`px-2.5 py-1 rounded-md text-xs border ${
                      tgl === tanggal
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {tgl.slice(8, 10)}/{tgl.slice(5, 7)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {kelasAktif && subTab === "rekap" && (
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                onClick={() => setModeRekap("bulan")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  modeRekap === "bulan"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Per Bulan
              </button>
              <button
                onClick={() => setModeRekap("semester")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  modeRekap === "semester"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Per Semester
              </button>
            </div>

            {modeRekap === "bulan" ? (
              <input
                type="month"
                value={bulanRekap}
                onChange={(e) => setBulanRekap(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
              />
            ) : (
              <select
                value={semesterRekap}
                onChange={(e) => setSemesterRekap(Number(e.target.value))}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
              >
                <option value={1}>Semester 1 (Ganjil • Jul–Des)</option>
                <option value={2}>Semester 2 (Genap • Jan–Jun)</option>
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              <div className="text-lg font-bold text-slate-800">
                {hasilRekap.jumlahHari}
              </div>
              <div className="text-[11px] text-slate-500">Hari Tercatat</div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              <div className="text-lg font-bold text-emerald-700">
                {hasilRekap.rataKehadiran}%
              </div>
              <div className="text-[11px] text-emerald-800">Kehadiran Kelas</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              <div className="text-lg font-bold text-amber-700">
                {hasilRekap.jumlahKuning}
              </div>
              <div className="text-[11px] text-amber-800">Waspada (A 2–3x)</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-lg p-2.5">
              <div className="text-lg font-bold text-red-700">
                {hasilRekap.jumlahMerah}
              </div>
              <div className="text-[11px] text-red-800">Merah (A &gt; 3x)</div>
            </div>
          </div>

          {(hasilRekap.jumlahMerah > 0 || hasilRekap.jumlahKuning > 0) && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
              <div className="font-semibold">
                Peringatan Dini (Early Warning) Terdeteksi
              </div>
              <p>
                Siswa bertanda <strong>Merah</strong> tercatat Alpa lebih dari 3
                kali dalam sebulan. Siswa bertanda <strong>Kuning</strong>{" "}
                tercatat Alpa 2–3 kali dalam sebulan.
              </p>
            </div>
          )}

          {hasilRekap.jumlahHari === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              Belum ada data presensi tercatat pada{" "}
              {modeRekap === "bulan"
                ? formatBulanIndonesia(bulanRekap)
                : `Semester ${semesterRekap}`}
              .
            </p>
          ) : (
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="text-left p-2 rounded-tl-lg">Nama Siswa</th>
                    <th className="p-2 text-center">H</th>
                    <th className="p-2 text-center">S</th>
                    <th className="p-2 text-center">I</th>
                    <th className="p-2 text-center">A</th>
                    <th className="p-2 text-center rounded-tr-lg">% Hadir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hasilRekap.baris.map((b) => {
                    const bgRow =
                      b.levelPeringatan === "merah"
                        ? "bg-red-50"
                        : b.levelPeringatan === "kuning"
                        ? "bg-amber-50"
                        : "bg-white";
                    return (
                      <tr key={b.id} className={bgRow}>
                        <td className="p-2 text-slate-800">
                          <div className="font-medium">
                            {b.nama}
                            {b.diarsipkan && (
                              <span className="ml-1 text-[10px] text-slate-400">
                                (Arsip)
                              </span>
                            )}
                          </div>
                          {b.levelPeringatan === "merah" && (
                            <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
                              Merah • Alpa {b.maxAlpaSebulan}x/bln
                            </span>
                          )}
                          {b.levelPeringatan === "kuning" && (
                            <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              Kuning • Alpa {b.maxAlpaSebulan}x/bln
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-center text-emerald-700 font-semibold">
                          {b.H}
                        </td>
                        <td className="p-2 text-center text-blue-700">{b.S}</td>
                        <td className="p-2 text-center text-amber-700">{b.I}</td>
                        <td
                          className={`p-2 text-center font-semibold ${
                            b.A > 0 ? "text-red-700" : "text-slate-400"
                          }`}
                        >
                          {b.A}
                        </td>
                        <td className="p-2 text-center font-bold text-slate-800">
                          {b.persentase}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {dokRekapTerfilter.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">
                Catatan Ketidakhadiran pada Periode Ini
              </h3>
              {(() => {
                const daftarCatatan = [];
                dokRekapTerfilter.forEach((dok) => {
                  Object.entries(dok.catatanSiswa || {}).forEach(
                    ([sid, entry]) => {
                      if (entry?.status && entry.status !== "H") {
                        daftarCatatan.push({
                          key: `${dok.tanggal}_${sid}`,
                          tanggal: dok.tanggal,
                          nama: entry.nama || "Siswa",
                          status: entry.status,
                          keterangan: entry.keterangan || "",
                        });
                      }
                    }
                  );
                });
                if (daftarCatatan.length === 0) {
                  return (
                    <p className="text-xs text-slate-400">
                      Semua siswa hadir penuh pada periode ini.
                    </p>
                  );
                }
                return (
                  <ul className="space-y-1.5 max-h-60 overflow-y-auto">
                    {daftarCatatan.map((c) => (
                      <li
                        key={c.key}
                        className="text-xs flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2"
                      >
                        <div>
                          <span className="font-medium text-slate-800">
                            {c.nama}
                          </span>{" "}
                          <span className="text-slate-500">
                            ({c.tanggal.slice(8, 10)}/{c.tanggal.slice(5, 7)})
                          </span>
                          {c.keterangan && (
                            <div className="text-slate-600 mt-0.5">
                              {c.keterangan}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                            STATUS_STYLE[c.status]
                          }`}
                        >
                          {c.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </div>
          )}
        </section>
      )}

      {modalLiburBuka && (
        <KelolaHariLiburPanel
          uid={user.uid}
          daftarKegiatan={daftarHariLibur}
          onDaftarBerubah={setDaftarHariLibur}
          tanggalDefault={tanggal}
          isModal
          onTutupModal={() => setModalLiburBuka(false)}
        />
      )}
    </main>
  );
}
