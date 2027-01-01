"use client";
import { useState } from "react";
import {
  tambahMapel,
  editNamaMapel,
  hapusMapel,
  resetMapelBawaan,
} from "@/lib/mapelService";

export default function KelolaMapelPanel({
  uid,
  daftarMapel = [],
  onDaftarBerubah,
  onMapelDigantiNama,
  judul = "Daftar Mata Pelajaran",
  isModal = false,
  onTutupModal,
}) {
  const [inputBaru, setInputBaru] = useState("");
  const [editTarget, setEditTarget] = useState("");
  const [editNilai, setEditNilai] = useState("");
  const [sinkronData, setSinkronData] = useState(true);
  const [memproses, setMemproses] = useState(false);
  const [pesan, setPesan] = useState(null);

  async function handleTambah(e) {
    e.preventDefault();
    if (!inputBaru.trim()) return;
    setMemproses(true);
    setPesan(null);
    try {
      const res = await tambahMapel(uid, inputBaru, daftarMapel);
      if (onDaftarBerubah) onDaftarBerubah(res.daftar);
      setInputBaru("");
      setPesan({
        tipe: res.offline ? "info" : "sukses",
        teks: res.offline
          ? "Mapel disimpan offline."
          : `Mapel "${inputBaru.trim()}" berhasil ditambahkan.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleSimpanEdit(e) {
    e.preventDefault();
    if (!editNilai.trim()) return;
    setMemproses(true);
    setPesan(null);
    try {
      const res = await editNamaMapel(
        uid,
        editTarget,
        editNilai,
        daftarMapel,
        sinkronData
      );
      if (onDaftarBerubah) onDaftarBerubah(res.daftar);
      if (onMapelDigantiNama) onMapelDigantiNama(editTarget, editNilai.trim());
      setPesan({
        tipe: "sukses",
        teks: `Mapel "${editTarget}" diubah menjadi "${editNilai.trim()}"${
          res.jumlahDiperbarui > 0
            ? ` (${res.jumlahDiperbarui} catatan terkait ikut diperbarui).`
            : "."
        }`,
      });
      setEditTarget("");
      setEditNilai("");
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleHapus(nama) {
    if (
      !confirm(
        `Hapus mata pelajaran "${nama}" dari daftar pilihan? (Catatan nilai/jurnal lama tetap aman tersimpan di database.)`
      )
    )
      return;
    setMemproses(true);
    setPesan(null);
    try {
      const res = await hapusMapel(uid, nama, daftarMapel);
      if (onDaftarBerubah) onDaftarBerubah(res.daftar);
      if (editTarget === nama) {
        setEditTarget("");
        setEditNilai("");
      }
      setPesan({ tipe: "sukses", teks: `Mapel "${nama}" dihapus dari daftar.` });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleReset() {
    if (!confirm("Kembalikan daftar mata pelajaran ke daftar bawaan MI?")) return;
    setMemproses(true);
    setPesan(null);
    try {
      const res = await resetMapelBawaan(uid);
      if (onDaftarBerubah) onDaftarBerubah(res.daftar);
      setPesan({ tipe: "sukses", teks: "Daftar mapel dikembalikan ke bawaan MI." });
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
            Dipakai otomatis di Buku Nilai, Jurnal, Kurikulum/TP, Jadwal, dan Laporan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={memproses}
            className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Reset Bawaan
          </button>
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

      <form onSubmit={handleTambah} className="flex gap-2">
        <input
          type="text"
          placeholder="Tambah mapel baru (misal: Tahfidz / Mulok)"
          value={inputBaru}
          onChange={(e) => setInputBaru(e.target.value)}
          className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
        />
        <button
          type="submit"
          disabled={memproses}
          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium rounded-lg shrink-0 disabled:opacity-50"
        >
          + Mapel
        </button>
      </form>

      <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
        <input
          type="checkbox"
          checked={sinkronData}
          onChange={(e) => setSinkronData(e.target.checked)}
          className="rounded border-slate-300"
        />
        Saat mengganti nama mapel, ikut perbarui nama mapel di nilai, jurnal, TP, materi & jadwal lama
      </label>

      <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
        {daftarMapel.map((m, idx) => (
          <li key={m} className="py-2 flex items-center justify-between gap-2 text-sm">
            {editTarget === m ? (
              <form onSubmit={handleSimpanEdit} className="flex-1 flex flex-wrap gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={editNilai}
                  onChange={(e) => setEditNilai(e.target.value)}
                  className="flex-1 min-w-[140px] px-2.5 py-1 border border-emerald-400 rounded-lg text-xs sm:text-sm text-slate-900"
                />
                <button
                  type="submit"
                  disabled={memproses}
                  className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget("");
                    setEditNilai("");
                  }}
                  className="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs rounded-lg"
                >
                  Batal
                </button>
              </form>
            ) : (
              <>
                <span className="text-slate-800">
                  <span className="text-slate-400 mr-2 text-xs">{idx + 1}.</span>
                  {m}
                </span>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(m);
                      setEditNilai(m);
                    }}
                    className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHapus(m)}
                    disabled={memproses}
                    className="px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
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
