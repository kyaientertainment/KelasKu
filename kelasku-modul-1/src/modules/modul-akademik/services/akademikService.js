import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";

export {
  getTanggalHariIni,
  getBulanDariTanggal,
  getSemesterDariTanggal,
  formatTanggalIndonesia,
  formatBulanIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

export const KATEGORI_NILAI = ["Formatif", "Sumatif", "STS", "SAS"];

export const DAFTAR_MAPEL_BAWAAN = [
  "Matematika",
  "Bahasa Indonesia",
  "IPAS",
  "Pendidikan Pancasila",
  "Al-Qur'an Hadis",
  "Akidah Akhlak",
  "Fiqih",
  "SKI",
  "Bahasa Arab",
  "Bahasa Inggris",
  "PJOK",
  "Seni Budaya",
  "Bahasa Jawa",
];

export const BOBOT_BAWAAN = {
  Formatif: 20,
  Sumatif: 30,
  STS: 25,
  SAS: 25,
};

export const KKTP_BAWAAN = 75;

// Membuat ID aman dari nama mapel (hindari spasi/simbol di path Firestore)
export function slugMapel(mapel) {
  return String(mapel || "umum")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "umum";
}

// Helper tulis dengan dukungan mode offline / sinyal lemah
async function tulisDenganOffline(operasiPromise) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    operasiPromise.catch(() => {});
    return { offline: true };
  }

  let selesaiServer = false;
  const wrapped = operasiPromise.then(() => {
    selesaiServer = true;
  });
  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve("timeout"), 5000)
  );
  await Promise.race([wrapped, timeout]);
  return { offline: !selesaiServer };
}

// ==========================================================
// FITUR #9 & #10: BUKU NILAI & PENGATURAN BOBOT / KKTP
// ==========================================================
export async function ambilPengaturanNilaiKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "pengaturanNilai"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function simpanPengaturanNilai(
  uid,
  { kelasId, tahunAjaranId, mapel, kktp, bobot }
) {
  const docId = `${kelasId}_${slugMapel(mapel)}`;
  const ref = doc(db, "users", uid, "pengaturanNilai", docId);
  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    mapel: mapel.trim(),
    kktp: Number(kktp) || KKTP_BAWAAN,
    bobot: {
      Formatif: Math.max(0, Number(bobot.Formatif) || 0),
      Sumatif: Math.max(0, Number(bobot.Sumatif) || 0),
      STS: Math.max(0, Number(bobot.STS) || 0),
      SAS: Math.max(0, Number(bobot.SAS) || 0),
    },
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: docId } };
}

export async function ambilAsesmenKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "nilaiAsesmen"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

