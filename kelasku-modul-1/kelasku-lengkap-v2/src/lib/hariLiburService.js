import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { tulisDenganOffline } from "@/lib/firestoreHelper";

export const KATEGORI_KEGIATAN = [
  "Libur Nasional/Sekolah",
  "Rapat Guru",
  "Kegiatan Sekolah/Lomba",
];

// Ambil semua data hari libur & kegiatan sekolah milik guru
export async function ambilHariLiburKegiatan(uid) {
  const snap = await getDocs(collection(db, "users", uid, "hariLiburKegiatan"));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

// Simpan (tambah atau edit) hari libur / kegiatan sekolah dengan dukungan mode offline
export async function simpanHariLiburKegiatan(
  uid,
  { id, tanggal, kategori, keterangan }
) {
  const tgl = String(tanggal || "").trim();
  const ket = String(keterangan || "").trim();
  const kat = KATEGORI_KEGIATAN.includes(kategori)
    ? kategori
    : KATEGORI_KEGIATAN[0];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
    throw new Error("Tanggal tidak valid. Pilih tanggal terlebih dahulu.");
  }
  if (!ket) {
    throw new Error("Keterangan hari libur atau kegiatan wajib diisi.");
  }

  const ref = id
    ? doc(db, "users", uid, "hariLiburKegiatan", id)
    : doc(collection(db, "users", uid, "hariLiburKegiatan"));

  const payload = {
    tanggal: tgl,
    kategori: kat,
    keterangan: ket,
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusHariLiburKegiatan(uid, id) {
  const ref = doc(db, "users", uid, "hariLiburKegiatan", id);
  return tulisDenganOffline(deleteDoc(ref));
}

// Cari daftar kegiatan pada tanggal tertentu (YYYY-MM-DD)
export function cariKegiatanTanggal(daftarKegiatan = [], tanggal) {
  if (!tanggal) return [];
  return daftarKegiatan.filter((item) => item.tanggal === tanggal);
}
