"use client";
import { useEffect, useMemo, useState } from "react";
import {
  BOBOT_BAWAAN,
  KKTP_BAWAAN,
  slugMapel,
  hitungRekapNilaiAkhir,
  simpanRemedialMapel,
} from "../services/kurikulumService";

export default function TabRemedialPengayaan({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  semuaSiswa,
  semuaAsesmen,
  pengaturanList,
  semuaRemedial,
  setSemuaRemedial,
  onPesan,
  onBukaAkademik,
}) {
  const [filterJenis, setFilterJenis] = useState("remedial"); // "remedial" | "pengayaan"
  const [draftCatatan, setDraftCatatan] = useState({});
  const [menyimpan, setMenyimpan] = useState(false);

  // Ambil bobot & KKTP aktif dari Modul 3
  const pengaturanAktif = useMemo(() => {
    const idTarget = `${kelasAktif.id}_${slugMapel(mapelAktif)}`;
    return (
      pengaturanList.find((p) => p.id === idTarget) || {
        kktp: KKTP_BAWAAN,
        bobot: { ...BOBOT_BAWAAN },
      }
    );
  }, [pengaturanList, kelasAktif.id, mapelAktif]);

  const kktpAktif = Number(pengaturanAktif.kktp) || KKTP_BAWAAN;

  // Hitung nilai akhir otomatis dari Modul 3
  const asesmenMapel = useMemo(
    () =>
      semuaAsesmen.filter(
        (a) =>
          (a.mapel || "").toLowerCase() === mapelAktif.toLowerCase() &&
          Number(a.semester) === Number(semester)
      ),
    [semuaAsesmen, mapelAktif, semester]
  );

  const rekapNilai = useMemo(
    () =>
      hitungRekapNilaiAkhir({
        daftarSiswaSemua: semuaSiswa,
        daftarAsesmen: asesmenMapel,
        bobot: pengaturanAktif.bobot || BOBOT_BAWAAN,
        kktp: kktpAktif,
      }),
    [semuaSiswa, asesmenMapel, pengaturanAktif, kktpAktif]
  );

  const siswaRemedial = useMemo(
    () => rekapNilai.baris.filter((b) => b.status === "remedial"),
    [rekapNilai]
  );

  const siswaPengayaan = useMemo(
    () => rekapNilai.baris.filter((b) => b.status === "tuntas"),
    [rekapNilai]
  );

  const docIdTarget = `${kelasAktif.id}_${slugMapel(mapelAktif)}_s${Number(semester) || 1}`;
  const dokumenTersimpan = useMemo(
    () => semuaRemedial.find((r) => r.id === docIdTarget) || null,
    [semuaRemedial, docIdTarget]
  );

  // Sinkronkan draft saat dokumen / mapel / semester berubah
  useEffect(() => {
    const tersimpan = dokumenTersimpan?.catatanSiswa || {};
    const draft = {};
    rekapNilai.baris.forEach((b) => {
      const lama = tersimpan[b.id] || {};
      draft[b.id] = {
        nama: b.nama,
        jadwal: lama.jadwal || "",
        nilaiAwal: b.nilaiAkhir,
        nilaiAkhir:
          lama.nilaiAkhir === undefined || lama.nilaiAkhir === null
            ? ""
            : String(lama.nilaiAkhir),
        catatan: lama.catatan || "",
      };
    });
    setDraftCatatan(draft);
  }, [dokumenTersimpan, rekapNilai.baris]);

  function ubahField(siswaId, field, value) {
    if (field === "nilaiAkhir" && value !== "") {
      const angka = Number(value);
      if (angka < 0 || angka > 100) return;
    }
    setDraftCatatan((prev) => ({
      ...prev,
      [siswaId]: {
        ...(prev[siswaId] || {}),
        [field]: value,
      },
    }));
  }

  async function handleSimpanSemua() {
    setMenyimpan(true);
    try {
      const bersih = {};
      Object.entries(draftCatatan).forEach(([sid, val]) => {
        if (val.jadwal || val.nilaiAkhir !== "" || (val.catatan || "").trim()) {
          bersih[sid] = {
            nama: val.nama || "Siswa",
            jadwal: val.jadwal || "",
            nilaiAwal: val.nilaiAwal ?? null,
            nilaiAkhir: val.nilaiAkhir === "" ? "" : Number(val.nilaiAkhir),
            catatan: (val.catatan || "").trim(),
          };
        }
      });

      const hasil = await simpanRemedialMapel(uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        catatanSiswa: bersih,
      });

      setSemuaRemedial((prev) => {
        const sisa = prev.filter((r) => r.id !== hasil.payload.id);
        return [...sisa, hasil.payload];
      });

      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Catatan remedial & pengayaan tersimpan offline."
          : `Data Remedial & Pengayaan (${mapelAktif}) berhasil disimpan (hemat kuota: 1 catatan).`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  const daftarTampil =
    filterJenis === "remedial" ? siswaRemedial : siswaPengayaan;

  const jumlahSelesaiRemedial = siswaRemedial.filter((s) => {
    const na = draftCatatan[s.id]?.nilaiAkhir;
    return na !== "" && na !== undefined && Number(na) >= kktpAktif;
  }).length;

  return (
    <section className="space-y-4">
      {/* Ringkasan Otomatis */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              Pelacak Remedial & Pengayaan • {mapelAktif}
            </h3>
            <p className="text-[11px] text-slate-500">
              Disaring otomatis dari Buku Nilai (Modul 3) dengan batas KKTP/KKM{" "}
              <strong className="text-emerald-700">{kktpAktif}</strong>.
            </p>
          </div>
          {onBukaAkademik && (
            <button
              type="button"
              onClick={onBukaAkademik}
              className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium"
            >
              Ubah Nilai / KKTP
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-red-50 border border-red-200 rounded-lg p-2">
            <div className="text-lg font-bold text-red-700">
              {siswaRemedial.length}
            </div>
            <div className="text-[11px] text-red-800">Perlu Remedial</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2">
            <div className="text-lg font-bold text-emerald-700">
              {jumlahSelesaiRemedial}
            </div>
            <div className="text-[11px] text-emerald-800">Tuntas Remedial</div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
            <div className="text-lg font-bold text-blue-700">
              {siswaPengayaan.length}
            </div>
            <div className="text-[11px] text-blue-800">Siap Pengayaan</div>
          </div>
        </div>

        {/* Filter Tab Remedial vs Pengayaan */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setFilterJenis("remedial")}
            className={`py-1.5 rounded-md text-xs font-semibold ${
              filterJenis === "remedial"
                ? "bg-white text-red-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Daftar Remedial ({siswaRemedial.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterJenis("pengayaan")}
            className={`py-1.5 rounded-md text-xs font-semibold ${
              filterJenis === "pengayaan"
                ? "bg-white text-blue-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Daftar Pengayaan ({siswaPengayaan.length})
          </button>
        </div>

        {asesmenMapel.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-slate-500">
              Belum ada nilai di <strong>{mapelAktif}</strong> (Semester{" "}
              {semester}).
            </p>
            {onBukaAkademik && (
              <button
                type="button"
                onClick={onBukaAkademik}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold"
              >
                + Input Nilai di Modul 3 Dulu
              </button>
            )}
          </div>
        ) : daftarTampil.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            {filterJenis === "remedial"
              ? "Alhamdulillah, belum ada siswa dengan nilai di bawah KKTP pada mapel ini."
              : "Belum ada siswa yang masuk kategori tuntas (pengayaan) pada mapel ini."}
          </p>
        ) : (
          <>
            <ul className="space-y-3">
              {daftarTampil.map((s, idx) => {
                const d = draftCatatan[s.id] || {
                  jadwal: "",
                  nilaiAkhir: "",
                  catatan: "",
                };
                const naNum =
                  d.nilaiAkhir === "" || d.nilaiAkhir === undefined
                    ? null
                    : Number(d.nilaiAkhir);
                const sudahTuntasRem = naNum !== null && naNum >= kktpAktif;

                return (
                  <li
                    key={s.id}
                    className={`p-3 rounded-xl border space-y-2.5 ${
                      filterJenis === "remedial"
                        ? sudahTuntasRem
                          ? "bg-emerald-50/50 border-emerald-200"
                          : "bg-red-50/40 border-red-200"
                        : "bg-blue-50/30 border-blue-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-semibold text-sm text-slate-800">
                        <span className="text-slate-400 mr-1.5">{idx + 1}.</span>
                        {s.nama}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          Nilai Awal: <strong>{s.nilaiAkhir}</strong>
                        </span>
                        {filterJenis === "remedial" && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              sudahTuntasRem
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {sudahTuntasRem ? "Tuntas Remedial" : "Belum Tuntas"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Jadwal {filterJenis === "remedial" ? "Remedial" : "Pengayaan"}
                        </label>
                        <input
                          type="date"
                          value={d.jadwal || ""}
                          onChange={(e) =>
                            ubahField(s.id, "jadwal", e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          {filterJenis === "remedial"
                            ? "Nilai Akhir (Setelah Remedial)"
                            : "Nilai Pengayaan (opsional)"}
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="100"
                          step="any"
                          placeholder={`Target ≥ ${kktpAktif}`}
                          value={d.nilaiAkhir ?? ""}
                          onChange={(e) =>
                            ubahField(s.id, "nilaiAkhir", e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900 font-semibold"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder={
                        filterJenis === "remedial"
                          ? "Tindak lanjut (misal: Bimbingan ulang soal pecahan)"
                          : "Bentuk pengayaan (misal: Soal HOTS / tutor sebaya)"
                      }
                      value={d.catatan || ""}
                      onChange={(e) => ubahField(s.id, "catatan", e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-900"
                    />
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={handleSimpanSemua}
              disabled={menyimpan}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm disabled:opacity-50"
            >
              {menyimpan
                ? "Menyimpan..."
                : "Simpan Catatan Remedial & Pengayaan"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
