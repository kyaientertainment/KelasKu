"use client";
import { useEffect, useMemo, useState } from "react";
import {
  DAFTAR_MAPEL_BAWAAN,
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
  ambilPengaturanNilaiKelas,
  ambilAsesmenKelas,
  ambilJurnalKelas,
  ambilTpKelas,
  ambilRemedialKelas,
  ambilTargetKurikulumKelas,
  ambilMateriKelas,
  getSemesterDariTanggal,
  getTanggalHariIni,
} from "../services/kurikulumService";
import TabBankTp from "./TabBankTp";
import TabRemedialPengayaan from "./TabRemedialPengayaan";
import TabProgresKurikulum from "./TabProgresKurikulum";
import TabLaciMateri from "./TabLaciMateri";

export default function ModulKurikulum({
  user,
  onBukaKelasSiswa,
  onBukaAkademik,
}) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taAktif, setTaAktif] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasAktif, setKelasAktif] = useState(null);

  const [semester, setSemester] = useState(
    getSemesterDariTanggal(getTanggalHariIni())
  );
  const [mapelAktif, setMapelAktif] = useState("Matematika");
  const [inputMapelCustom, setInputMapelCustom] = useState("");
  const [tampilMapelCustom, setTampilMapelCustom] = useState(false);

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [pengaturanList, setPengaturanList] = useState([]);
  const [semuaAsesmen, setSemuaAsesmen] = useState([]);
  const [semuaJurnal, setSemuaJurnal] = useState([]);
  const [semuaTp, setSemuaTp] = useState([]);
  const [semuaRemedial, setSemuaRemedial] = useState([]);
  const [semuaTarget, setSemuaTarget] = useState([]);
  const [semuaMateri, setSemuaMateri] = useState([]);
  const [memuat, setMemuat] = useState(true);

  const [subTab, setSubTab] = useState("tp"); // "tp" | "remedial" | "progres" | "materi"
  const [pesan, setPesan] = useState(null);

  useEffect(() => {
    async function muatAwal() {
      setMemuat(true);
      try {
        const ta = await ambilTahunAjaran(user.uid);
        setDaftarTA(ta);
        const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
        if (aktif) setTaAktif(aktif.id);
      } catch (err) {
        setPesan({ tipe: "error", teks: `Gagal memuat tahun ajaran: ${err.message}` });
      } finally {
        setMemuat(false);
      }
    }
    muatAwal();
  }, [user.uid]);

  useEffect(() => {
    if (!taAktif) {
      setDaftarKelas([]);
      setKelasAktif(null);
      return;
    }
    async function muatKelas() {
      const k = await ambilKelas(user.uid, taAktif);
      setDaftarKelas(k);
      setKelasAktif(k[0] || null);
    }
    muatKelas();
  }, [user.uid, taAktif]);

  useEffect(() => {
    if (!kelasAktif) {
      setSemuaSiswa([]);
      setPengaturanList([]);
      setSemuaAsesmen([]);
      setSemuaJurnal([]);
      setSemuaTp([]);
      setSemuaRemedial([]);
      setSemuaTarget([]);
      setSemuaMateri([]);
      return;
    }
    async function muatData() {
      setMemuat(true);
      try {
        const [
          siswa,
          pengaturan,
          asesmen,
          jurnal,
          tp,
          remedial,
          target,
          materi,
        ] = await Promise.all([
          ambilSemuaSiswaKelas(user.uid, kelasAktif.id),
          ambilPengaturanNilaiKelas(user.uid, kelasAktif.id),
          ambilAsesmenKelas(user.uid, kelasAktif.id),
          ambilJurnalKelas(user.uid, kelasAktif.id),
          ambilTpKelas(user.uid, kelasAktif.id),
          ambilRemedialKelas(user.uid, kelasAktif.id),
          ambilTargetKurikulumKelas(user.uid, kelasAktif.id),
          ambilMateriKelas(user.uid, kelasAktif.id),
        ]);
        setSemuaSiswa(siswa);
        setPengaturanList(pengaturan);
        setSemuaAsesmen(asesmen);
        setSemuaJurnal(jurnal);
        setSemuaTp(tp);
        setSemuaRemedial(remedial);
        setSemuaTarget(target);
        setSemuaMateri(materi);
      } catch (err) {
        setPesan({ tipe: "error", teks: `Gagal memuat data kurikulum: ${err.message}` });
      } finally {
        setMemuat(false);
      }
    }
    muatData();
  }, [user.uid, kelasAktif]);

  const opsiMapel = useMemo(() => {
    const setMapel = new Set(DAFTAR_MAPEL_BAWAAN);
    pengaturanList.forEach((p) => p.mapel && setMapel.add(p.mapel));
    semuaAsesmen.forEach((a) => a.mapel && setMapel.add(a.mapel));
    semuaJurnal.forEach((j) => j.mapel && setMapel.add(j.mapel));
    semuaTp.forEach((t) => t.mapel && setMapel.add(t.mapel));
    semuaMateri.forEach((m) => m.mapel && setMapel.add(m.mapel));
    if (mapelAktif) setMapel.add(mapelAktif);
    return Array.from(setMapel);
  }, [pengaturanList, semuaAsesmen, semuaJurnal, semuaTp, semuaMateri, mapelAktif]);

  function handleTambahMapelCustom(e) {
    e.preventDefault();
    const bersih = inputMapelCustom.trim();
    if (!bersih) return;
    setMapelAktif(bersih);
    setInputMapelCustom("");
    setTampilMapelCustom(false);
  }

  return (
    <main className="max-w-3xl mx-auto p-4 space-y-4 pb-20">
      {pesan && (
        <div
          className={`p-3 rounded-xl text-sm border flex justify-between gap-2 ${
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

      {/* Pemilih Tahun Ajaran, Kelas, Semester, & Mapel */}
      <section className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-800">
            Perangkat Ajar & Kurikulum Merdeka
          </h2>
          {daftarTA.length > 0 && (
            <select
              value={taAktif}
              onChange={(e) => setTaAktif(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-800 bg-white"
            >
              {daftarTA.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  TA {ta.nama} {ta.diarsipkan ? "(Arsip)" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {daftarKelas.length === 0 ? (
          <div className="text-sm text-slate-500 space-y-2">
            <p>Belum ada kelas di Tahun Ajaran ini.</p>
            {onBukaKelasSiswa && (
              <button
                onClick={onBukaKelasSiswa}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium"
              >
                + Buat Kelas di Menu Kelas & Siswa
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {daftarKelas.map((k) => (
                <button
                  key={k.id}
                  onClick={() => {
                    setKelasAktif(k);
                    setPesan(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                    kelasAktif?.id === k.id
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}
                >
                  {k.nama}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                >
                  <option value={1}>Semester 1 (Ganjil • Jul–Des)</option>
                  <option value={2}>Semester 2 (Genap • Jan–Jun)</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-slate-500">
                    Mata Pelajaran
                  </label>
                  <button
                    type="button"
                    onClick={() => setTampilMapelCustom(!tampilMapelCustom)}
                    className="text-[11px] text-emerald-700 font-semibold hover:underline"
                  >
                    {tampilMapelCustom ? "Batal" : "+ Mapel lain"}
                  </button>
                </div>
                {tampilMapelCustom ? (
                  <form onSubmit={handleTambahMapelCustom} className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Nama mapel..."
                      value={inputMapelCustom}
                      onChange={(e) => setInputMapelCustom(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900"
                    />
                    <button className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium">
                      Pilih
                    </button>
                  </form>
                ) : (
                  <select
                    value={mapelAktif}
                    onChange={(e) => setMapelAktif(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white"
                  >
                    {opsiMapel.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Navigasi 4 Sub-Fitur Modul 4 */}
      {kelasAktif && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            onClick={() => {
              setSubTab("tp");
              setPesan(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
              subTab === "tp"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Bank TP / ATP
          </button>
          <button
            onClick={() => {
              setSubTab("remedial");
              setPesan(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
              subTab === "remedial"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Remedial & Pengayaan
          </button>
          <button
            onClick={() => {
              setSubTab("progres");
              setPesan(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
              subTab === "progres"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Progres Kurikulum
          </button>
          <button
            onClick={() => {
              setSubTab("materi");
              setPesan(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
              subTab === "materi"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Laci Materi
          </button>
        </div>
      )}

      {kelasAktif && memuat ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Memuat data kurikulum...
        </div>
      ) : (
        kelasAktif && (
          <>
            {subTab === "tp" && (
              <TabBankTp
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaTp={semuaTp}
                setSemuaTp={setSemuaTp}
                onPesan={setPesan}
                onBukaAkademik={onBukaAkademik}
              />
            )}

            {subTab === "remedial" && (
              <TabRemedialPengayaan
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaSiswa={semuaSiswa}
                semuaAsesmen={semuaAsesmen}
                pengaturanList={pengaturanList}
                semuaRemedial={semuaRemedial}
                setSemuaRemedial={setSemuaRemedial}
                onPesan={setPesan}
                onBukaAkademik={onBukaAkademik}
              />
            )}

            {subTab === "progres" && (
              <TabProgresKurikulum
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                opsiMapel={opsiMapel}
                semuaJurnal={semuaJurnal}
                semuaTp={semuaTp}
                semuaTarget={semuaTarget}
                setSemuaTarget={setSemuaTarget}
                onPesan={setPesan}
                onBukaAkademik={onBukaAkademik}
              />
            )}

            {subTab === "materi" && (
              <TabLaciMateri
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaMateri={semuaMateri}
                setSemuaMateri={setSemuaMateri}
                onPesan={setPesan}
              />
            )}
          </>
        )
      )}
    </main>
  );
}
