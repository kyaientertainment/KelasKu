"use client";
import { useEffect, useState } from "react";
import {
  KATEGORI_KEGIATAN,
  simpanHariLiburKegiatan,
  hapusHariLiburKegiatan,
} from "@/lib/hariLiburService";
import {
  getTanggalHariIni,
  formatTanggalIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

const STYLE_KATEGORI = {
  "Libur Nasional/Sekolah": "bg-red-50 text-red-700 border-red-200",
  "Rapat Guru": "bg-amber-50 text-amber-800 border-amber-200",
  "Kegiatan Sekolah/Lomba": "bg-blue-50 text-blue-700 border-blue-200",
};

export default function KelolaHariLiburPanel({
  uid,
  daftarKegiatan = [],
  onDaftarBerubah,
  tanggalDefault = "",
  isModal = false,
  onTutupModal,
  judul = "Hari Libur & Kegiatan Sekolah",
}) {
  const [editId, setEditId] = useState(null);
  const [tanggal, setTanggal] = useState(tanggalDefault || getTanggalHariIni());
  const [kategori, setKategori] = useState(KATEGORI_KEGIATAN[0]);
  const [keterangan, setKeterangan] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [pesan, setPesan] = useState(null);

  useEffect(() => {
    if (tanggalDefault && !editId) {
      setTanggal(tanggalDefault);
    }
  }, [tanggalDefault, editId]);

  function resetForm() {
    setEditId(null);
    setTanggal(tanggalDefault || getTanggalHariIni());
    setKategori(KATEGORI_KEGIATAN[0]);
    setKeterangan("");
  }

  function mulaiEdit(item) {
    setEditId(item.id);
    setTanggal(item.tanggal || getTanggalHariIni());
    setKategori(item.kategori || KATEGORI_KEGIATAN[0]);
    setKeterangan(item.keterangan || "");
    setPesan(null);
  }

  async function handleSimpan(e) {
    e.preventDefault();
    if (!keterangan.trim()) return;
    setMemproses(true);
    setPesan(null);
    try {
      const res = await simpanHariLiburKegiatan(uid, {
        id: editId,
        tanggal,
        kategori,
        keterangan,
      });
      const baru = [
        res.payload,
        ...daftarKegiatan.filter((k) => k.id !== res.payload.id),
      ].sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
      if (onDaftarBerubah) onDaftarBerubah(baru);
      resetForm();
      setPesan({
        tipe: res.offline ? "info" : "sukses",
        teks: res.offline
          ? "Disimpan di perangkat (Offline). Akan sinkron otomatis saat internet aktif."
          : editId
          ? "Catatan hari libur/kegiatan berhasil diperbarui."
          : "Hari libur/kegiatan berhasil ditambahkan.",
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleHapus(item) {
    if (!confirm(`Hapus catatan "${item.keterangan}" (${item.tanggal})?`)) return;
    setMemproses(true);
    setPesan(null);
    try {
      await hapusHariLiburKegiatan(uid, item.id);
      const sisa = daftarKegiatan.filter((k) => k.id !== item.id);
      if (onDaftarBerubah) onDaftarBerubah(sisa);
      if (editId === item.id) resetForm();
      setPesan({ tipe: "sukses", teks: "Catatan berhasil dihapus." });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  const isi = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-800 text-sm sm:text-base">
            {judul}
          </h3>
          <p className="text-[11px] text-slate-500">
            Otomatis muncul sebagai banner di Dashboard dan pengingat di Presensi.
          </p>
        </div>
        {isModal && onTutupModal && (
          <button
            type="button"
            onClick={onTutupModal}
            className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 text-xs font-bold"
          >
            Tutup
          </button>
        )}
      </div>

      {pesan && (
        <div
          className={`p-2.5 rounded-lg text-xs border flex justify-between gap-2 ${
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

      <form onSubmit={handleSimpan} className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Tanggal
            </label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Kategori
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
            >
              {KATEGORI_KEGIATAN.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Keterangan
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Libur Tahun Baru / Rapat Dewan Guru / P5 & Lomba"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={memproses}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {memproses
              ? "Menyimpan..."
              : editId
              ? "Simpan Perubahan"
              : "+ Tambah Catatan"}
          </button>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
            >
              Batal Edit
            </button>
          )}
        </div>
      </form>

      {daftarKegiatan.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-4">
          Belum ada catatan hari libur atau kegiatan sekolah.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
          {daftarKegiatan.map((item) => (
            <li
              key={item.id}
              className="py-2.5 flex items-start justify-between gap-2 text-xs"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      STYLE_KATEGORI[item.kategori] ||
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {item.kategori}
                  </span>
                  <span className="font-semibold text-slate-700">
                    {formatTanggalIndonesia(item.tanggal)}
                  </span>
                </div>
                <p className="text-slate-800 font-medium">{item.keterangan}</p>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => mulaiEdit(item)}
                  className="px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleHapus(item)}
                  disabled={memproses}
                  className="px-2 py-1 text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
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

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl p-4 sm:p-5 max-h-[90vh] overflow-y-auto">
          {isi}
        </div>
      </div>
    );
  }

  return (
    <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
      {isi}
    </section>
  );
}