// 1 asesmen (berisi nilai seluruh siswa) = 1 dokumen (hemat kuota Spark Plan)
export async function simpanAsesmen(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, kategori, judul, tanggal, tpCatatan, skorSiswa }
) {
  const ref = id
    ? doc(db, "users", uid, "nilaiAsesmen", id)
    : doc(collection(db, "users", uid, "nilaiAsesmen"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    kategori,
    judul: judul.trim(),
    tanggal,
    tpCatatan: (tpCatatan || "").trim(),
    skorSiswa: skorSiswa || {},
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusAsesmen(uid, asesmenId) {
  const ref = doc(db, "users", uid, "nilaiAsesmen", asesmenId);
  return tulisDenganOffline(deleteDoc(ref));
}

// Kalkulator Nilai Akhir proporsional berdasarkan kategori yang sudah diisi
export function hitungRekapNilaiAkhir({
  daftarSiswaSemua,
  daftarAsesmen,
  bobot = BOBOT_BAWAAN,
  kktp = KKTP_BAWAAN,
}) {
  const peta = {};

  daftarSiswaSemua.forEach((s) => {
    peta[s.id] = {
      id: s.id,
      nama: s.nama,
      diarsipkan: Boolean(s.diarsipkan),
      Formatif: [],
      Sumatif: [],
      STS: [],
      SAS: [],
    };
  });

  daftarAsesmen.forEach((a) => {
    if (!KATEGORI_NILAI.includes(a.kategori)) return;
    Object.entries(a.skorSiswa || {}).forEach(([sid, entry]) => {
      const nilaiNum = entry?.nilai;
      if (nilaiNum === "" || nilaiNum === null || nilaiNum === undefined) return;
      const angka = Number(nilaiNum);
      if (Number.isNaN(angka)) return;

      if (!peta[sid]) {
        peta[sid] = {
          id: sid,
          nama: entry?.nama || "Siswa (Diarsipkan)",
          diarsipkan: true,
          Formatif: [],
          Sumatif: [],
          STS: [],
          SAS: [],
        };
      }
      peta[sid][a.kategori].push(angka);
    });
  });

  const kategoriAdaData = KATEGORI_NILAI.filter((kat) =>
    daftarAsesmen.some((a) => a.kategori === kat)
  );
  const totalBobotPengaturan = KATEGORI_NILAI.reduce(
    (sum, k) => sum + (Number(bobot[k]) || 0),
    0
  );

  const baris = Object.values(peta)
    .filter((b) => {
      const adaNilai = KATEGORI_NILAI.some((k) => b[k].length > 0);
      return !b.diarsipkan || adaNilai;
    })
    .map((b) => {
      const rata = {};
      let jumlahBerbobot = 0;
      let pembagiBobot = 0;
      let jumlahKategoriTerisi = 0;

      KATEGORI_NILAI.forEach((k) => {
        if (b[k].length > 0) {
          const avg = b[k].reduce((acc, v) => acc + v, 0) / b[k].length;
          rata[k] = Math.round(avg * 10) / 10;
          const w = Number(bobot[k]) || 0;
          if (w > 0) {
            jumlahBerbobot += avg * w;
            pembagiBobot += w;
          }
          jumlahKategoriTerisi += 1;
        } else {
          rata[k] = null;
        }
      });

      const nilaiAkhir =
        pembagiBobot > 0
          ? Math.round((jumlahBerbobot / pembagiBobot) * 10) / 10
          : null;

      let status = "belum";
      if (nilaiAkhir !== null) {
        status = nilaiAkhir >= kktp ? "tuntas" : "remedial";
      }

      return {
        id: b.id,
        nama: b.nama,
        diarsipkan: b.diarsipkan,
        rata,
        nilaiAkhir,
        status,
        jumlahKategoriTerisi,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const dinilai = baris.filter((b) => b.nilaiAkhir !== null);
  const rataKelas =
    dinilai.length > 0
      ? Math.round(
          (dinilai.reduce((acc, b) => acc + b.nilaiAkhir, 0) / dinilai.length) * 10
        ) / 10
      : null;

  return {
    baris,
    totalAsesmen: daftarAsesmen.length,
    kategoriAdaData,
    totalBobotPengaturan,
    rataKelas,
    jumlahTuntas: baris.filter((b) => b.status === "tuntas").length,
    jumlahRemedial: baris.filter((b) => b.status === "remedial").length,
    jumlahBelum: baris.filter((b) => b.status === "belum").length,
    isProporsional:
      baris.some((b) => b.jumlahKategoriTerisi > 0 && b.jumlahKategoriTerisi < 4) ||
      totalBobotPengaturan !== 100,
  };
}

// ==========================================================
// FITUR #11: JURNAL MENGAJAR HARIAN
// ==========================================================
export async function ambilJurnalKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "jurnalMengajar"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

export async function simpanJurnal(
  uid,
  { id, kelasId, tahunAjaranId, semester, tanggal, jamPelajaran, mapel, materi, metode, refleksi }
) {
  const ref = id
    ? doc(db, "users", uid, "jurnalMengajar", id)
    : doc(collection(db, "users", uid, "jurnalMengajar"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    tanggal,
    jamPelajaran: (jamPelajaran || "").trim(),
    mapel: mapel.trim(),
    materi: materi.trim(),
    metode: (metode || "").trim(),
    refleksi: (refleksi || "").trim(),
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusJurnal(uid, jurnalId) {
  const ref = doc(db, "users", uid, "jurnalMengajar", jurnalId);
  return tulisDenganOffline(deleteDoc(ref));
}

// ==========================================================
// FITUR #12: PELACAK KETUNTASAN TUGAS / PR
// ==========================================================
export async function ambilTugasKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "tugas"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

// 1 tugas (checklist seluruh siswa) = 1 dokumen (hemat kuota Spark Plan)
export async function simpanTugas(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, judul, tanggal, tenggat, statusSiswa }
) {
  const ref = id
    ? doc(db, "users", uid, "tugas", id)
    : doc(collection(db, "users", uid, "tugas"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    judul: judul.trim(),
    tanggal,
    tenggat: tenggat || "",
    statusSiswa: statusSiswa || {},
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusTugas(uid, tugasId) {
  const ref = doc(db, "users", uid, "tugas", tugasId);
  return tulisDenganOffline(deleteDoc(ref));
}
