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
  getSemesterDariTanggal,
  formatTanggalIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

export {
  DAFTAR_MAPEL_BAWAAN,
  BOBOT_BAWAAN,
  KKTP_BAWAAN,
  slugMapel,
  ambilPengaturanNilaiKelas,
  ambilAsesmenKelas,
  ambilJurnalKelas,
  hitungRekapNilaiAkhir,
} from "@/modules/modul-akademik/services/akademikService";

import { slugMapel } from "@/modules/modul-akademik/services/akademikService";

export const TARGET_PERTEMUAN_BAWAAN = 16;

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

// Validasi & normalisasi URL agar aman (cegah javascript: / data: XSS)
export function normalisasiUrlAman(urlMentah) {
  const bersih = String(urlMentah || "").trim();
  if (!bersih) throw new Error("Tautan URL tidak boleh kosong.");
  const denganProtokol = /^https?:\/\//i.test(bersih)
    ? bersih
    : `https://${bersih}`;

  let parsed;
  try {
    parsed = new URL(denganProtokol);
  } catch {
    throw new Error("Format tautan tidak valid. Contoh: https://drive.google.com/...");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Tautan hanya boleh menggunakan protokol http:// atau https://.");
  }
  return parsed.toString();
}

export function deteksiTipeMateri(url) {
  const u = String(url || "").toLowerCase();
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "YouTube";
  if (u.includes("drive.google.com") || u.includes("docs.google.com"))
    return "Google Drive";
  if (u.includes("quizizz.com") || u.includes("wordwall.net") || u.includes("kahoot"))
    return "Kuis Interaktif";
  if (u.endsWith(".pdf") || u.includes(".pdf?")) return "PDF";
  return "Tautan Web";
}

// ==========================================================
// FITUR #13: BANK TP & ATP TERINTEGRASI
// ==========================================================
export async function ambilTpKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "bankTp"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const ka = String(a.kode || "");
      const kb = String(b.kode || "");
      return ka.localeCompare(kb, "id", { numeric: true });
    });
}

export async function simpanTp(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, kode, bab, deskripsi, tercapai }
) {
  const ref = id
    ? doc(db, "users", uid, "bankTp", id)
    : doc(collection(db, "users", uid, "bankTp"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    kode: kode.trim().toUpperCase(),
    bab: (bab || "").trim(),
    deskripsi: deskripsi.trim(),
    tercapai: Boolean(tercapai),
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusTp(uid, tpId) {
  const ref = doc(db, "users", uid, "bankTp", tpId);
  return tulisDenganOffline(deleteDoc(ref));
}

// ==========================================================
// FITUR #14: PELACAK REMEDIAL & PENGAYAAN (1 Dokumen per Mapel & Semester)
// ==========================================================
export async function ambilRemedialKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "remedialPengayaan"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function simpanRemedialMapel(
  uid,
  { kelasId, tahunAjaranId, semester, mapel, catatanSiswa }
) {
  const docId = `${kelasId}_${slugMapel(mapel)}_s${Number(semester) || 1}`;
  const ref = doc(db, "users", uid, "remedialPengayaan", docId);

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    catatanSiswa: catatanSiswa || {},
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: docId } };
}

// ==========================================================
// FITUR #15: PROGRES TARGET KURIKULUM (1 Dokumen per Mapel & Semester)
// ==========================================================
export async function ambilTargetKurikulumKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "targetKurikulum"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function simpanTargetKurikulum(
  uid,
  { kelasId, tahunAjaranId, semester, mapel, targetPertemuan }
) {
  const docId = `${kelasId}_${slugMapel(mapel)}_s${Number(semester) || 1}`;
  const ref = doc(db, "users", uid, "targetKurikulum", docId);

  const targetNum = Math.max(1, Math.min(200, Number(targetPertemuan) || TARGET_PERTEMUAN_BAWAAN));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    targetPertemuan: targetNum,
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: docId } };
}

// ==========================================================
// FITUR #16: LACI MATERI (RESOURCE VAULT)
// ==========================================================
export async function ambilMateriKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "laciMateri"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) =>
      String(a.bab || "").localeCompare(String(b.bab || ""), "id", { numeric: true })
    );
}

export async function simpanMateri(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, bab, judul, url, tipe, catatan }
) {
  const urlAman = normalisasiUrlAman(url);
  const ref = id
    ? doc(db, "users", uid, "laciMateri", id)
    : doc(collection(db, "users", uid, "laciMateri"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    bab: (bab || "Umum").trim(),
    judul: judul.trim(),
    url: urlAman,
    tipe: tipe || deteksiTipeMateri(urlAman),
    catatan: (catatan || "").trim(),
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusMateri(uid, materiId) {
  const ref = doc(db, "users", uid, "laciMateri", materiId);
  return tulisDenganOffline(deleteDoc(ref));
}
