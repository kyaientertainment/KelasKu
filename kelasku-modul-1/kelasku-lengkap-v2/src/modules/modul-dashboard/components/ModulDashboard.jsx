"use client";
import { useEffect, useMemo, useState } from "react";
import LogoSekolah from "@/components/LogoSekolah";
import KelolaHariLiburPanel from "@/components/KelolaHariLiburPanel";
import {
  muatDataDashboard,
  cariJurnalTerakhir,
  cariTugasAktif,
} from "../services/dashboardService";
import {
  DAFTAR_HARI_MENGAJAR,
  getNamaHariDariTanggal,
} from "@/lib/jadwalGuruService";
import { cariKegiatanTanggal } from "@/lib/hariLiburService";
import {
  getTanggalHariIni,
  formatTanggalIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

const STYLE_BANNER_KATEGORI = {
  "Libur Nasional/Sekolah":
    "bg-red-50 border-red-200 text-red-900",
  "Rapat Guru":
    "bg-amber-50 border-amber-200 text-amber-900",
  "Kegiatan Sekolah/Lomba":
    "bg-blue-50 border-blue-200 text-blue-900",
};

const BADGE_KATEGORI = {
  "Libur Nasional/Sekolah": "bg-red-600 text-white",
  "Rapat Guru": "bg-amber-600 text-white",
  "Kegiatan Sekolah/Lomba": "bg-blue-600 text-white",
};

// Hitung tanggal (YYYY-MM-DD) untuk nama hari tertentu di minggu yang sama dengan tanggal acuan
function hitungTanggalHariDalamMinggu(tanggalAcuan, namaHariTarget) {
  const indexTarget = {
    Minggu: 0,
    Senin: 1,
    Selasa: 2,
    Rabu: 3,
    Kamis: 4,
    Jumat: 5,
    Sabtu: 6,
  }[namaHariTarget];
  if (indexTarget === undefined) return tanggalAcuan;

  const [y, m, d] = (tanggalAcuan || getTanggalHariIni()).split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const hariSekarang = dt.getDay(); // 0=Min .. 6=Sab
  // Awal minggu Senin
  const selisihKeSenin = hariSekarang === 0 ? -6 : 1 - hariSekarang;
  const senin = new Date(y, m - 1, d + selisihKeSenin);
  const offsetTarget = indexTarget === 0 ? 6 : indexTarget - 1;
  const hasil = new Date(
    senin.getFullYear(),
    senin.getMonth(),
    senin.getDate() + offsetTarget
  );
  const ty = hasil.getFullYear();
  const tm = String(hasil.getMonth() + 1).padStart(2, "0");
  const td = String(hasil.getDate()).padStart(2, "0");
  return `${ty}-${tm}-${td}`;
}

export default function ModulDashboard({ user, profil, onNavigasi }) {
  const tanggalHariIni = getTanggalHariIni();
  const [tanggalTerpilih, setTanggalTerpilih] = useState(tanggalHariIni);
  const [hariTerpilih, setHariTerpilih] = useState(
    getNamaHariDariTanggal(tanggalHariIni)
  );

  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    daftarTA: [],
    semuaKelas: [],
    jadwalGuru: [],
    jadwalFallback: [],
    hariLibur: [],
    semuaJurnal: [],
    semuaTugas: [],
  });
  const [modalLiburBuka, setModalLiburBuka] = useState(false);

  async function muatUlang() {
    setMemuat(true);
    setError("");
    try {
      const hasil = await muatDataDashboard(user.uid);
      setData(hasil);
    } catch (err) {
      setError(`Gagal memuat data dashboard: ${err.message}`);
    } finally {
      setMemuat(false);
    }
  }

  useEffect(() => {
    muatUlang();
  }, [user.uid]);

  const sumberJadwal =
    data.jadwalGuru.length > 0 ? data.jadwalGuru : data.jadwalFallback;
  const memakaiFallback =
    data.jadwalGuru.length === 0 && data.jadwalFallback.length > 0;

  const petaNamaKelas = useMemo(() => {
    const map = {};
    data.semuaKelas.forEach((k) => {
      map[k.id] = k.nama;
    });
    return map;
  }, [data.semuaKelas]);

  const kegiatanTanggalIni = useMemo(
    () => cariKegiatanTanggal(data.hariLibur, tanggalTerpilih),
    [data.hariLibur, tanggalTerpilih]
  );

  const kegiatanMendatang = useMemo(() => {
    return data.hariLibur
      .filter((k) => k.tanggal && k.tanggal > tanggalHariIni)
      .sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1))
      .slice(0, 3);
  }, [data.hariLibur, tanggalHariIni]);

  // Gabungkan jadwal hari terpilih dengan sinkronisasi jurnal terakhir & tugas aktif
  const jadwalHariIniLengkap = useMemo(() => {
    return sumberJadwal
      .filter(
        (j) =>
          String(j.hari || "").toLowerCase() ===
          String(hariTerpilih || "").toLowerCase()
      )
      .map((item) => {
        const namaKelas =
          petaNamaKelas[item.kelasId] || item.namaKelas || "Kelas";
        const jurnalTerakhir = cariJurnalTerakhir(
          data.semuaJurnal,
          item.kelasId,
          item.mapel
        );
        const tugasAktif = cariTugasAktif(
          data.semuaTugas,
          item.kelasId,
          item.mapel,
          tanggalTerpilih
        );
        return {
          ...item,
          namaKelas,
          jurnalTerakhir,
          tugasAktif,
        };
      });
  }, [
    sumberJadwal,
    hariTerpilih,
    petaNamaKelas,
    data.semuaJurnal,
    data.semuaTugas,
    tanggalTerpilih,
  ]);

  const totalPrAktifHariIni = useMemo(
    () =>
      jadwalHariIniLengkap.reduce(
        (sum, j) => sum + (j.tugasAktif?.length || 0),
        0
      ),
    [jadwalHariIniLengkap]
  );

  const taAktifNama = useMemo(() => {
    const aktif =
      data.daftarTA.find((t) => !t.diarsipkan) || data.daftarTA[0];
    return aktif ? aktif.nama : "Belum diatur";
  }, [data.daftarTA]);

  function pilihTanggal(tglBaru) {
    if (!tglBaru) return;
    setTanggalTerpilih(tglBaru);
    setHariTerpilih(getNamaHariDariTanggal(tglBaru));
  }

  function pilihHari(namaHari) {
    setHariTerpilih(namaHari);
    setTanggalTerpilih(hitungTanggalHariDalamMinggu(tanggalTerpilih, namaHari));
  }

  function kembaliKeHariIni() {
    const t = getTanggalHariIni();
    setTanggalTerpilih(t);
    setHariTerpilih(getNamaHariDariTanggal(t));
  }

  const adalahHariIni = tanggalTerpilih === tanggalHariIni;

  return (
    <div className="space-y-4 pb-16">
      {/* KARTU SAMBUTAN & TANGGAL */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LogoSekolah
              logoUrl={profil?.logoUrl}
              namaSekolah={profil?.namaSekolah}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-700">
                {profil?.namaSekolah || "MI Salafiyah Wareng"} • TA {taAktifNama}
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 truncate">
                Halo, {profil?.namaGuru || "Bapak/Ibu Guru"}
              </h2>
              <p className="text-xs text-slate-500">
                {formatTanggalIndonesia(tanggalTerpilih)}
                {adalahHariIni ? " (Hari Ini)" : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={tanggalTerpilih}
              onChange={(e) => pilihTanggal(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
              aria-label="Pilih tanggal dashboard"
            />
            {!adalahHariIni && (
              <button
                type="button"
                onClick={kembaliKeHariIni}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold hover:bg-emerald-100"
              >
                Hari Ini
              </button>
            )}
            <button
              type="button"
              onClick={muatUlang}
              disabled={memuat}
              className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-200 disabled:opacity-50"
            >
              {memuat ? "Memuat..." : "Segarkan"}
            </button>
          </div>
        </div>

        {/* PEMILIH HARI CEPAT (SENIN - SABTU) */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
          {DAFTAR_HARI_MENGAJAR.map((h) => {
            const aktif = hariTerpilih === h;
            const jumlahJadwalHari = sumberJadwal.filter(
              (j) => String(j.hari || "").toLowerCase() === h.toLowerCase()
            ).length;
            return (
              <button
                key={h}
                type="button"
                onClick={() => pilihHari(h)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
                  aktif
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span>{h}</span>
                {jumlahJadwalHari > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      aktif
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {jumlahJadwalHari}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex justify-between">
          <span>{error}</span>
          <button onClick={() => setError("")} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* BANNER HARI LIBUR / KEGIATAN SEKOLAH */}
      {kegiatanTanggalIni.length > 0 && (
        <section className="space-y-2">
          {kegiatanTanggalIni.map((keg) => (
            <div
              key={keg.id}
              className={`p-4 rounded-xl border shadow-sm flex flex-wrap items-start justify-between gap-3 ${
                STYLE_BANNER_KATEGORI[keg.kategori] ||
                "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      BADGE_KATEGORI[keg.kategori] || "bg-amber-600 text-white"
                    }`}
                  >
                    {keg.kategori}
                  </span>
                  <span className="text-xs font-semibold">
                    {formatTanggalIndonesia(keg.tanggal)}
                  </span>
                </div>
                <p className="text-sm font-bold">{keg.keterangan}</p>
                <p className="text-[11px] opacity-85">
                  Perhatikan jadwal mengajar dan pencatatan presensi pada tanggal ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalLiburBuka(true)}
                className="px-3 py-1.5 bg-white/80 hover:bg-white border border-current/20 rounded-lg text-xs font-semibold shrink-0"
              >
                Kelola Kalender
              </button>
            </div>
          ))}
        </section>
      )}

      {/* STATISTIK RINGKAS HARI TERPILIH */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm text-center">
          <div className="text-xl font-extrabold text-emerald-700">
            {jadwalHariIniLengkap.length}
          </div>
          <div className="text-[11px] text-slate-500">
            Jadwal {hariTerpilih}
          </div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm text-center">
          <div className="text-xl font-extrabold text-amber-600">
            {totalPrAktifHariIni}
          </div>
          <div className="text-[11px] text-slate-500">PR / Tugas Aktif</div>
        </div>
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm text-center">
          <div
            className={`text-sm sm:text-base font-extrabold pt-0.5 ${
              kegiatanTanggalIni.length > 0
                ? "text-red-600"
                : hariTerpilih === "Minggu"
                ? "text-slate-500"
                : "text-emerald-700"
            }`}
          >
            {kegiatanTanggalIni.length > 0
              ? "Ada Kegiatan"
              : hariTerpilih === "Minggu"
              ? "Hari Libur"
              : "Hari Efektif"}
          </div>
          <div className="text-[11px] text-slate-500">Status Tanggal</div>
        </div>
      </section>

      {/* DAFTAR JADWAL MENGAJAR HARI INI */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-800 text-sm sm:text-base">
              Jadwal Mengajar — {hariTerpilih}
            </h3>
            <p className="text-[11px] text-slate-500">
              Tersinkronisasi otomatis dengan Jurnal Mengajar & Pelacak Tugas.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setModalLiburBuka(true)}
              className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
            >
              + Libur / Kegiatan
            </button>
            <button
              type="button"
              onClick={() =>
                onNavigasi && onNavigasi("pengaturan", { subTab: "jadwal" })
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
            >
              Atur Jadwal
            </button>
          </div>
        </div>

        {memakaiFallback && (
          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex flex-wrap items-center justify-between gap-2">
            <span>
              Menampilkan jadwal dari Modul Wali Kelas. Anda juga dapat mengatur
              Jadwal Mengajar Guru khusus di menu Pengaturan.
            </span>
            <button
              type="button"
              onClick={() =>
                onNavigasi && onNavigasi("pengaturan", { subTab: "jadwal" })
              }
              className="px-2.5 py-1 bg-white border border-blue-300 text-blue-700 rounded-lg font-semibold"
            >
              Buka Pengaturan Jadwal
            </button>
          </div>
        )}

        {memuat ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-400">
            Memuat jadwal mengajar, jurnal terakhir, dan tugas aktif...
          </div>
        ) : jadwalHariIniLengkap.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700">
              {hariTerpilih === "Minggu"
                ? "Hari Minggu — Tidak ada jadwal mengajar."
                : `Belum ada jadwal mengajar tercatat untuk hari ${hariTerpilih}.`}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tambahkan jadwal mengajar Anda di menu Pengaturan agar Dashboard
              otomatis menampilkan kelas, mapel, materi terakhir, serta status PR
              setiap hari.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onNavigasi && onNavigasi("pengaturan", { subTab: "jadwal" })
                }
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
              >
                + Tambah Jadwal Mengajar
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigasi &&
                  onNavigasi("presensi", { tanggal: tanggalTerpilih })
                }
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
              >
                Buka Presensi
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {jadwalHariIniLengkap.map((item) => (
              <article
                key={item.id}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
              >
                {/* HEADER KARTU JADWAL */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(item.jamKe || item.waktu) && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          {[item.jamKe, item.waktu].filter(Boolean).join(" • ")}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold">
                        {item.namaKelas}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-800">
                      {item.mapel}
                    </h4>
                    {item.catatan && (
                      <p className="text-xs text-slate-500">{item.catatan}</p>
                    )}
                  </div>

                  {/* BADGE STATUS PR */}
                  <div className="shrink-0">
                    {item.tugasAktif.length > 0 ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        Ada {item.tugasAktif.length} PR Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Tidak ada PR aktif
                      </span>
                    )}
                  </div>
                </div>

                {/* SINKRONISASI JURNAL & TUGAS */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {/* MATERI TERAKHIR DARI JURNAL MENGAJAR */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Materi Terakhir (Jurnal Mengajar)
                    </div>
                    {item.jurnalTerakhir ? (
                      <>
                        <p className="text-xs font-semibold text-slate-800">
                          {item.jurnalTerakhir.materi}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatTanggalIndonesia(item.jurnalTerakhir.tanggal)}
                          {item.jurnalTerakhir.metode
                            ? ` • Metode: ${item.jurnalTerakhir.metode}`
                            : ""}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400 italic">
                        Belum ada catatan jurnal untuk kelas & mapel ini.
                      </p>
                    )}
                  </div>

                  {/* STATUS PR / TUGAS AKTIF */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Status Tugas Rumah / PR
                    </div>
                    {item.tugasAktif.length > 0 ? (
                      <ul className="space-y-1.5">
                        {item.tugasAktif.slice(0, 2).map((tg) => (
                          <li key={tg.id} className="text-xs">
                            <div className="font-semibold text-slate-800">
                              {tg.judul}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
                              {tg.tenggat ? (
                                <span
                                  className={
                                    tg.lewatTenggat
                                      ? "text-red-600 font-semibold"
                                      : "text-amber-700 font-medium"
                                  }
                                >
                                  Tenggat: {formatTanggalIndonesia(tg.tenggat)}
                                  {tg.lewatTenggat ? " (Lewat)" : ""}
                                </span>
                              ) : (
                                <span>Tanpa tenggat</span>
                              )}
                              {tg.total > 0 && (
                                <span>
                                  • Selesai {tg.selesai}/{tg.total} siswa
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                        {item.tugasAktif.length > 2 && (
                          <li className="text-[11px] text-slate-500">
                            +{item.tugasAktif.length - 2} tugas aktif lainnya
                          </li>
                        )}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Tidak ada PR aktif untuk {item.mapel} di{" "}
                        {item.namaKelas}.
                      </p>
                    )}
                  </div>
                </div>

                {/* TOMBOL PINTAS LANGSUNG */}
                <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigasi &&
                      onNavigasi("presensi", {
                        kelasId: item.kelasId,
                        tanggal: tanggalTerpilih,
                      })
                    }
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                  >
                    Presensi Kelas
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigasi &&
                      onNavigasi("akademik", {
                        kelasId: item.kelasId,
                        mapel: item.mapel,
                        subTab: "jurnal",
                      })
                    }
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg"
                  >
                    Jurnal Mengajar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigasi &&
                      onNavigasi("akademik", {
                        kelasId: item.kelasId,
                        mapel: item.mapel,
                        subTab: "tugas",
                      })
                    }
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold rounded-lg"
                  >
                    Pelacak Tugas
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* AGENDA MENDATANG (JIKA ADA) */}
      {kegiatanMendatang.length > 0 && (
        <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-800 text-xs sm:text-sm">
              Agenda Hari Libur & Kegiatan Mendatang
            </h3>
            <button
              type="button"
              onClick={() => setModalLiburBuka(true)}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Kelola Semua
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {kegiatanMendatang.map((k) => (
              <li
                key={k.id}
                className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-800">
                    {k.keterangan}
                  </span>
                  <span className="text-slate-500 ml-2">
                    ({k.kategori})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => pilihTanggal(k.tanggal)}
                  className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200"
                >
                  {formatTanggalIndonesia(k.tanggal)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {modalLiburBuka && (
        <KelolaHariLiburPanel
          uid={user.uid}
          daftarKegiatan={data.hariLibur}
          onDaftarBerubah={(baru) =>
            setData((prev) => ({ ...prev, hariLibur: baru }))
          }
          tanggalDefault={tanggalTerpilih}
          isModal
          onTutupModal={() => setModalLiburBuka(false)}
        />
      )}
    </div>
  );
}
