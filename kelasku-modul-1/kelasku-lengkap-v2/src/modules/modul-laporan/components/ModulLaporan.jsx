"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import {
  ambilPresensiKelas,
  hitungRekapPresensi,
} from "@/modules/modul-presensi/services/presensiService";
import {
  ambilPengaturanNilaiKelas,
  ambilAsesmenKelas,
  ambilJurnalKelas,
  hitungRekapNilaiAkhir,
  BOBOT_BAWAAN,
  KKTP_BAWAAN,
  slugMapel,
} from "@/modules/modul-akademik/services/akademikService";
import {
  ambilAnekdotKelas,
  ambilKasKelas,
  ambilPrestasiKelas,
} from "@/modules/modul-walikelas/services/walikelasService";
import {
  exportPresensiPdf,
  exportPresensiExcel,
  exportLegerNilaiPdf,
  exportLegerNilaiExcel,
  exportDetailNilaiTpPdf,
  exportDetailNilaiTpExcel,
  exportJurnalPdf,
  exportKasPdf,
  exportKartuSiswaPdf,
} from "../services/laporanService";

export default function ModulLaporan({ user, profil, daftarMapel = [] }) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taTerpilih, setTaTerpilih] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasTerpilih, setKelasTerpilih] = useState("");
  const [semester, setSemester] = useState(1);
  const [mapel, setMapel] = useState(daftarMapel[0] || "Matematika");
  const [siswaTerpilih, setSiswaTerpilih] = useState("");

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [presensiDocs, setPresensiDocs] = useState([]);
  const [pengaturanNilai, setPengaturanNilai] = useState([]);
  const [asesmenList, setAsesmenList] = useState([]);
  const [jurnalList, setJurnalList] = useState([]);
  const [anekdotList, setAnekdotList] = useState([]);
  const [kasList, setKasList] = useState([]);
  const [prestasiList, setPrestasiList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [memuatDataKelas, setMemuatDataKelas] = useState(false);
  const [sedangExport, setSedangExport] = useState(false);
  const [pesan, setPesan] = useState(null);

  useEffect(() => {
    ambilTahunAjaran(user.uid)
      .then((ta) => {
        setDaftarTA(ta);
        const aktif = ta.find((t) => !t.diarsipkan) || ta[0];
        if (aktif) setTaTerpilih(aktif.id);
      })
      .catch((err) => {
        setPesan({ tipe: "error", teks: `Gagal memuat tahun ajaran: ${err.message}` });
      })
      .finally(() => setLoading(false));
  }, [user.uid]);

  useEffect(() => {
    if (!taTerpilih) {
      setDaftarKelas([]);
      setKelasTerpilih("");
      return;
    }
    ambilKelas(user.uid, taTerpilih)
      .then((k) => {
        setDaftarKelas(k);
        setKelasTerpilih((prev) =>
          k.some((i) => i.id === prev) ? prev : k[0]?.id || ""
        );
      })
      .catch((err) => {
        setPesan({ tipe: "error", teks: `Gagal memuat daftar kelas: ${err.message}` });
      });
  }, [user.uid, taTerpilih]);

  useEffect(() => {
    if (!kelasTerpilih) {
      setSemuaSiswa([]);
      setPresensiDocs([]);
      setPengaturanNilai([]);
      setAsesmenList([]);
      setJurnalList([]);
      setAnekdotList([]);
      setKasList([]);
      setPrestasiList([]);
      setSiswaTerpilih("");
      return;
    }

    let batal = false;
    setMemuatDataKelas(true);
    Promise.all([
      ambilSemuaSiswaKelas(user.uid, kelasTerpilih),
      ambilPresensiKelas(user.uid, kelasTerpilih),
      ambilPengaturanNilaiKelas(user.uid, kelasTerpilih),
      ambilAsesmenKelas(user.uid, kelasTerpilih),
      ambilJurnalKelas(user.uid, kelasTerpilih),
      ambilAnekdotKelas(user.uid, kelasTerpilih),
      ambilKasKelas(user.uid, kelasTerpilih),
      ambilPrestasiKelas(user.uid, kelasTerpilih),
    ])
      .then(([s, p, pn, a, j, an, k, pr]) => {
        if (batal) return;
        setSemuaSiswa(s);
        setPresensiDocs(p);
        setPengaturanNilai(pn);
        setAsesmenList(a);
        setJurnalList(j);
        setAnekdotList(an);
        setKasList(k);
        setPrestasiList(pr);
        const aktifPertama = s.find((x) => !x.diarsipkan);
        setSiswaTerpilih(aktifPertama ? aktifPertama.id : "");
      })
      .catch((err) => {
        if (batal) return;
        setPesan({ tipe: "error", teks: `Gagal memuat data kelas: ${err.message}` });
      })
      .finally(() => {
        if (!batal) setMemuatDataKelas(false);
      });

    return () => {
      batal = true;
    };
  }, [user.uid, kelasTerpilih]);

  const opsiMapel = useMemo(
    () => (daftarMapel.length > 0 ? daftarMapel : ["Matematika"]),
    [daftarMapel]
  );

  useEffect(() => {
    if (!opsiMapel.includes(mapel)) {
      setMapel(opsiMapel[0]);
    }
  }, [opsiMapel, mapel]);

  const objTA = daftarTA.find((t) => t.id === taTerpilih);
  const objKelas = daftarKelas.find((k) => k.id === kelasTerpilih);
  const siswaAktif = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );

  const rekapPresensi = useMemo(
    () =>
      hitungRekapPresensi({
        daftarDokumen: presensiDocs,
        daftarSiswaSemua: semuaSiswa,
      }),
    [presensiDocs, semuaSiswa]
  );

  const asesmenMapelAktif = useMemo(
    () =>
      asesmenList.filter(
        (a) =>
          (a.mapel || "").toLowerCase() === String(mapel || "").toLowerCase() &&
          Number(a.semester || 1) === Number(semester)
      ),
    [asesmenList, mapel, semester]
  );

  const pengaturanMapelAktif = useMemo(() => {
    const idTarget = `${kelasTerpilih}_${slugMapel(mapel)}`;
    return (
      pengaturanNilai.find((p) => p.id === idTarget) ||
      pengaturanNilai.find(
        (p) => (p.mapel || "").toLowerCase() === String(mapel || "").toLowerCase()
      ) ||
      null
    );
  }, [pengaturanNilai, kelasTerpilih, mapel]);

  const rekapNilaiMapelAktif = useMemo(() => {
    const kktp = pengaturanMapelAktif?.kktp ?? KKTP_BAWAAN;
    const bobot = { ...BOBOT_BAWAAN, ...(pengaturanMapelAktif?.bobot || {}) };
    const hasil = hitungRekapNilaiAkhir({
      daftarSiswaSemua: semuaSiswa,
      daftarAsesmen: asesmenMapelAktif,
      bobot,
      kktp,
    });
    return {
      kktp,
      bobot,
      baris: hasil.baris || hasil || [],
    };
  }, [semuaSiswa, asesmenMapelAktif, pengaturanMapelAktif]);

  async function jalankanExport(aksi, pesanSukses) {
    setSedangExport(true);
    setPesan(null);
    try {
      await aksi();
      if (pesanSukses) setPesan({ tipe: "sukses", teks: pesanSukses });
    } catch (err) {
      setPesan({
        tipe: "error",
        teks: `Gagal membuat file laporan: ${err.message}`,
      });
    } finally {
      setSedangExport(false);
    }
  }

  async function handleKartuSiswa() {
    const siswa = semuaSiswa.find((s) => s.id === siswaTerpilih);
    if (!siswa) return;
    await jalankanExport(async () => {
      const presSiswa = rekapPresensi.baris.find((b) => b.id === siswa.id) || {
        H: 0,
        S: 0,
        I: 0,
        A: 0,
        persentase: 0,
      };
      const nilaiSemuaMapel = opsiMapel
        .map((mp) => {
          const idTarget = `${kelasTerpilih}_${slugMapel(mp)}`;
          const peng =
            pengaturanNilai.find((p) => p.id === idTarget) ||
            pengaturanNilai.find(
              (p) => (p.mapel || "").toLowerCase() === String(mp || "").toLowerCase()
            );
          const kktp = peng?.kktp ?? KKTP_BAWAAN;
          const bobot = { ...BOBOT_BAWAAN, ...(peng?.bobot || {}) };
          const asList = asesmenList.filter(
            (a) =>
              (a.mapel || "").toLowerCase() === String(mp || "").toLowerCase() &&
              Number(a.semester || 1) === Number(semester)
          );
          if (asList.length === 0) return null;
          const hasil = hitungRekapNilaiAkhir({
            daftarSiswaSemua: [siswa],
            daftarAsesmen: asList,
            bobot,
            kktp,
          });
          const baris = (hasil.baris || hasil || [])[0];
          return {
            mapel: mp,
            nilaiAkhir: baris?.nilaiAkhir ?? null,
            kktp,
          };
        })
        .filter(Boolean);

      await exportKartuSiswaPdf({
        profil,
        namaTA: objTA?.nama || "-",
        namaKelas: objKelas?.nama || "Kelas",
        namaSiswa: siswa.nama,
        presensiSiswa: presSiswa,
        daftarNilaiMapel: nilaiSemuaMapel,
        anekdotPositif: anekdotList.filter((a) => a.siswaId === siswa.id),
        prestasiSiswa: prestasiList.filter((p) => p.siswaId === siswa.id),
      });
    }, `Kartu Laporan "${siswa.nama}" berhasil diunduh.`);
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Memuat pusat laporan & cetak...
      </div>
    );
  }

  const tombolNonaktif = memuatDataKelas || sedangExport || !kelasTerpilih;
  const bisaExportDetailTp = !tombolNonaktif && asesmenMapelAktif.length > 0;

  return (
    <div className="space-y-4">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-sm border flex justify-between gap-2 ${
            pesan.tipe === "error"
              ? "bg-red-50 text-red-800 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          <span>{pesan.teks}</span>
          <button
            type="button"
            onClick={() => setPesan(null)}
            className="font-bold shrink-0"
          >
            ×
          </button>
        </div>
      )}

      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          <div>
            <label className="block text-xs text-slate-500 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
            >
              <option value={1}>Semester 1 (Ganjil)</option>
              <option value={2}>Semester 2 (Genap)</option>
            </select>
          </div>
        </div>
        {memuatDataKelas && (
          <p className="text-xs text-slate-500">Memuat data kelas terbaru...</p>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            1. Rekapitulasi Presensi ({rekapPresensi.jumlahHari} hari)
          </h3>
          <p className="text-xs text-slate-500">
            Cetak tabel kehadiran seluruh siswa lengkap dengan kop logo & nama {profil.namaSekolah}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={tombolNonaktif}
              onClick={() =>
                jalankanExport(
                  () =>
                    exportPresensiPdf({
                      profil,
                      namaTA: objTA?.nama || "-",
                      namaKelas: objKelas?.nama || "Kelas",
                      periodeLabel: "Semua Tanggal",
                      rekap: rekapPresensi,
                    }),
                  "Rekapitulasi Presensi (PDF) berhasil diunduh."
                )
              }
              className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
            >
              Export PDF
            </button>
            <button
              type="button"
              disabled={tombolNonaktif}
              onClick={() =>
                jalankanExport(
                  () =>
                    exportPresensiExcel({
                      namaKelas: objKelas?.nama || "Kelas",
                      periodeLabel: "Semua",
                      rekap: rekapPresensi,
                    }),
                  "Rekapitulasi Presensi (Excel) berhasil diunduh."
                )
              }
              className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg disabled:opacity-50"
            >
              Export Excel
            </button>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="space-y-1">
            <h3 className="font-semibold text-slate-800 text-sm">
              2. Leger & Detail Nilai per Mata Pelajaran
            </h3>
            <p className="text-[11px] text-slate-500">
              {asesmenMapelAktif.length} penilaian • KKTP {rekapNilaiMapelAktif.kktp} • Bobot{" "}
              {rekapNilaiMapelAktif.bobot.Formatif}% / {rekapNilaiMapelAktif.bobot.Sumatif}% /{" "}
              {rekapNilaiMapelAktif.bobot.STS}% / {rekapNilaiMapelAktif.bobot.SAS}%
            </p>
          </div>

          <select
            value={mapel}
            onChange={(e) => setMapel(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          >
            {opsiMapel.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-slate-600">
              Leger Ringkas (Rata-rata per Kategori & Nilai Akhir)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={tombolNonaktif}
                onClick={() =>
                  jalankanExport(
                    () =>
                      exportLegerNilaiPdf({
                        profil,
                        namaTA: objTA?.nama || "-",
                        namaKelas: objKelas?.nama || "Kelas",
                        mapel,
                        semester,
                        kktp: rekapNilaiMapelAktif.kktp,
                        bobot: rekapNilaiMapelAktif.bobot,
                        barisNilai: rekapNilaiMapelAktif.baris,
                      }),
                    `Leger Nilai Ringkas "${mapel}" (PDF) berhasil diunduh.`
                  )
                }
                className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                Export PDF
              </button>
              <button
                type="button"
                disabled={tombolNonaktif}
                onClick={() =>
                  jalankanExport(
                    () =>
                      exportLegerNilaiExcel({
                        namaKelas: objKelas?.nama || "Kelas",
                        mapel,
                        semester,
                        kktp: rekapNilaiMapelAktif.kktp,
                        barisNilai: rekapNilaiMapelAktif.baris,
                      }),
                    `Leger Nilai Ringkas "${mapel}" (Excel) berhasil diunduh.`
                  )
                }
                className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                Export Excel
              </button>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-2">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-emerald-800">
                Detail Nilai per Penilaian + TP (TP digabung di kolom nilai)
              </p>
              <p className="text-[11px] text-slate-600">
                Menampilkan setiap penilaian beserta tanggal dan TP langsung di header kolom nilai, rata-rata kelas, tertinggi/terendah, nilai akhir berbobot, dan status ketuntasan.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!bisaExportDetailTp}
                onClick={() =>
                  jalankanExport(
                    () =>
                      exportDetailNilaiTpPdf({
                        profil,
                        namaTA: objTA?.nama || "-",
                        namaKelas: objKelas?.nama || "Kelas",
                        mapel,
                        semester,
                        kktp: rekapNilaiMapelAktif.kktp,
                        bobot: rekapNilaiMapelAktif.bobot,
                        daftarAsesmen: asesmenMapelAktif,
                        barisNilai: rekapNilaiMapelAktif.baris,
                      }),
                    `Detail Nilai & TP "${mapel}" (PDF Landscape) berhasil diunduh.`
                  )
                }
                className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                PDF Detail + TP
              </button>
              <button
                type="button"
                disabled={!bisaExportDetailTp}
                onClick={() =>
                  jalankanExport(
                    () =>
                      exportDetailNilaiTpExcel({
                        profil,
                        namaTA: objTA?.nama || "-",
                        namaKelas: objKelas?.nama || "Kelas",
                        mapel,
                        semester,
                        kktp: rekapNilaiMapelAktif.kktp,
                        bobot: rekapNilaiMapelAktif.bobot,
                        daftarAsesmen: asesmenMapelAktif,
                        barisNilai: rekapNilaiMapelAktif.baris,
                      }),
                    `Detail Nilai & TP "${mapel}" (Excel) berhasil diunduh.`
                  )
                }
                className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                Excel Detail + TP
              </button>
            </div>
            {asesmenMapelAktif.length === 0 && !memuatDataKelas && (
              <p className="text-[11px] text-amber-800">
                Belum ada penilaian pada mapel dan semester ini. Tambahkan dulu di modul Akademik → Buku Nilai.
              </p>
            )}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            3. Jurnal Mengajar ({jurnalList.length} entri)
          </h3>
          <button
            type="button"
            disabled={tombolNonaktif}
            onClick={() =>
              jalankanExport(
                () =>
                  exportJurnalPdf({
                    profil,
                    namaTA: objTA?.nama || "-",
                    namaKelas: objKelas?.nama || "Kelas",
                    daftarJurnal: jurnalList,
                  }),
                "Jurnal Mengajar (PDF) berhasil diunduh."
              )
            }
            className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Export PDF Jurnal
          </button>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            4. Laporan Kas Kelas ({kasList.length} transaksi)
          </h3>
          <button
            type="button"
            disabled={tombolNonaktif}
            onClick={() =>
              jalankanExport(
                () =>
                  exportKasPdf({
                    profil,
                    namaTA: objTA?.nama || "-",
                    namaKelas: objKelas?.nama || "Kelas",
                    kasList,
                  }),
                "Laporan Kas Kelas (PDF) berhasil diunduh."
              )
            }
            className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Export PDF Kas Kelas
          </button>
        </div>
      </div>

      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          5. Kartu Laporan Siswa (Siap Kirim ke Orang Tua)
        </h3>
        <p className="text-xs text-slate-500">
          Berisi ringkasan kehadiran, nilai akhir per mapel, prestasi & catatan positif — <b>tanpa</b> menyertakan catatan konseling rahasia ber-PIN.
        </p>
        <div className="flex flex-wrap gap-2">
          <select
            value={siswaTerpilih}
            onChange={(e) => setSiswaTerpilih(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          >
            {siswaAktif.length === 0 && (
              <option value="">Belum ada siswa aktif</option>
            )}
            {siswaAktif.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleKartuSiswa}
            disabled={tombolNonaktif || !siswaTerpilih}
            className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            Unduh Kartu Laporan (PDF)
          </button>
        </div>
      </section>
    </div>
  );
}
