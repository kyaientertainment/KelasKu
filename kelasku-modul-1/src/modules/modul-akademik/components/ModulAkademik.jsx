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
  ambilTugasKelas,
  getSemesterDariTanggal,
  getTanggalHariIni,
} from "../services/akademikService";
import TabBukuNilai from "./TabBukuNilai";
import TabJurnalMengajar from "./TabJurnalMengajar";
import TabPelacakTugas from "./TabPelacakTugas";
import { ambilTpKelas } from "@/modules/modul-kurikulum/services/kurikulumService";

export default function ModulAkademik({
  user,
  profil,
  daftarMapel = [],
  onBukaKelasSiswa,
  onBukaKurikulum,
  konteksAwal,
}) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taAktif, setTaAktif] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasAktif, setKelasAktif] = useState(null);
  const [targetKelasId, setTargetKelasId] = useState(
    konteksAwal?.kelasId || ""
  );

  const [semester, setSemester] = useState(
    getSemesterDariTanggal(getTanggalHariIni())
  );
  const [mapelAktif, setMapelAktif] = useState(
    konteksAwal?.mapel || daftarMapel[0] || "Matematika"
  );
  const [inputMapelCustom, setInputMapelCustom] = useState("");
  const [tampilMapelCustom, setTampilMapelCustom] = useState(false);

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [pengaturanList, setPengaturanList] = useState([]);
  const [semuaAsesmen, setSemuaAsesmen] = useState([]);
  const [semuaJurnal, setSemuaJurnal] = useState([]);
  const [semuaTugas, setSemuaTugas] = useState([]);
  const [semuaTp, setSemuaTp] = useState([]);
  const [memuat, setMemuat] = useState(true);

  const [subTab, setSubTab] = useState(konteksAwal?.subTab || "nilai"); // "nilai" | "jurnal" | "tugas"
  const [pesan, setPesan] = useState(null);

  // Tangkap pintasan dari Dashboard (kelasId, mapel, subTab)
  useEffect(() => {
    if (!konteksAwal) return;
    if (konteksAwal.subTab) setSubTab(konteksAwal.subTab);
    if (konteksAwal.mapel) setMapelAktif(konteksAwal.mapel);
    if (konteksAwal.kelasId) setTargetKelasId(konteksAwal.kelasId);
  }, [konteksAwal]);

  // 1. Muat Tahun Ajaran
  useEffect(() => {
    async function muatAwal() {
      setMemuat(true);
      try {
        const ta = await ambilTahunAjaran(user.uid);
        setDaftarTA(ta);
        const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
        if (aktif) setTaAktif(aktif.id);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat tahun ajaran: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatAwal();
  }, [user.uid]);

  // 2. Muat Kelas saat TA berubah
  useEffect(() => {
    if (!taAktif) {
      setDaftarKelas([]);
      setKelasAktif(null);
      return;
    }
    async function muatKelas() {
      const k = await ambilKelas(user.uid, taAktif);
      setDaftarKelas(k);
      if (targetKelasId) {
        const ketemu = k.find((item) => item.id === targetKelasId);
        if (ketemu) {
          setKelasAktif(ketemu);
          setTargetKelasId("");
          return;
        }
      }
      setKelasAktif((prev) =>
        prev && k.some((item) => item.id === prev.id) ? prev : k[0] || null
      );
    }
    muatKelas();
  }, [user.uid, taAktif, targetKelasId]);

  // 3. Muat siswa, pengaturan bobot, asesmen, jurnal, dan tugas saat Kelas berubah
  useEffect(() => {
    if (!kelasAktif) {
      setSemuaSiswa([]);
      setPengaturanList([]);
      setSemuaAsesmen([]);
      setSemuaJurnal([]);
      setSemuaTugas([]);
      setSemuaTp([]);
      return;
    }
    async function muatData() {
      setMemuat(true);
      try {
        const [siswa, pengaturan, asesmen, jurnal, tugas, tpList] =
          await Promise.all([
            ambilSemuaSiswaKelas(user.uid, kelasAktif.id),
            ambilPengaturanNilaiKelas(user.uid, kelasAktif.id),
            ambilAsesmenKelas(user.uid, kelasAktif.id),
            ambilJurnalKelas(user.uid, kelasAktif.id),
            ambilTugasKelas(user.uid, kelasAktif.id),
            ambilTpKelas(user.uid, kelasAktif.id).catch(() => []),
          ]);
        setSemuaSiswa(siswa);
        setPengaturanList(pengaturan);
        setSemuaAsesmen(asesmen);
        setSemuaJurnal(jurnal);
        setSemuaTugas(tugas);
        setSemuaTp(tpList);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat data akademik: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatData();
  }, [user.uid, kelasAktif]);

  const siswaAktif = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );

  const namaTA = useMemo(
    () => daftarTA.find((ta) => ta.id === taAktif)?.nama || "-",
    [daftarTA, taAktif]
  );

  // Gabungkan daftar mapel global + mapel kustom yang pernah dipakai guru
  const opsiMapel = useMemo(() => {
    const dasar =
      daftarMapel && daftarMapel.length > 0 ? daftarMapel : DAFTAR_MAPEL_BAWAAN;
    const setMapel = new Set(dasar);
    pengaturanList.forEach((p) => p.mapel && setMapel.add(p.mapel));
    semuaAsesmen.forEach((a) => a.mapel && setMapel.add(a.mapel));
    semuaJurnal.forEach((j) => j.mapel && setMapel.add(j.mapel));
    semuaTugas.forEach((t) => t.mapel && setMapel.add(t.mapel));
    if (mapelAktif) setMapel.add(mapelAktif);
    return Array.from(setMapel);
  }, [
    daftarMapel,
    pengaturanList,
    semuaAsesmen,
    semuaJurnal,
    semuaTugas,
    mapelAktif,
  ]);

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
            Penilaian & Jurnal Mengajar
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
                + Buat Kelas di Tab Kelas & Siswa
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
                  <form
                    onSubmit={handleTambahMapelCustom}
                    className="flex gap-1.5"
                  >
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

      {/* Navigasi 3 Sub-Fitur Modul 3 */}
      {kelasAktif && (
        <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            onClick={() => {
              setSubTab("nilai");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "nilai"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Buku Nilai
          </button>
          <button
            onClick={() => {
              setSubTab("jurnal");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "jurnal"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Jurnal Harian
          </button>
          <button
            onClick={() => {
              setSubTab("tugas");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "tugas"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Tugas / PR
          </button>
        </div>
      )}

      {kelasAktif && memuat ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Memuat data akademik...
        </div>
      ) : (
        kelasAktif && (
          <>
            {subTab === "nilai" && (
              <TabBukuNilai
                uid={user.uid}
                profil={profil}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                namaTA={namaTA}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaSiswa={semuaSiswa}
                siswaAktif={siswaAktif}
                semuaAsesmen={semuaAsesmen}
                setSemuaAsesmen={setSemuaAsesmen}
                pengaturanList={pengaturanList}
                setPengaturanList={setPengaturanList}
                daftarTp={semuaTp}
                onBukaKurikulum={onBukaKurikulum}
                onPesan={setPesan}
                onBukaKelasSiswa={onBukaKelasSiswa}
              />
            )}

            {subTab === "jurnal" && (
              <TabJurnalMengajar
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaJurnal={semuaJurnal}
                setSemuaJurnal={setSemuaJurnal}
                onPesan={setPesan}
              />
            )}

            {subTab === "tugas" && (
              <TabPelacakTugas
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                siswaAktif={siswaAktif}
                semuaTugas={semuaTugas}
                setSemuaTugas={setSemuaTugas}
                onPesan={setPesan}
                onBukaKelasSiswa={onBukaKelasSiswa}
              />
            )}
          </>
        )
      )}
    </main>
  );
}"use client";
import { useEffect, useMemo, useState } from "react";
import {
  DAFTAR_MAPEL_BAWAAN,
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
  ambilPengaturanNilaiKelas,
  ambilAsesmenKelas,
  ambilJurnalKelas,
  ambilTugasKelas,
  getSemesterDariTanggal,
  getTanggalHariIni,
} from "../services/akademikService";
import TabBukuNilai from "./TabBukuNilai";
import TabJurnalMengajar from "./TabJurnalMengajar";
import TabPelacakTugas from "./TabPelacakTugas";
import { ambilTpKelas } from "@/modules/modul-kurikulum/services/kurikulumService";

export default function ModulAkademik({
  user,
  daftarMapel = [],
  onBukaKelasSiswa,
  onBukaKurikulum,
  konteksAwal,
}) {
  const [daftarTA, setDaftarTA] = useState([]);
  const [taAktif, setTaAktif] = useState("");
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [kelasAktif, setKelasAktif] = useState(null);
  const [targetKelasId, setTargetKelasId] = useState(
    konteksAwal?.kelasId || ""
  );

  const [semester, setSemester] = useState(
    getSemesterDariTanggal(getTanggalHariIni())
  );
  const [mapelAktif, setMapelAktif] = useState(
    konteksAwal?.mapel || daftarMapel[0] || "Matematika"
  );
  const [inputMapelCustom, setInputMapelCustom] = useState("");
  const [tampilMapelCustom, setTampilMapelCustom] = useState(false);

  const [semuaSiswa, setSemuaSiswa] = useState([]);
  const [pengaturanList, setPengaturanList] = useState([]);
  const [semuaAsesmen, setSemuaAsesmen] = useState([]);
  const [semuaJurnal, setSemuaJurnal] = useState([]);
  const [semuaTugas, setSemuaTugas] = useState([]);
  const [semuaTp, setSemuaTp] = useState([]);
  const [memuat, setMemuat] = useState(true);

  const [subTab, setSubTab] = useState(konteksAwal?.subTab || "nilai"); // "nilai" | "jurnal" | "tugas"
  const [pesan, setPesan] = useState(null);

  // Tangkap pintasan dari Dashboard (kelasId, mapel, subTab)
  useEffect(() => {
    if (!konteksAwal) return;
    if (konteksAwal.subTab) setSubTab(konteksAwal.subTab);
    if (konteksAwal.mapel) setMapelAktif(konteksAwal.mapel);
    if (konteksAwal.kelasId) setTargetKelasId(konteksAwal.kelasId);
  }, [konteksAwal]);

  // 1. Muat Tahun Ajaran
  useEffect(() => {
    async function muatAwal() {
      setMemuat(true);
      try {
        const ta = await ambilTahunAjaran(user.uid);
        setDaftarTA(ta);
        const aktif = ta.find((item) => !item.diarsipkan) || ta[0];
        if (aktif) setTaAktif(aktif.id);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat tahun ajaran: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatAwal();
  }, [user.uid]);

  // 2. Muat Kelas saat TA berubah
  useEffect(() => {
    if (!taAktif) {
      setDaftarKelas([]);
      setKelasAktif(null);
      return;
    }
    async function muatKelas() {
      const k = await ambilKelas(user.uid, taAktif);
      setDaftarKelas(k);
      if (targetKelasId) {
        const ketemu = k.find((item) => item.id === targetKelasId);
        if (ketemu) {
          setKelasAktif(ketemu);
          setTargetKelasId("");
          return;
        }
      }
      setKelasAktif((prev) =>
        prev && k.some((item) => item.id === prev.id) ? prev : k[0] || null
      );
    }
    muatKelas();
  }, [user.uid, taAktif, targetKelasId]);

  // 3. Muat siswa, pengaturan bobot, asesmen, jurnal, dan tugas saat Kelas berubah
  useEffect(() => {
    if (!kelasAktif) {
      setSemuaSiswa([]);
      setPengaturanList([]);
      setSemuaAsesmen([]);
      setSemuaJurnal([]);
      setSemuaTugas([]);
      setSemuaTp([]);
      return;
    }
    async function muatData() {
      setMemuat(true);
      try {
        const [siswa, pengaturan, asesmen, jurnal, tugas, tpList] =
          await Promise.all([
            ambilSemuaSiswaKelas(user.uid, kelasAktif.id),
            ambilPengaturanNilaiKelas(user.uid, kelasAktif.id),
            ambilAsesmenKelas(user.uid, kelasAktif.id),
            ambilJurnalKelas(user.uid, kelasAktif.id),
            ambilTugasKelas(user.uid, kelasAktif.id),
            ambilTpKelas(user.uid, kelasAktif.id).catch(() => []),
          ]);
        setSemuaSiswa(siswa);
        setPengaturanList(pengaturan);
        setSemuaAsesmen(asesmen);
        setSemuaJurnal(jurnal);
        setSemuaTugas(tugas);
        setSemuaTp(tpList);
      } catch (err) {
        setPesan({
          tipe: "error",
          teks: `Gagal memuat data akademik: ${err.message}`,
        });
      } finally {
        setMemuat(false);
      }
    }
    muatData();
  }, [user.uid, kelasAktif]);

  const siswaAktif = useMemo(
    () => semuaSiswa.filter((s) => !s.diarsipkan),
    [semuaSiswa]
  );

  // Gabungkan daftar mapel global + mapel kustom yang pernah dipakai guru
  const opsiMapel = useMemo(() => {
    const dasar =
      daftarMapel && daftarMapel.length > 0 ? daftarMapel : DAFTAR_MAPEL_BAWAAN;
    const setMapel = new Set(dasar);
    pengaturanList.forEach((p) => p.mapel && setMapel.add(p.mapel));
    semuaAsesmen.forEach((a) => a.mapel && setMapel.add(a.mapel));
    semuaJurnal.forEach((j) => j.mapel && setMapel.add(j.mapel));
    semuaTugas.forEach((t) => t.mapel && setMapel.add(t.mapel));
    if (mapelAktif) setMapel.add(mapelAktif);
    return Array.from(setMapel);
  }, [
    daftarMapel,
    pengaturanList,
    semuaAsesmen,
    semuaJurnal,
    semuaTugas,
    mapelAktif,
  ]);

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
            Penilaian & Jurnal Mengajar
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
                + Buat Kelas di Tab Kelas & Siswa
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
                  <form
                    onSubmit={handleTambahMapelCustom}
                    className="flex gap-1.5"
                  >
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

      {/* Navigasi 3 Sub-Fitur Modul 3 */}
      {kelasAktif && (
        <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            onClick={() => {
              setSubTab("nilai");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "nilai"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Buku Nilai
          </button>
          <button
            onClick={() => {
              setSubTab("jurnal");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "jurnal"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Jurnal Harian
          </button>
          <button
            onClick={() => {
              setSubTab("tugas");
              setPesan(null);
            }}
            className={`py-2 px-1 rounded-lg text-xs font-semibold transition ${
              subTab === "tugas"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Tugas / PR
          </button>
        </div>
      )}

      {kelasAktif && memuat ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Memuat data akademik...
        </div>
      ) : (
        kelasAktif && (
          <>
            {subTab === "nilai" && (
              <TabBukuNilai
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaSiswa={semuaSiswa}
                siswaAktif={siswaAktif}
                semuaAsesmen={semuaAsesmen}
                setSemuaAsesmen={setSemuaAsesmen}
                pengaturanList={pengaturanList}
                setPengaturanList={setPengaturanList}
                daftarTp={semuaTp}
                onBukaKurikulum={onBukaKurikulum}
                onPesan={setPesan}
                onBukaKelasSiswa={onBukaKelasSiswa}
              />
            )}

            {subTab === "jurnal" && (
              <TabJurnalMengajar
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                semuaJurnal={semuaJurnal}
                setSemuaJurnal={setSemuaJurnal}
                onPesan={setPesan}
              />
            )}

            {subTab === "tugas" && (
              <TabPelacakTugas
                uid={user.uid}
                kelasAktif={kelasAktif}
                taAktif={taAktif}
                semester={semester}
                mapelAktif={mapelAktif}
                siswaAktif={siswaAktif}
                semuaTugas={semuaTugas}
                setSemuaTugas={setSemuaTugas}
                onPesan={setPesan}
                onBukaKelasSiswa={onBukaKelasSiswa}
              />
            )}
          </>
        )
      )}
    </main>
  );
}
