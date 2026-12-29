"use client";
import { useMemo, useState } from "react";
import {
  getTanggalHariIni,
  formatTanggalIndonesia,
  simpanJurnal,
  hapusJurnal,
} from "../services/akademikService";

const PILIHAN_METODE = [
  "Ceramah",
  "Diskusi",
  "Tanya Jawab",
  "Praktik",
  "Permainan",
  "Penugasan",
];

export default function TabJurnalMengajar({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  semuaJurnal,
  setSemuaJurnal,
  onPesan,
}) {
  const [editId, setEditId] = useState(null);
  const [tanggal, setTanggal] = useState(getTanggalHariIni());
  const [jamPelajaran, setJamPelajaran] = useState("JP 1–2");
  const [materi, setMateri] = useState("");
  const [metode, setMetode] = useState("");
  const [refleksi, setRefleksi] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const [semuaMapelFilter, setSemuaMapelFilter] = useState(true);

  const jurnalTerfilter = useMemo(() => {
    return semuaJurnal.filter((j) => {
      if (Number(j.semester) !== Number(semester)) return false;
      if (semuaMapelFilter) return true;
      return (j.mapel || "").toLowerCase() === mapelAktif.toLowerCase();
    });
  }, [semuaJurnal, semester, semuaMapelFilter, mapelAktif]);

  function resetForm() {
    setEditId(null);
    setTanggal(getTanggalHariIni());
    setJamPelajaran("JP 1–2");
    setMateri("");
    setMetode("");
    setRefleksi("");
  }

  function mulaiEdit(jurnal) {
    setEditId(jurnal.id);
    setTanggal(jurnal.tanggal || getTanggalHariIni());
    setJamPelajaran(jurnal.jamPelajaran || "");
    setMateri(jurnal.materi || "");
    setMetode(jurnal.metode || "");
    setRefleksi(jurnal.refleksi || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSimpan(e) {
    e.preventDefault();
    if (!materi.trim()) return;
    setMenyimpan(true);
    try {
      const hasil = await simpanJurnal(uid, {
        id: editId,
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        tanggal,
        jamPelajaran,
        mapel: editId
          ? semuaJurnal.find((j) => j.id === editId)?.mapel || mapelAktif
          : mapelAktif,
        materi,
        metode,
        refleksi,
      });

      setSemuaJurnal((prev) => {
        const sisa = prev.filter((j) => j.id !== hasil.payload.id);
        return [hasil.payload, ...sisa].sort((a, b) =>
          (a.tanggal || "") < (b.tanggal || "") ? 1 : -1
        );
      });

      resetForm();
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Jurnal disimpan offline dan akan otomatis terkirim saat online."
          : editId
          ? "Jurnal mengajar berhasil diperbarui."
          : "Jurnal mengajar harian berhasil disimpan.",
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan jurnal: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  async function handleHapus(j) {
    if (!confirm(`Hapus jurnal tanggal ${j.tanggal} (${j.materi})?`)) return;
    try {
      await hapusJurnal(uid, j.id);
      setSemuaJurnal((prev) => prev.filter((item) => item.id !== j.id));
      if (editId === j.id) resetForm();
      onPesan({ tipe: "sukses", teks: "Jurnal mengajar dihapus." });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menghapus: ${err.message}` });
    }
  }

  return (
    <section className="space-y-4">
      {/* Form Input Jurnal Harian */}
      <form
        onSubmit={handleSimpan}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-800 text-sm">
            {editId ? "Edit Jurnal Mengajar" : `Tulis Jurnal Harian (${mapelAktif})`}
          </h3>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Jam Pelajaran
            </label>
            <input
              type="text"
              placeholder="Contoh: JP 1–2"
              value={jamPelajaran}
              onChange={(e) => setJamPelajaran(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-600 mb-1">
            Materi / Topik Pembelajaran
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Penjumlahan pecahan berpenyebut berbeda"
            value={materi}
            onChange={(e) => setMateri(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] text-slate-600">
            Metode Mengajar
          </label>
          <input
            type="text"
            placeholder="Contoh: Diskusi & Latihan Soal"
            value={metode}
            onChange={(e) => setMetode(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
          <div className="flex flex-wrap gap-1.5">
            {PILIHAN_METODE.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  setMetode((prev) =>
                    prev
                      ? prev.toLowerCase().includes(m.toLowerCase())
                        ? prev
                        : `${prev}, ${m}`
                      : m
                  )
                }
                className="text-[10px] px-2 py-1 rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-700 border border-slate-200"
              >
                + {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-600 mb-1">
            Refleksi Singkat (opsional)
          </label>
          <textarea
            rows={2}
            placeholder="Contoh: Sebagian besar siswa paham; 2 siswa perlu bimbingan tambahan."
            value={refleksi}
            onChange={(e) => setRefleksi(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={menyimpan}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm disabled:opacity-50"
        >
          {menyimpan
            ? "Menyimpan..."
            : editId
            ? "Perbarui Jurnal"
            : "Simpan Jurnal Mengajar"}
        </button>
      </form>

      {/* Riwayat Jurnal */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              Riwayat Jurnal ({jurnalTerfilter.length} pertemuan)
            </h3>
            <p className="text-[11px] text-slate-500">Semester {semester}</p>
          </div>
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setSemuaMapelFilter(true)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                semuaMapelFilter
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Semua Mapel
            </button>
            <button
              type="button"
              onClick={() => setSemuaMapelFilter(false)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                !semuaMapelFilter
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              {mapelAktif}
            </button>
          </div>
        </div>

        {jurnalTerfilter.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">
            Belum ada catatan jurnal mengajar pada filter ini.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {jurnalTerfilter.map((j) => (
              <li
                key={j.id}
                className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {j.mapel}
                      </span>
                      {j.jamPelajaran && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                          {j.jamPelajaran}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatTanggalIndonesia(j.tanggal)}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => mulaiEdit(j)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHapus(j)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-800">{j.materi}</p>
                {j.metode && (
                  <p className="text-xs text-slate-600">
                    <strong>Metode:</strong> {j.metode}
                  </p>
                )}
                {j.refleksi && (
                  <p className="text-xs text-slate-600 italic bg-white p-2 rounded-lg border border-slate-100">
                    Refleksi: {j.refleksi}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
