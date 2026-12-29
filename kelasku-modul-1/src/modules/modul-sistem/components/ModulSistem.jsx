"use client";
import { useEffect, useState } from "react";
import {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import {
  ambilTpKelas,
} from "@/modules/modul-kurikulum/services/kurikulumService";
import {
  buatDeskripsiRapor,
  kloningTahunAjaran,
  exportBackupJson,
  importBackupJson,
  kirimFeedback,
} from "../services/sistemService";

export default function ModulSistem({
  user,
  darkMode,
  onToggleDarkMode,
  daftarMapel = [],
}) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taSumber, setTaSumber] = useState("");
  const [namaTaBaru, setNamaTaBaru] = useState("");
  const [pesan, setPesan] = useState(null);
  const [memproses, setMemproses] = useState(false);

  // Generator Deskripsi Rapor
  const [raporNama, setRaporNama] = useState("");
  const [raporMapel, setRaporMapel] = useState(daftarMapel[0] || "Matematika");
  const [raporNilai, setRaporNilai] = useState("85");
  const [raporTpTeks, setRaporTpTeks] = useState("");
  const [hasilDeskripsi, setHasilDeskripsi] = useState("");

  // Feedback
  const [jenisFeedback, setJenisFeedback] = useState("Saran");
  const [teksFeedback, setTeksFeedback] = useState("");

  useEffect(() => {
    ambilTahunAjaran(user.uid).then((ta) => {
      setDaftarTA(ta);
      if (ta[0]) setTaSumber(ta[0].id);
    });
  }, [user.uid]);

  function handleBuatDeskripsi(e) {
    e.preventDefault();
    const tpArr = raporTpTeks
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .map((deskripsi) => ({ deskripsi }));
    setHasilDeskripsi(
      buatDeskripsiRapor({
        namaSiswa: raporNama || "Siswa",
        mapel: raporMapel,
        nilaiAkhir: raporNilai,
        daftarTp: tpArr,
      })
    );
  }

  async function handleKloning(e) {
    e.preventDefault();
    if (!taSumber || !namaTaBaru.trim()) return;
    setMemproses(true);
    try {
      const res = await kloningTahunAjaran(user.uid, taSumber, namaTaBaru);
      setDaftarTA(await ambilTahunAjaran(user.uid));
      setNamaTaBaru("");
      setPesan({
        tipe: "sukses",
        teks: `Kloning berhasil! ${res.jumlahKelas} kelas dan ${res.jumlahSiswa} siswa aktif disalin ke tahun ajaran baru.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleBackup() {
    setMemproses(true);
    try {
      const total = await exportBackupJson(user.uid);
      setPesan({
        tipe: "sukses",
        teks: `Backup JSON berhasil diunduh (${total} dokumen tersimpan).`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
    }
  }

  async function handleRestore(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm("Pulihkan data dari file JSON? Data yang ada akan digabung/diperbarui.")) {
      e.target.value = "";
      return;
    }
    setMemproses(true);
    try {
      const total = await importBackupJson(user.uid, file);
      setPesan({
        tipe: "sukses",
        teks: `Restore berhasil (${total} dokumen dipulihkan). Muat ulang halaman jika perlu.`,
      });
    } catch (err) {
      setPesan({ tipe: "error", teks: err.message });
    } finally {
      setMemproses(false);
      e.target.value = "";
    }
  }

  async function handleKirimFeedback(e) {
    e.preventDefault();
    if (!teksFeedback.trim()) return;
    await kirimFeedback(user.uid, { jenis: jenisFeedback, pesan: teksFeedback });
    setTeksFeedback("");
    setPesan({ tipe: "sukses", teks: "Terima kasih! Catatan masukan Anda telah tersimpan." });
  }

  return (
    <div className="space-y-4">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-sm flex justify-between border ${
            pesan.tipe === "error"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          <span>{pesan.teks}</span>
          <button onClick={() => setPesan(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* TAMPILAN & DARK MODE */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800 text-sm">
            Tampilan Aplikasi & Mode Gelap
          </h3>
          <p className="text-xs text-slate-500">
            Nyaman digunakan saat malam hari atau di ruang kelas dengan cahaya redup.
          </p>
        </div>
        <button
          onClick={onToggleDarkMode}
          className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
        >
          {darkMode ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
        </button>
      </section>

      {/* GENERATOR DESKRIPSI RAPOR */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Generator Deskripsi Rapor Otomatis
        </h3>
        <form onSubmit={handleBuatDeskripsi} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Nama Siswa"
              value={raporNama}
              onChange={(e) => setRaporNama(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
            <select
              value={raporMapel}
              onChange={(e) => setRaporMapel(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            >
              {(daftarMapel.length > 0 ? daftarMapel : ["Matematika"]).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              max="100"
              placeholder="Nilai Akhir"
              value={raporNilai}
              onChange={(e) => setRaporNilai(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
            />
          </div>
          <input
            type="text"
            placeholder="Materi / TP utama (pisahkan dengan koma, opsional)"
            value={raporTpTeks}
            onChange={(e) => setRaporTpTeks(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
          >
            Buat Kalimat Deskripsi
          </button>
        </form>
        {hasilDeskripsi && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex flex-col gap-2">
            <p>{hasilDeskripsi}</p>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(hasilDeskripsi)}
              className="self-start px-2.5 py-1 bg-white border border-emerald-300 text-emerald-700 rounded-lg font-semibold"
            >
              Salin Teks
            </button>
          </div>
        )}
      </section>

      {/* KLONING TAHUN AJARAN */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Kloning Tahun Ajaran (1 Klik)
        </h3>
        <p className="text-xs text-slate-500">
          Salin seluruh kelas beserta siswa aktif ke Tahun Ajaran baru tanpa mengetik ulang.
        </p>
        <form onSubmit={handleKloning} className="flex flex-wrap gap-2">
          <select
            value={taSumber}
            onChange={(e) => setTaSumber(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          >
            {daftarTA.map((t) => (
              <option key={t.id} value={t.id}>
                Salin dari: {t.nama}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Nama TA Baru (misal: 2027/2028)"
            value={namaTaBaru}
            onChange={(e) => setNamaTaBaru(e.target.value)}
            className="flex-1 min-w-[160px] px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
          <button
            type="submit"
            disabled={memproses || !taSumber}
            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Kloning Sekarang
          </button>
        </form>
      </section>

      {/* BACKUP & RESTORE JSON */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Backup & Restore Data Mandiri (JSON)
        </h3>
        <p className="text-xs text-slate-500">
          Simpan seluruh data aplikasi ke satu file cadangan di HP/laptop Anda.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleBackup}
            disabled={memproses}
            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Unduh Backup (.json)
          </button>
          <label className="px-4 py-2 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-lg cursor-pointer">
            Restore dari File (.json)
            <input
              type="file"
              accept=".json"
              onChange={handleRestore}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* FEEDBACK & LAPOR BUG */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Catatan / Lapor Bug / Saran Pengembangan
        </h3>
        <form onSubmit={handleKirimFeedback} className="space-y-2">
          <select
            value={jenisFeedback}
            onChange={(e) => setJenisFeedback(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          >
            <option value="Saran">Saran Fitur</option>
            <option value="Bug">Lapor Error / Bug</option>
            <option value="Catatan">Catatan Pribadi</option>
          </select>
          <textarea
            rows={2}
            required
            placeholder="Tuliskan saran atau kendala yang ditemui..."
            value={teksFeedback}
            onChange={(e) => setTeksFeedback(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-slate-800 text-white text-xs font-semibold rounded-lg"
          >
            Simpan Masukan
          </button>
        </form>
      </section>
    </div>
  );
}
