"use client";
import { useMemo, useState } from "react";
import {
  simpanMateri,
  hapusMateri,
  deteksiTipeMateri,
} from "../services/kurikulumService";

const BADGE_TIPE = {
  "Google Drive": "bg-emerald-100 text-emerald-800 border-emerald-200",
  YouTube: "bg-red-100 text-red-800 border-red-200",
  "Kuis Interaktif": "bg-purple-100 text-purple-800 border-purple-200",
  PDF: "bg-amber-100 text-amber-800 border-amber-200",
  "Tautan Web": "bg-blue-100 text-blue-800 border-blue-200",
};

export default function TabLaciMateri({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  semuaMateri,
  setSemuaMateri,
  onPesan,
}) {
  const [editId, setEditId] = useState(null);
  const [bab, setBab] = useState("");
  const [judul, setJudul] = useState("");
  const [url, setUrl] = useState("");
  const [catatan, setCatatan] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const materiTerfilter = useMemo(
    () =>
      semuaMateri.filter(
        (m) =>
          (m.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(m.semester) === Number(semester)
      ),
    [semuaMateri, mapelAktif, semester]
  );

  // Kelompokkan materi per Bab / Pertemuan
  const materiPerBab = useMemo(() => {
    const grup = {};
    materiTerfilter.forEach((m) => {
      const namaBab = m.bab || "Umum";
      if (!grup[namaBab]) grup[namaBab] = [];
      grup[namaBab].push(m);
    });
    return Object.entries(grup).sort(([a], [b]) =>
      a.localeCompare(b, "id", { numeric: true })
    );
  }, [materiTerfilter]);

  function resetForm() {
    setEditId(null);
    setBab("");
    setJudul("");
    setUrl("");
    setCatatan("");
  }

  function mulaiEdit(m) {
    setEditId(m.id);
    setBab(m.bab || "");
    setJudul(m.judul || "");
    setUrl(m.url || "");
    setCatatan(m.catatan || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSimpan(e) {
    e.preventDefault();
    if (!judul.trim() || !url.trim()) return;
    setMenyimpan(true);
    try {
      const hasil = await simpanMateri(uid, {
        id: editId,
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        bab: bab.trim() || "Umum",
        judul,
        url,
        tipe: deteksiTipeMateri(url),
        catatan,
      });

      setSemuaMateri((prev) => {
        const sisa = prev.filter((m) => m.id !== hasil.payload.id);
        return [...sisa, hasil.payload];
      });

      resetForm();
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Tautan materi disimpan offline."
          : editId
          ? "Tautan materi berhasil diperbarui."
          : `Tautan "${hasil.payload.judul}" disimpan ke Laci Materi.`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: err.message });
    } finally {
      setMenyimpan(false);
    }
  }

  async function handleHapus(m) {
    if (!confirm(`Hapus tautan materi "${m.judul}"?`)) return;
    try {
      await hapusMateri(uid, m.id);
      setSemuaMateri((prev) => prev.filter((item) => item.id !== m.id));
      if (editId === m.id) resetForm();
      onPesan({ tipe: "sukses", teks: `Materi "${m.judul}" dihapus.` });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menghapus: ${err.message}` });
    }
  }

  return (
    <section className="space-y-4">
      <form
        onSubmit={handleSimpan}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              {editId ? "Edit Tautan Materi" : `Simpan Tautan Materi • ${mapelAktif}`}
            </h3>
            <p className="text-[11px] text-slate-500">
              Simpan link Google Drive, YouTube, Quizizz, Wordwall, atau file PDF per bab/pertemuan.
            </p>
          </div>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:underline shrink-0"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Bab / Pertemuan
            </label>
            <input
              type="text"
              placeholder="Contoh: Bab 1 • Pertemuan 1"
              value={bab}
              onChange={(e) => setBab(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Judul Materi
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Video Pecahan Senilai / LKPD PDF"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-600 mb-1">
            Tautan (URL)
          </label>
          <input
            type="text"
            required
            placeholder="https://drive.google.com/... atau https://youtu.be/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-600 mb-1">
            Catatan Singkat (opsional)
          </label>
          <input
            type="text"
            placeholder="Contoh: Diputar 10 menit sebelum latihan soal"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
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
            ? "Perbarui Materi"
            : "+ Simpan ke Laci Materi"}
        </button>
      </form>

      {/* Daftar Laci Materi per Bab */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Laci Materi ({materiTerfilter.length} tautan)
        </h3>

        {materiPerBab.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Belum ada tautan materi tersimpan untuk <strong>{mapelAktif}</strong>{" "}
            di Semester {semester}.
          </p>
        ) : (
          <div className="space-y-4">
            {materiPerBab.map(([namaBab, daftar]) => (
              <div key={namaBab} className="space-y-2">
                <div className="text-xs font-bold text-slate-600 uppercase tracking-wide border-b border-slate-100 pb-1">
                  {namaBab}
                </div>
                <ul className="space-y-2">
                  {daftar.map((m) => (
                    <li
                      key={m.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              BADGE_TIPE[m.tipe] || BADGE_TIPE["Tautan Web"]
                            }`}
                          >
                            {m.tipe || "Tautan Web"}
                          </span>
                          <a
                            href={m.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-semibold text-emerald-700 hover:underline break-words"
                          >
                            {m.judul} ↗
                          </a>
                        </div>
                        {m.catatan && (
                          <p className="text-xs text-slate-600">{m.catatan}</p>
                        )}
                        <p className="text-[11px] text-slate-400 truncate">
                          {m.url}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => mulaiEdit(m)}
                          className="text-xs text-blue-600 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHapus(m)}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
