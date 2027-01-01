"use client";
import { useEffect, useMemo, useState } from "react";
import {
  getTanggalHariIni,
  simpanTugas,
  hapusTugas,
} from "../services/akademikService";

export default function TabPelacakTugas({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  siswaAktif,
  semuaTugas,
  setSemuaTugas,
  onPesan,
  onBukaKelasSiswa,
}) {
  const [tampilFormBaru, setTampilFormBaru] = useState(false);
  const [judulBaru, setJudulBaru] = useState("");
  const [tanggalBaru, setTanggalBaru] = useState(getTanggalHariIni());
  const [tenggatBaru, setTenggatBaru] = useState("");

  const [tugasIdAktif, setTugasIdAktif] = useState("");
  const [draftStatus, setDraftStatus] = useState({});
  const [menyimpan, setMenyimpan] = useState(false);

  const tugasTerfilter = useMemo(
    () =>
      semuaTugas.filter(
        (t) =>
          (t.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(t.semester) === Number(semester)
      ),
    [semuaTugas, mapelAktif, semester]
  );

  useEffect(() => {
    if (tugasTerfilter.length === 0) {
      setTugasIdAktif("");
      setDraftStatus({});
    } else if (!tugasTerfilter.some((t) => t.id === tugasIdAktif)) {
      setTugasIdAktif(tugasTerfilter[0].id);
    }
  }, [tugasTerfilter, tugasIdAktif]);

  const tugasAktif = useMemo(
    () => tugasTerfilter.find((t) => t.id === tugasIdAktif) || null,
    [tugasTerfilter, tugasIdAktif]
  );

  useEffect(() => {
    if (!tugasAktif) {
      setDraftStatus({});
      return;
    }
    const draft = {};
    siswaAktif.forEach((s) => {
      const saved = tugasAktif.statusSiswa?.[s.id];
      draft[s.id] = {
        nama: s.nama,
        selesai: Boolean(saved?.selesai),
      };
    });
    Object.entries(tugasAktif.statusSiswa || {}).forEach(([sid, val]) => {
      if (!draft[sid]) {
        draft[sid] = {
          nama: val?.nama || "Siswa (Diarsipkan)",
          selesai: Boolean(val?.selesai),
          diarsipkan: true,
        };
      }
    });
    setDraftStatus(draft);
  }, [tugasAktif, siswaAktif]);

  const daftarUrut = useMemo(
    () =>
      Object.entries(draftStatus)
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => (a.nama || "").localeCompare(b.nama || "")),
    [draftStatus]
  );

  const ringkasan = useMemo(() => {
    const total = daftarUrut.length;
    const sudah = daftarUrut.filter((d) => d.selesai).length;
    const belum = total - sudah;
    const persen = total > 0 ? Math.round((sudah / total) * 100) : 0;
    return { total, sudah, belum, persen };
  }, [daftarUrut]);

  async function handleBuatTugas(e) {
    e.preventDefault();
    if (!judulBaru.trim()) return;
    setMenyimpan(true);
    try {
      const statusAwal = {};
      siswaAktif.forEach((s) => {
        statusAwal[s.id] = { nama: s.nama, selesai: false };
      });
      const hasil = await simpanTugas(uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        judul: judulBaru,
        tanggal: tanggalBaru,
        tenggat: tenggatBaru,
        statusSiswa: statusAwal,
      });

      setSemuaTugas((prev) =>
        [hasil.payload, ...prev].sort((a, b) =>
          (a.tanggal || "") < (b.tanggal || "") ? 1 : -1
        )
      );
      setTugasIdAktif(hasil.payload.id);
      setJudulBaru("");
      setTenggatBaru("");
      setTampilFormBaru(false);
      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Tugas disimpan offline."
          : `Daftar tugas "${hasil.payload.judul}" berhasil dibuat.`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal membuat tugas: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  function toggleCentang(siswaId) {
    setDraftStatus((prev) => ({
      ...prev,
      [siswaId]: {
        ...prev[siswaId],
        selesai: !prev[siswaId]?.selesai,
      },
    }));
  }

  function aturSemua(nilai) {
    setDraftStatus((prev) => {
      const baru = {};
      Object.entries(prev).forEach(([id, val]) => {
        baru[id] = { ...val, selesai: nilai };
      });
      return baru;
    });
  }

  async function handleSimpanChecklist() {
    if (!tugasAktif) return;
    setMenyimpan(true);
    try {
      const bersih = {};
      Object.entries(draftStatus).forEach(([sid, val]) => {
        bersih[sid] = {
          nama: val.nama || "Siswa",
          selesai: Boolean(val.selesai),
        };
      });
      const hasil = await simpanTugas(uid, {
        id: tugasAktif.id,
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        judul: tugasAktif.judul,
        tanggal: tugasAktif.tanggal,
        tenggat: tugasAktif.tenggat || "",
        statusSiswa: bersih,
      });

      setSemuaTugas((prev) =>
        prev.map((t) => (t.id === tugasAktif.id ? hasil.payload : t))
      );

      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Status tugas tersimpan offline."
          : `Status tugas "${tugasAktif.judul}" berhasil disimpan (hemat kuota: 1 catatan).`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan status: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  async function handleHapusTugas() {
    if (!tugasAktif) return;
    if (!confirm(`Hapus daftar tugas "${tugasAktif.judul}"?`)) return;
    try {
      await hapusTugas(uid, tugasAktif.id);
      setSemuaTugas((prev) => prev.filter((t) => t.id !== tugasAktif.id));
      onPesan({ tipe: "sukses", teks: `Tugas "${tugasAktif.judul}" dihapus.` });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menghapus: ${err.message}` });
    }
  }

  return (
    <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-800 text-sm">
            Pelacak Tugas & PR • {mapelAktif}
          </h3>
          <p className="text-[11px] text-slate-500">
            Ketuk nama siswa untuk mencentang sudah / belum mengumpulkan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTampilFormBaru(!tampilFormBaru)}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
        >
          {tampilFormBaru ? "Tutup Form" : "+ Tambah Tugas"}
        </button>
      </div>

      {tampilFormBaru && (
        <form
          onSubmit={handleBuatTugas}
          className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5"
        >
          <input
            type="text"
            required
            placeholder="Judul tugas (contoh: PR LKS Hal. 24)"
            value={judulBaru}
            onChange={(e) => setJudulBaru(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                Tanggal Diberikan
              </label>
              <input
                type="date"
                required
                value={tanggalBaru}
                onChange={(e) => setTanggalBaru(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                Tenggat (opsional)
              </label>
              <input
                type="date"
                value={tenggatBaru}
                onChange={(e) => setTenggatBaru(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={menyimpan}
            className="w-full py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            Buat Daftar Centang Tugas
          </button>
        </form>
      )}

      {tugasTerfilter.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Belum ada tugas untuk <strong>{mapelAktif}</strong> di Semester{" "}
          {semester}.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {tugasTerfilter.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTugasIdAktif(t.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                  t.id === tugasIdAktif
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                {t.judul}
              </button>
            ))}
          </div>

          {tugasAktif && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-sm text-slate-800">
                    {tugasAktif.judul}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Diberikan: {tugasAktif.tanggal}
                    {tugasAktif.tenggat ? ` • Tenggat: ${tugasAktif.tenggat}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleHapusTugas}
                  className="text-xs text-red-600 hover:underline shrink-0"
                >
                  Hapus
                </button>
              </div>

              {/* Progres Bar Sederhana */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-emerald-50 border border-emerald-100 rounded-lg py-1.5">
                    <div className="text-base font-bold text-emerald-700">
                      {ringkasan.sudah}
                    </div>
                    <div className="text-[10px] text-emerald-800">Sudah</div>
                  </div>
                  <div className="bg-amber-50 border border-amber-100 rounded-lg py-1.5">
                    <div className="text-base font-bold text-amber-700">
                      {ringkasan.belum}
                    </div>
                    <div className="text-[10px] text-amber-800">Belum</div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                    <div className="text-base font-bold text-slate-800">
                      {ringkasan.persen}%
                    </div>
                    <div className="text-[10px] text-slate-600">Tuntas</div>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${ringkasan.persen}%` }}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => aturSemua(true)}
                  className="px-2.5 py-1 text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg"
                >
                  Centang Semua Sudah
                </button>
                <button
                  type="button"
                  onClick={() => aturSemua(false)}
                  className="px-2.5 py-1 text-[11px] font-medium bg-slate-50 text-slate-600 border border-slate-200 rounded-lg"
                >
                  Reset Belum
                </button>
              </div>

              {daftarUrut.length === 0 ? (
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
                    {daftarUrut.map((s, idx) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => toggleCentang(s.id)}
                          className="w-full py-2.5 flex items-center justify-between gap-2 text-left"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-md border flex items-center justify-center text-xs font-bold transition ${
                                s.selesai
                                  ? "bg-emerald-600 border-emerald-600 text-white"
                                  : "bg-white border-slate-300 text-transparent"
                              }`}
                            >
                              ✓
                            </span>
                            <span
                              className={`text-sm ${
                                s.selesai
                                  ? "text-slate-800 font-medium"
                                  : "text-slate-600"
                              }`}
                            >
                              <span className="text-slate-400 mr-1.5">
                                {idx + 1}.
                              </span>
                              {s.nama}
                              {s.diarsipkan && (
                                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                  Arsip
                                </span>
                              )}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              s.selesai
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {s.selesai ? "Sudah" : "Belum"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={handleSimpanChecklist}
                    disabled={menyimpan}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm disabled:opacity-50"
                  >
                    {menyimpan ? "Menyimpan..." : "Simpan Status Tugas"}
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
