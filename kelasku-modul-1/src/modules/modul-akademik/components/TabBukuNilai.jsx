"use client";
import { useEffect, useMemo, useState } from "react";
import {
  KATEGORI_NILAI,
  BOBOT_BAWAAN,
  KKTP_BAWAAN,
  slugMapel,
  getTanggalHariIni,
  simpanPengaturanNilai,
  simpanAsesmen,
  hapusAsesmen,
  hitungRekapNilaiAkhir,
} from "../services/akademikService";
import {
  exportNilaiLengkapPdf,
  exportNilaiLengkapExcel,
} from "../services/eksporNilaiService";

const BADGE_KATEGORI = {
  Formatif: "bg-sky-100 text-sky-800 border-sky-200",
  Sumatif: "bg-indigo-100 text-indigo-800 border-indigo-200",
  STS: "bg-amber-100 text-amber-800 border-amber-200",
  SAS: "bg-purple-100 text-purple-800 border-purple-200",
};

export default function TabBukuNilai({
  uid,
  profil,
  kelasAktif,
  taAktif,
  namaTA = "-",
  semester,
  mapelAktif,
  semuaSiswa,
  siswaAktif,
  semuaAsesmen,
  setSemuaAsesmen,
  pengaturanList,
  setPengaturanList,
  daftarTp = [],
  onBukaKurikulum,
  onPesan,
  onBukaKelasSiswa,
}) {
  const [mode, setMode] = useState("input"); // "input" | "rekap"
  const [mengekspor, setMengekspor] = useState(""); // "" | "pdf" | "excel"

  // Pengaturan bobot & KKTP untuk kelas + mapel aktif
  const pengaturanAktif = useMemo(() => {
    const idTarget = `${kelasAktif.id}_${slugMapel(mapelAktif)}`;
    return (
      pengaturanList.find((p) => p.id === idTarget) || {
        kktp: KKTP_BAWAAN,
        bobot: { ...BOBOT_BAWAAN },
      }
    );
  }, [pengaturanList, kelasAktif.id, mapelAktif]);

  const [bobotDraft, setBobotDraft] = useState({ ...BOBOT_BAWAAN });
  const [kktpDraft, setKktpDraft] = useState(KKTP_BAWAAN);
  const [menyimpanBobot, setMenyimpanBobot] = useState(false);

  useEffect(() => {
    setBobotDraft({ ...BOBOT_BAWAAN, ...(pengaturanAktif.bobot || {}) });
    setKktpDraft(pengaturanAktif.kktp ?? KKTP_BAWAAN);
  }, [pengaturanAktif]);

  // Daftar asesmen terfilter untuk Mapel & Semester aktif
  const asesmenTerfilter = useMemo(
    () =>
      semuaAsesmen.filter(
        (a) =>
          (a.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(a.semester) === Number(semester)
      ),
    [semuaAsesmen, mapelAktif, semester]
  );

  // State form buat asesmen baru / pilih asesmen
  const [tampilFormBaru, setTampilFormBaru] = useState(false);
  const [kategoriBaru, setKategoriBaru] = useState("Formatif");
  const [judulBaru, setJudulBaru] = useState("");
  const [tanggalBaru, setTanggalBaru] = useState(getTanggalHariIni());
  const [tpBaru, setTpBaru] = useState("");
  const [tpIdTerpilih, setTpIdTerpilih] = useState("");

  const tpMapelIni = useMemo(
    () =>
      daftarTp.filter(
        (t) =>
          (t.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(t.semester) === Number(semester)
      ),
    [daftarTp, mapelAktif, semester]
  );

  const [asesmenIdAktif, setAsesmenIdAktif] = useState("");
  const [draftSkor, setDraftSkor] = useState({});
  const [menyimpanNilai, setMenyimpanNilai] = useState(false);

  // Pilih otomatis asesmen pertama saat filter berubah
  useEffect(() => {
    if (asesmenTerfilter.length === 0) {
      setAsesmenIdAktif("");
      setDraftSkor({});
    } else if (!asesmenTerfilter.some((a) => a.id === asesmenIdAktif)) {
      setAsesmenIdAktif(asesmenTerfilter[0].id);
    }
  }, [asesmenTerfilter, asesmenIdAktif]);

  const asesmenAktif = useMemo(
    () => asesmenTerfilter.find((a) => a.id === asesmenIdAktif) || null,
    [asesmenTerfilter, asesmenIdAktif]
  );

  // Siapkan input skor setiap kali asesmen aktif berubah
  useEffect(() => {
    if (!asesmenAktif) {
      setDraftSkor({});
      return;
    }
    const draft = {};
    siswaAktif.forEach((s) => {
      const saved = asesmenAktif.skorSiswa?.[s.id];
      draft[s.id] = {
        nama: s.nama,
        nilai:
          saved?.nilai === undefined || saved?.nilai === null
            ? ""
            : String(saved.nilai),
      };
    });
    // Sertakan siswa arsip jika punya nilai lama di asesmen ini
    Object.entries(asesmenAktif.skorSiswa || {}).forEach(([sid, val]) => {
      if (!draft[sid]) {
        draft[sid] = {
          nama: val?.nama || "Siswa (Diarsipkan)",
          nilai:
            val?.nilai === undefined || val?.nilai === null
              ? ""
              : String(val.nilai),
          diarsipkan: true,
        };
      }
    });
    setDraftSkor(draft);
  }, [asesmenAktif, siswaAktif]);

  const hasilRekap = useMemo(
    () =>
      hitungRekapNilaiAkhir({
        daftarSiswaSemua: semuaSiswa,
        daftarAsesmen: asesmenTerfilter,
        bobot: bobotDraft,
        kktp: Number(kktpDraft) || KKTP_BAWAAN,
      }),
    [semuaSiswa, asesmenTerfilter, bobotDraft, kktpDraft]
  );

  const bisaEkspor =
    asesmenTerfilter.length > 0 && hasilRekap.baris.length > 0;

  async function handleEksporPdf() {
    if (!bisaEkspor) return;
    setMengekspor("pdf");
    try {
      await exportNilaiLengkapPdf({
        profil,
        namaTA,
        namaKelas: kelasAktif.nama,
        mapel: mapelAktif,
        semester,
        bobot: bobotDraft,
        kktp: Number(kktpDraft) || KKTP_BAWAAN,
        semuaSiswa,
        daftarAsesmen: asesmenTerfilter,
      });
      onPesan({
        tipe: "sukses",
        teks: `PDF Landscape daftar nilai ${mapelAktif} (${kelasAktif.nama}) lengkap dengan TP berhasil diunduh.`,
      });
    } catch (err) {
      onPesan({
        tipe: "error",
        teks: `Gagal mengekspor PDF: ${err.message}`,
      });
    } finally {
      setMengekspor("");
    }
  }

  function handleEksporExcel() {
    if (!bisaEkspor) return;
    setMengekspor("excel");
    try {
      exportNilaiLengkapExcel({
        profil,
        namaTA,
        namaKelas: kelasAktif.nama,
        mapel: mapelAktif,
        semester,
        bobot: bobotDraft,
        kktp: Number(kktpDraft) || KKTP_BAWAAN,
        semuaSiswa,
        daftarAsesmen: asesmenTerfilter,
      });
      onPesan({
        tipe: "sukses",
        teks: `File Excel daftar nilai ${mapelAktif} (${kelasAktif.nama}) lengkap dengan TP berhasil diunduh.`,
      });
    } catch (err) {
      onPesan({
        tipe: "error",
        teks: `Gagal mengekspor Excel: ${err.message}`,
      });
    } finally {
      setMengekspor("");
    }
  }

  async function handleBuatAsesmen(e) {
    e.preventDefault();
    if (!judulBaru.trim()) return;
    setMenyimpanNilai(true);
    try {
      const skorAwal = {};
      siswaAktif.forEach((s) => {
        skorAwal[s.id] = { nama: s.nama, nilai: "" };
      });
      const hasil = await simpanAsesmen(uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        kategori: kategoriBaru,
        judul: judulBaru,
        tanggal: tanggalBaru,
        tpCatatan: tpBaru,
        skorSiswa: skorAwal,
      });

      setSemuaAsesmen((prev) =>
        [hasil.payload, ...prev].sort((a, b) =>
          (a.tanggal || "") < (b.tanggal || "") ? 1 : -1
        )
      );
      setAsesmenIdAktif(hasil.payload.id);
      setJudulBaru("");
      setTpBaru("");
      setTpIdTerpilih("");
      setTampilFormBaru(false);
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Kolom nilai disimpan offline. Silakan isi nilai siswa lalu simpan."
          : `Berhasil membuat penilaian "${hasil.payload.judul}". Silakan isi nilai siswa di bawah.`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal membuat penilaian: ${err.message}` });
    } finally {
      setMenyimpanNilai(false);
    }
  }

  function ubahSkor(siswaId, teks) {
    if (teks !== "") {
      const angka = Number(teks);
      if (angka < 0 || angka > 100) return;
    }
    setDraftSkor((prev) => ({
      ...prev,
      [siswaId]: { ...prev[siswaId], nilai: teks },
    }));
  }

  async function handleSimpanSkor() {
    if (!asesmenAktif) return;
    setMenyimpanNilai(true);
    try {
      const skorBersih = {};
      Object.entries(draftSkor).forEach(([sid, val]) => {
        skorBersih[sid] = {
          nama: val.nama || "Siswa",
          nilai: val.nilai === "" ? "" : Number(val.nilai),
        };
      });

      const hasil = await simpanAsesmen(uid, {
        id: asesmenAktif.id,
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        kategori: asesmenAktif.kategori,
        judul: asesmenAktif.judul,
        tanggal: asesmenAktif.tanggal,
        tpCatatan: asesmenAktif.tpCatatan || "",
        skorSiswa: skorBersih,
      });

      setSemuaAsesmen((prev) =>
        prev.map((a) => (a.id === asesmenAktif.id ? hasil.payload : a))
      );

      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Nilai tersimpan di perangkat (Offline) dan akan otomatis terkirim saat online."
          : `Nilai "${asesmenAktif.judul}" berhasil disimpan (hemat kuota: 1 catatan).`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan nilai: ${err.message}` });
    } finally {
      setMenyimpanNilai(false);
    }
  }

  async function handleHapusAsesmen() {
    if (!asesmenAktif) return;
    if (!confirm(`Hapus penilaian "${asesmenAktif.judul}" beserta seluruh nilainya?`))
      return;
    try {
      await hapusAsesmen(uid, asesmenAktif.id);
      setSemuaAsesmen((prev) => prev.filter((a) => a.id !== asesmenAktif.id));
      onPesan({ tipe: "sukses", teks: `Penilaian "${asesmenAktif.judul}" dihapus.` });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menghapus: ${err.message}` });
    }
  }

  async function handleSimpanBobot(e) {
    e.preventDefault();
    setMenyimpanBobot(true);
    try {
      const hasil = await simpanPengaturanNilai(uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        mapel: mapelAktif,
        kktp: Number(kktpDraft) || KKTP_BAWAAN,
        bobot: bobotDraft,
      });

      setPengaturanList((prev) => {
        const sisa = prev.filter((p) => p.id !== hasil.payload.id);
        return [...sisa, hasil.payload];
      });
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Pengaturan bobot & KKTP disimpan offline."
          : `Pengaturan bobot & KKTP (${mapelAktif}) berhasil disimpan.`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan pengaturan: ${err.message}` });
    } finally {
      setMenyimpanBobot(false);
    }
  }

  const daftarUrutInput = useMemo(
    () =>
      Object.entries(draftSkor)
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => (a.nama || "").localeCompare(b.nama || "")),
    [draftSkor]
  );

  const totalBobotInput = KATEGORI_NILAI.reduce(
    (s, k) => s + (Number(bobotDraft[k]) || 0),
    0
  );

  return (
    <section className="space-y-4">
      {/* Sub-toggle Input Nilai vs Kalkulator Akhir */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
        <button
          onClick={() => setMode("input")}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
            mode === "input"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-600"
          }`}
        >
          Input Nilai ({asesmenTerfilter.length})
        </button>
        <button
          onClick={() => setMode("rekap")}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold ${
            mode === "rekap"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-600"
          }`}
        >
          Kalkulator Nilai Akhir & KKTP
        </button>
      </div>

      {/* Panel Ekspor Nilai Lengkap + TP (Tersedia di Mode Input & Rekap) */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h4 className="text-xs font-semibold text-slate-800">
            Ekspor Daftar Nilai Lengkap + TP ({kelasAktif.nama} • {mapelAktif})
          </h4>
          <p className="text-[11px] text-slate-500">
            Semester {semester} • {asesmenTerfilter.length} penilaian tersimpan •
            Kop sekolah, TP lengkap di bawah judul kolom & tanda tangan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleEksporPdf}
            disabled={!bisaEkspor || mengekspor !== ""}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {mengekspor === "pdf" ? "Menyusun PDF..." : "Ekspor PDF (Landscape)"}
          </button>
          <button
            type="button"
            onClick={handleEksporExcel}
            disabled={!bisaEkspor || mengekspor !== ""}
            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {mengekspor === "excel" ? "Menyusun Excel..." : "Ekspor Excel (.xlsx)"}
          </button>
        </div>
      </div>

      {/* ==================== MODE 1: INPUT NILAI ==================== */}
      {mode === "input" && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-800 text-sm">
                Buku Nilai • {mapelAktif}
              </h3>
              <p className="text-[11px] text-slate-500">
                Semester {semester} • Formatif, Sumatif, STS, dan SAS
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTampilFormBaru(!tampilFormBaru)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
            >
              {tampilFormBaru ? "Tutup Form" : "+ Tambah Penilaian"}
            </button>
          </div>

          {tampilFormBaru && (
            <form
              onSubmit={handleBuatAsesmen}
              className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={kategoriBaru}
                    onChange={(e) => setKategoriBaru(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                  >
                    {KATEGORI_NILAI.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={tanggalBaru}
                    onChange={(e) => setTanggalBaru(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                  />
                </div>
              </div>

              <input
                type="text"
                required
                placeholder="Judul penilaian (contoh: UH 1 Pecahan / STS Ganjil)"
                value={judulBaru}
                onChange={(e) => setJudulBaru(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-slate-700">
                    Tujuan Pembelajaran (TP)
                  </label>
                  {onBukaKurikulum && (
                    <button
                      type="button"
                      onClick={onBukaKurikulum}
                      className="text-[11px] text-emerald-700 font-semibold hover:underline"
                    >
                      Kelola Bank TP →
                    </button>
                  )}
                </div>
                {tpMapelIni.length > 0 && (
                  <select
                    value={tpIdTerpilih}
                    onChange={(e) => {
                      const idDipilih = e.target.value;
                      setTpIdTerpilih(idDipilih);
                      const found = tpMapelIni.find((t) => t.id === idDipilih);
                      if (found) {
                        setTpBaru(`${found.kode} — ${found.deskripsi}`);
                      }
                    }}
                    className="w-full px-2.5 py-2 border border-emerald-300 rounded-lg text-xs bg-white text-slate-900"
                  >
                    <option value="">-- Pilih dari Bank TP ({tpMapelIni.length} tersedia) --</option>
                    {tpMapelIni.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.kode}: {t.deskripsi.slice(0, 70)}
                        {t.deskripsi.length > 70 ? "..." : ""}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  placeholder="Atau ketik catatan TP secara manual (opsional)"
                  value={tpBaru}
                  onChange={(e) => {
                    setTpBaru(e.target.value);
                    setTpIdTerpilih("");
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={menyimpanNilai}
                className="w-full py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                Simpan Kolom Penilaian
              </button>
            </form>
          )}

          {asesmenTerfilter.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-400">
              Belum ada penilaian untuk <strong>{mapelAktif}</strong> di Semester{" "}
              {semester}. Klik <strong>+ Tambah Penilaian</strong> di atas.
            </div>
          ) : (
            <>
              {/* Pilih Kolom Penilaian */}
              <div className="flex flex-wrap gap-1.5">
                {asesmenTerfilter.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAsesmenIdAktif(a.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                      a.id === asesmenIdAktif
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="font-bold mr-1">[{a.kategori}]</span>
                    {a.judul}
                  </button>
                ))}
              </div>

              {asesmenAktif && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            BADGE_KATEGORI[asesmenAktif.kategori] || ""
                          }`}
                        >
                          {asesmenAktif.kategori}
                        </span>
                        <span className="font-semibold text-sm text-slate-800">
                          {asesmenAktif.judul}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Tanggal: {asesmenAktif.tanggal}
                        {asesmenAktif.tpCatatan
                          ? ` • TP: ${asesmenAktif.tpCatatan}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleHapusAsesmen}
                      className="text-xs text-red-600 hover:underline shrink-0"
                    >
                      Hapus
                    </button>
                  </div>

                  {daftarUrutInput.length === 0 ? (
                    <div className="py-4 text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        Belum ada siswa di kelas ini.
                      </p>
                      {onBukaKelasSiswa && (
                        <button
                          onClick={onBukaKelasSiswa}
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs"
                        >
                          + Tambah Siswa Dulu
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <ul className="divide-y divide-slate-100">
                        {daftarUrutInput.map((s, idx) => {
                          const valNum = s.nilai === "" ? null : Number(s.nilai);
                          const diBawah =
                            valNum !== null &&
                            valNum < (Number(kktpDraft) || KKTP_BAWAAN);
                          return (
                            <li
                              key={s.id}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <div className="text-sm text-slate-800 flex-1">
                                <span className="text-slate-400 mr-2">
                                  {idx + 1}.
                                </span>
                                {s.nama}
                                {s.diarsipkan && (
                                  <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                    Arsip
                                  </span>
                                )}
                              </div>
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                max="100"
                                step="any"
                                placeholder="0–100"
                                value={s.nilai}
                                onChange={(e) => ubahSkor(s.id, e.target.value)}
                                className={`w-20 px-2.5 py-1.5 border rounded-lg text-sm text-center font-semibold focus:outline-none focus:ring-2 ${
                                  diBawah
                                    ? "border-red-300 bg-red-50 text-red-700 focus:ring-red-400"
                                    : "border-slate-300 bg-white text-slate-900 focus:ring-emerald-500"
                                }`}
                              />
                            </li>
                          );
                        })}
                      </ul>

                      <button
                        type="button"
                        onClick={handleSimpanSkor}
                        disabled={menyimpanNilai}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm disabled:opacity-50"
                      >
                        {menyimpanNilai ? "Menyimpan..." : "Simpan Nilai Siswa"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== MODE 2: KALKULATOR NILAI AKHIR ==================== */}
      {mode === "rekap" && (
        <div className="space-y-4">
          {/* Pengaturan Bobot & KKTP */}
          <form
            onSubmit={handleSimpanBobot}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-800 text-sm">
                Pengaturan Bobot & KKTP/KKM ({mapelAktif})
              </h3>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                  totalBobotInput === 100
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                Total: {totalBobotInput}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {KATEGORI_NILAI.map((k) => (
                <div key={k}>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    {k} (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={bobotDraft[k]}
                    onChange={(e) =>
                      setBobotDraft({ ...bobotDraft, [k]: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm text-center text-slate-900"
                  />
                </div>
              ))}
              <div>
                <label className="block text-[11px] font-semibold text-emerald-700 mb-1">
                  KKTP / KKM
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={kktpDraft}
                  onChange={(e) => setKktpDraft(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-emerald-400 bg-emerald-50 rounded-lg text-sm text-center font-bold text-emerald-800"
                />
              </div>
            </div>

            {totalBobotInput !== 100 && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Jumlah bobot saat ini {totalBobotInput}% (idealnya 100%). Sistem
                tetap menghitung nilai akhir secara proporsional agar adil.
              </p>
            )}

            <button
              type="submit"
              disabled={menyimpanBobot}
              className="w-full sm:w-auto px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
            >
              {menyimpanBobot ? "Menyimpan..." : "Simpan Bobot & KKTP"}
            </button>
          </form>

          {/* Kartu Ringkasan */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <div className="text-lg font-bold text-slate-800">
                  {hasilRekap.rataKelas !== null ? hasilRekap.rataKelas : "-"}
                </div>
                <div className="text-[11px] text-slate-500">Rata-rata Kelas</div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                <div className="text-lg font-bold text-emerald-700">
                  {hasilRekap.jumlahTuntas}
                </div>
                <div className="text-[11px] text-emerald-800">Tuntas</div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-2">
                <div className="text-lg font-bold text-red-700">
                  {hasilRekap.jumlahRemedial}
                </div>
                <div className="text-[11px] text-red-800">Perlu Remedial</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <div className="text-lg font-bold text-slate-500">
                  {hasilRekap.jumlahBelum}
                </div>
                <div className="text-[11px] text-slate-500">Belum Dinilai</div>
              </div>
            </div>

            {hasilRekap.isProporsional && hasilRekap.totalAsesmen > 0 && (
              <p className="text-[11px] text-slate-500">
                * Nilai akhir dihitung proporsional dari kategori yang sudah
                memiliki nilai sehingga nilai tidak jatuh sebelum STS/SAS diisi.
              </p>
            )}

            {hasilRekap.baris.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">
                Belum ada siswa untuk dihitung nilainya.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700">
                      <th className="text-left p-2 rounded-tl-lg">Nama Siswa</th>
                      <th className="p-2 text-center">F</th>
                      <th className="p-2 text-center">S</th>
                      <th className="p-2 text-center">STS</th>
                      <th className="p-2 text-center">SAS</th>
                      <th className="p-2 text-center">Akhir</th>
                      <th className="p-2 text-center rounded-tr-lg">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hasilRekap.baris.map((b) => (
                      <tr
                        key={b.id}
                        className={b.status === "remedial" ? "bg-red-50/70" : "bg-white"}
                      >
                        <td className="p-2 text-slate-800 font-medium">
                          {b.nama}
                          {b.diarsipkan && (
                            <span className="ml-1 text-[10px] text-slate-400">
                              (Arsip)
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-center text-slate-600">
                          {b.rata.Formatif ?? "-"}
                        </td>
                        <td className="p-2 text-center text-slate-600">
                          {b.rata.Sumatif ?? "-"}
                        </td>
                        <td className="p-2 text-center text-slate-600">
                          {b.rata.STS ?? "-"}
                        </td>
                        <td className="p-2 text-center text-slate-600">
                          {b.rata.SAS ?? "-"}
                        </td>
                        <td className="p-2 text-center font-bold text-slate-900">
                          {b.nilaiAkhir ?? "-"}
                        </td>
                        <td className="p-2 text-center">
                          {b.status === "tuntas" && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                              Tuntas
                            </span>
                          )}
                          {b.status === "remedial" && (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold text-[10px]">
                              Remedial
                            </span>
                          )}
                          {b.status === "belum" && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">
                              Belum
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
