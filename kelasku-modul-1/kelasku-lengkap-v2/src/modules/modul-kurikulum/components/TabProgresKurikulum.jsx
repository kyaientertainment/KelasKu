"use client";
import { useEffect, useMemo, useState } from "react";
import {
  TARGET_PERTEMUAN_BAWAAN,
  slugMapel,
  simpanTargetKurikulum,
} from "../services/kurikulumService";

export default function TabProgresKurikulum({
  uid,
  kelasAktif,
  taAktif,
  semester,
  mapelAktif,
  opsiMapel,
  semuaJurnal,
  semuaTp,
  semuaTarget,
  setSemuaTarget,
  onPesan,
  onBukaAkademik,
}) {
  const docIdAktif = `${kelasAktif.id}_${slugMapel(mapelAktif)}_s${Number(semester) || 1}`;
  const targetObjAktif = useMemo(
    () => semuaTarget.find((t) => t.id === docIdAktif) || null,
    [semuaTarget, docIdAktif]
  );

  const [inputTarget, setInputTarget] = useState(TARGET_PERTEMUAN_BAWAAN);
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    setInputTarget(
      targetObjAktif?.targetPertemuan ?? TARGET_PERTEMUAN_BAWAAN
    );
  }, [targetObjAktif]);

  const jurnalSemester = useMemo(
    () => semuaJurnal.filter((j) => Number(j.semester) === Number(semester)),
    [semuaJurnal, semester]
  );

  const tpSemester = useMemo(
    () => semuaTp.filter((t) => Number(t.semester) === Number(semester)),
    [semuaTp, semester]
  );

  // Hitung progres mapel aktif
  const statistikMapelAktif = useMemo(() => {
    const terlaksana = jurnalSemester.filter(
      (j) => (j.mapel || "").toLowerCase() === mapelAktif.toLowerCase()
    ).length;
    const target = Math.max(1, Number(inputTarget) || TARGET_PERTEMUAN_BAWAAN);
    const persen = Math.min(100, Math.round((terlaksana / target) * 100));

    const tpMapel = tpSemester.filter(
      (t) => (t.mapel || "").toLowerCase() === mapelAktif.toLowerCase()
    );
    const tpTercapai = tpMapel.filter((t) => t.tercapai).length;
    const persenTp =
      tpMapel.length > 0 ? Math.round((tpTercapai / tpMapel.length) * 100) : 0;

    return {
      terlaksana,
      target,
      sisa: Math.max(0, target - terlaksana),
      persen,
      totalTp: tpMapel.length,
      tpTercapai,
      persenTp,
    };
  }, [jurnalSemester, tpSemester, mapelAktif, inputTarget]);

  // Ringkasan semua mapel yang punya jurnal, target, atau TP di semester ini
  const ringkasanSemuaMapel = useMemo(() => {
    const mapelTerpakai = new Set([mapelAktif]);
    jurnalSemester.forEach((j) => j.mapel && mapelTerpakai.add(j.mapel));
    tpSemester.forEach((t) => t.mapel && mapelTerpakai.add(t.mapel));
    semuaTarget
      .filter((t) => Number(t.semester) === Number(semester))
      .forEach((t) => t.mapel && mapelTerpakai.add(t.mapel));

    return Array.from(mapelTerpakai)
      .map((m) => {
        const terlaksana = jurnalSemester.filter(
          (j) => (j.mapel || "").toLowerCase() === m.toLowerCase()
        ).length;
        const idT = `${kelasAktif.id}_${slugMapel(m)}_s${Number(semester) || 1}`;
        const tObj = semuaTarget.find((t) => t.id === idT);
        const target = tObj?.targetPertemuan ?? TARGET_PERTEMUAN_BAWAAN;
        const persen = Math.min(100, Math.round((terlaksana / target) * 100));

        const tpM = tpSemester.filter(
          (t) => (t.mapel || "").toLowerCase() === m.toLowerCase()
        );
        const tpOk = tpM.filter((t) => t.tercapai).length;

        return {
          mapel: m,
          terlaksana,
          target,
          persen,
          tpOk,
          tpTotal: tpM.length,
        };
      })
      .sort((a, b) => a.mapel.localeCompare(b.mapel));
  }, [jurnalSemester, tpSemester, semuaTarget, semester, kelasAktif.id, mapelAktif]);

  async function handleSimpanTarget(e) {
    e.preventDefault();
    setMenyimpan(true);
    try {
      const hasil = await simpanTargetKurikulum(uid, {
        kelasId: kelasAktif.id,
        tahunAjaranId: taAktif,
        semester,
        mapel: mapelAktif,
        targetPertemuan: Number(inputTarget) || TARGET_PERTEMUAN_BAWAAN,
      });

      setSemuaTarget((prev) => {
        const sisa = prev.filter((t) => t.id !== hasil.payload.id);
        return [...sisa, hasil.payload];
      });

      onPesan({
        tipe: hasil.offline ? "info" : "sukses",
        teks: hasil.offline
          ? "Target pertemuan disimpan offline."
          : `Target pertemuan ${mapelAktif} (Semester ${semester}) diatur ke ${hasil.payload.targetPertemuan} pertemuan.`,
      });
    } catch (err) {
      onPesan({ tipe: "error", teks: `Gagal menyimpan target: ${err.message}` });
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <section className="space-y-4">
      {/* Kartu Utama Progres Mapel Aktif */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-slate-800 text-sm">
              Progres Target Kurikulum • {mapelAktif}
            </h3>
            <p className="text-[11px] text-slate-500">
              Dihitung otomatis dari catatan <strong>Jurnal Mengajar</strong> (Modul 3) Semester {semester}.
            </p>
          </div>
          {onBukaAkademik && (
            <button
              type="button"
              onClick={onBukaAkademik}
              className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold"
            >
              + Isi Jurnal Mengajar
            </button>
          )}
        </div>

        {/* Pengaturan Target Pertemuan */}
        <form
          onSubmit={handleSimpanTarget}
          className="flex flex-wrap items-end gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
        >
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Target Pertemuan 1 Semester ({mapelAktif})
            </label>
            <input
              type="number"
              min="1"
              max="200"
              value={inputTarget}
              onChange={(e) => setInputTarget(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={menyimpan}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            {menyimpan ? "Menyimpan..." : "Simpan Target"}
          </button>
        </form>

        {/* Visualisasi Progress Pertemuan */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Keterlaksanaan Pertemuan
            </span>
            <span className="font-bold text-emerald-700">
              {statistikMapelAktif.terlaksana} / {statistikMapelAktif.target} pertemuan (
              {statistikMapelAktif.persen}%)
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                statistikMapelAktif.persen >= 80
                  ? "bg-emerald-600"
                  : statistikMapelAktif.persen >= 40
                  ? "bg-blue-500"
                  : "bg-amber-500"
              }`}
              style={{ width: `${statistikMapelAktif.persen}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="bg-emerald-50 border border-emerald-100 rounded-lg py-2">
              <div className="text-base font-bold text-emerald-700">
                {statistikMapelAktif.terlaksana}
              </div>
              <div className="text-[10px] text-emerald-800">Terlaksana</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg py-2">
              <div className="text-base font-bold text-slate-700">
                {statistikMapelAktif.sisa}
              </div>
              <div className="text-[10px] text-slate-600">Sisa Target</div>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-lg py-2">
              <div className="text-base font-bold text-blue-700">
                {statistikMapelAktif.tpTercapai}/{statistikMapelAktif.totalTp}
              </div>
              <div className="text-[10px] text-blue-800">TP Tercapai</div>
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan Lintas Mapel */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-slate-800 text-sm">
          Ringkasan Progres Semua Mapel (Semester {semester})
        </h3>
        <div className="space-y-2.5">
          {ringkasanSemuaMapel.map((item) => (
            <div
              key={item.mapel}
              className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  {item.mapel}
                </span>
                <span className="text-slate-600">
                  <strong>{item.terlaksana}</strong>/{item.target} pertemuan (
                  <strong>{item.persen}%</strong>)
                  {item.tpTotal > 0
                    ? ` • TP ${item.tpOk}/${item.tpTotal}`
                    : ""}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${item.persen}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
