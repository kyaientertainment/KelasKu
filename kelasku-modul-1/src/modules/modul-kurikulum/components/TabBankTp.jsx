"use client";
import { useMemo, useState } from "react";
import { simpanTp, hapusTp } from "../services/kurikulumService";

export default function TabBankTp({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  semuaTp,
  setSemuaTp,
  onPesan,
  onBukaAkademik,
}) {
  const [editId, setEditId] = useState(null);
  const [kode, setKode] = useState("");
  const [bab, setBab] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const tpTerfilter = useMemo(
    () =>
      semuaTp.filter(
        (t) =>
          (t.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(t.semester) === Number(semester)
      ),
    [semuaTp, mapelAktif, semester]
  );

  const jumlahTercapai = useMemo(
    () => tpTerfilter.filter((t) => t.tercapai).length,
    [tpTerfilter]
  );

  function resetForm() {
    setEditId(null);
    setKode("");
    setBab("");
    setDeskripsi("");
  }

  function mulaiEdit(tp) {
    setEditId(tp.id);
    setKode(tp.kode || "");
    setBab(tp.bab || "");
    setDeskripsi(tp.deskripsi || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSimpan(e) {
    e.preventDefault();
    if (!deskripsi.trim()) return;
    setMenyimpan(true);
    try {
      const kodeFinal =
        kode.trim() || `TP ${semester}.${tpTerfilter.length + 1}`;
      const existing = editId ? semuaTp.find((t) => t.id === editId) : null;

      const hasil = await simpanTp(uid, {
        id: editId,
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        kode: kodeFinal,
        bab,
        deskripsi,
        tercapai: existing ? Boolean(existing.tercapai) : false,
      });

      setSemuaTp((prev) => {
        const sisa = prev.filter((t) => t.id !== hasil.payload.id);
        return [...sisa, hasil.payload].sort((a, b) =>
          String(a.kode || "").localeCompare(String(b.kode || ""), "id", {
            numeric: true,
          })
        );
      });

      resetForm();
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "TP disimpan offline dan akan otomatis terkirim saat online."
          : editId
          ? `TP ${hasil.payload.kode} berhasil diperbarui.`
          : `TP ${hasil.payload.kode} berhasil ditambahkan ke Bank TP (siap dipilih di Buku Nilai).`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan TP: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  async function toggleTercapai(tp) {
    try {
      const hasil = await simpanTp(uid, {
        id: tp.id,
        kelasId: tp.kelasId,
        tahunAjaranId: tp.tahunAjaranId,
        semester: tp.semester,
        mapel: tp.mapel,
        kode: tp.kode,
        bab: tp.bab,
        deskripsi: tp.deskripsi,
        tercapai: !tp.tercapai,
      });
      setSemuaTp((prev) =>
        prev.map((item) => (item.id === tp.id ? hasil.payload : item))
      );
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal mengubah status TP: ${err.message}` });
    }
  }

  async function handleHapus(tp) {
    if (!confirm(`Hapus ${tp.kode} (${tp.deskripsi}) dari Bank TP?`)) return;
    try {
      await hapusTp(uid, tp.id);
      setSemuaTp((prev) => prev.filter((item) => item.id !== tp.id));
      if (editId === tp.id) resetForm();
      onPesan({ tipe: "sukses", teks: `${tp.kode} dihapus dari Bank TP.` });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menghapus TP: ${err.message}` });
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
              {editId ? "Edit Tujuan Pembelajaran (TP)" : `Tambah TP / ATP • ${mapelAktif}`}
            </h3>
            <p className="text-[11px] text-slate-500">
              TP yang disimpan di sini otomatis muncul sebagai pilihan di Buku Nilai (Modul 3).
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
              Kode TP (opsional, otomatis jika kosong)
            </label>
            <input
              type="text"
              placeholder={`Contoh: TP ${semester}.${tpTerfilter.length + 1}`}
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">
              Bab / Lingkup Materi (opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Bab 1 Pecahan"
              value={bab}
              onChange={(e) => setBab(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-600 mb-1">
            Deskripsi Tujuan Pembelajaran (TP)
          </label>
          <textarea
            rows={2}
            required
            placeholder="Contoh: Peserta didik mampu membandingkan dan mengurutkan berbagai pecahan biasa."
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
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
            ? "Perbarui TP"
            : "+ Simpan ke Bank TP"}
        </button>
      </form>

      {/* Daftar Bank TP */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              Alur Tujuan Pembelajaran (ATP) • {mapelAktif}
            </h3>
            <p className="text-[11px] text-slate-500">
              Semester {semester} • Tercapai: {jumlahTercapai} dari {tpTerfilter.length} TP
            </p>
          </div>
          {tpTerfilter.length > 0 && onBukaAkademik && (
            <button
              type="button"
              onClick={onBukaAkademik}
              className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold"
            >
              Pakai di Buku Nilai →
            </button>
          )}
        </div>

        {tpTerfilter.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            Belum ada TP untuk <strong>{mapelAktif}</strong> di Semester {semester}.
          </p>
        ) : (
          <ul className="space-y-2">
            {tpTerfilter.map((tp) => (
              <li
                key={tp.id}
                className={`p-3 rounded-xl border transition ${
                  tp.tercapai
                    ? "bg-emerald-50/50 border-emerald-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleTercapai(tp)}
                    className="flex items-start gap-2.5 text-left flex-1"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        tp.tercapai
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-300 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {tp.kode}
                        </span>
                        {tp.bab && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                            {tp.bab}
                          </span>
                        )}
                        {tp.tercapai && (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            • Sudah diajarkan
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-800">
                        {tp.deskripsi}
                      </p>
                    </div>
                  </button>

                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => mulaiEdit(tp)}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHapus(tp)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
