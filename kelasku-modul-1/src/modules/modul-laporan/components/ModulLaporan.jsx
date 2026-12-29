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
  KKTP_BAWAAN,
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
  const [pesan, setPesan] = useState(null);

  useEffect(() => {
    ambilTahunAjaran(user.uid)
      .then((ta) => {
        setDaftarTA(ta);
        const aktif = ta.find((t) => !t.diarsipkan) || ta[0];
        if (aktif) setTaTerpilih(aktif.id);
      })
      .finally(() => setLoading(false));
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
    if (!kelasTerpilih) return;
    Promise.all([
      ambilSemuaSiswaKelas(user.uid, kelasTerpilih),
      ambilPresensiKelas(user.uid, kelasTerpilih),
      ambilPengaturanNilaiKelas(user.uid, kelasTerpilih),
      ambilAsesmenKelas(user.uid, kelasTerpilih),
      ambilJurnalKelas(user.uid, kelasTerpilih),
      ambilAnekdotKelas(user.uid, kelasTerpilih),
      ambilKasKelas(user.uid, kelasTerpilih),
      ambilPrestasiKelas(user.uid, kelasTerpilih),
    ]).then(([s, p, pn, a, j, an, k, pr]) => {
      setSemuaSiswa(s);
      setPresensiDocs(p);
      setPengaturanNilai(pn);
      setAsesmenList(a);
      setJurnalList(j);
      setAnekdotList(an);
      setKasList(k);
      setPrestasiList(pr);
      const aktifPertama = s.find((x) => !x.diarsipkan);
      if (aktifPertama) setSiswaTerpilih(aktifPertama.id);
    });
  }, [user.uid, kelasTerpilih]);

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

  const rekapNilaiMapelAktif = useMemo(() => {
    const peng = pengaturanNilai.find((p) => p.mapel === mapel);
    const kktp = peng?.kktp || KKTP_BAWAAN;
    const hasil = hitungRekapNilaiAkhir({
      daftarSiswaSemua: semuaSiswa,
      daftarAsesmen: asesmenList.filter(
        (a) => a.mapel === mapel && Number(a.semester || 1) === Number(semester)
      ),
      bobot: peng?.bobot,
      kktp,
    });
    return { kktp, baris: hasil.baris || hasil || [] };
  }, [semuaSiswa, asesmenList, pengaturanNilai, mapel, semester]);

  async function handleKartuSiswa() {
    const siswa = semuaSiswa.find((s) => s.id === siswaTerpilih);
    if (!siswa) return;
    const presSiswa = rekapPresensi.baris.find((b) => b.id === siswa.id) || {
      H: 0,
      S: 0,
      I: 0,
      A: 0,
      persentase: 0,
    };
    const nilaiSemuaMapel = daftarMapel
      .map((mp) => {
        const peng = pengaturanNilai.find((p) => p.mapel === mp);
        const kktp = peng?.kktp || KKTP_BAWAAN;
        const asList = asesmenList.filter(
          (a) => a.mapel === mp && Number(a.semester || 1) === Number(semester)
        );
        if (asList.length === 0) return null;
        const hasil = hitungRekapNilaiAkhir({
          daftarSiswaSemua: [siswa],
          daftarAsesmen: asList,
          bobot: peng?.bobot,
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
    setPesan({ tipe: "sukses", teks: `Kartu Laporan "${siswa.nama}" berhasil diunduh.` });
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Memuat pusat laporan & cetak...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {pesan && (
        <div className="p-3 rounded-xl text-sm bg-emerald-50 text-emerald-800 border border-emerald-200 flex justify-between">
          <span>{pesan.teks}</span>
          <button onClick={() => setPesan(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              onClick={() =>
                exportPresensiPdf({
                  profil,
                  namaTA: objTA?.nama || "-",
                  namaKelas: objKelas?.nama || "Kelas",
                  periodeLabel: "Semua Tanggal",
                  rekap: rekapPresensi,
                })
              }
              className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
            >
              Export PDF
            </button>
            <button
              onClick={() =>
                exportPresensiExcel({
                  namaKelas: objKelas?.nama || "Kelas",
                  periodeLabel: "Semua",
                  rekap: rekapPresensi,
                })
              }
              className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg"
            >
              Export Excel
            </button>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            2. Leger Nilai per Mata Pelajaran
          </h3>
          <select
            value={mapel}
            onChange={(e) => setMapel(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          >
            {(daftarMapel.length > 0 ? daftarMapel : ["Matematika"]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                exportLegerNilaiPdf({
                  profil,
                  namaTA: objTA?.nama || "-",
                  namaKelas: objKelas?.nama || "Kelas",
                  mapel,
                  semester,
                  kktp: rekapNilaiMapelAktif.kktp,
                  barisNilai: rekapNilaiMapelAktif.baris,
                })
              }
              className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
            >
              Export PDF
            </button>
            <button
              onClick={() =>
                exportLegerNilaiExcel({
                  namaKelas: objKelas?.nama || "Kelas",
                  mapel,
                  semester,
                  kktp: rekapNilaiMapelAktif.kktp,
                  barisNilai: rekapNilaiMapelAktif.baris,
                })
              }
              className="px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg"
            >
              Export Excel
            </button>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            3. Jurnal Mengajar ({jurnalList.length} entri)
          </h3>
          <button
            onClick={() =>
              exportJurnalPdf({
                profil,
                namaTA: objTA?.nama || "-",
                namaKelas: objKelas?.nama || "Kelas",
                daftarJurnal: jurnalList,
              })
            }
            className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
          >
            Export PDF Jurnal
          </button>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 className="font-semibold text-slate-800 text-sm">
            4. Laporan Kas Kelas ({kasList.length} transaksi)
          </h3>
          <button
            onClick={() =>
              exportKasPdf({
                profil,
                namaTA: objTA?.nama || "-",
                namaKelas: objKelas?.nama || "Kelas",
                kasList,
              })
            }
            className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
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
            {siswaAktif.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </select>
          <button
            onClick={handleKartuSiswa}
            disabled={!siswaTerpilih}
            className="px-4 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-50"
          >
            Unduh Kartu Laporan (PDF)
          </button>
        </div>
      </section>
    </div>
  );
}
