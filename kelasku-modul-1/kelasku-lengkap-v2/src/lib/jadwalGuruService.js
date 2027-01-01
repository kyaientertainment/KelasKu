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

export const DAFTAR_HARI_MENGAJAR = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const URUTAN_HARI = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
  Minggu: 7,
};

export function getNamaHariDariTanggal(tanggalStr) {
  if (!tanggalStr || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalStr)) return "Senin";
  const [y, m, d] = tanggalStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const mapHari = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  return mapHari[dt.getDay()];
}

function urutkanJadwal(daftar) {
  return [...daftar].sort((a, b) => {
    const hA = URUTAN_HARI[a.hari] || 99;
    const hB = URUTAN_HARI[b.hari] || 99;
    if (hA !== hB) return hA - hB;
    const jA = String(a.jamKe || "");
    const jB = String(b.jamKe || "");
    const numA = parseInt(jA.replace(/[^\d]/g, ""), 10);
    const numB = parseInt(jB.replace(/[^\d]/g, ""), 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return jA.localeCompare(jB);
  });
}

// Ambil seluruh jadwal mengajar guru
export async function ambilJadwalMengajarGuru(uid) {
  const snap = await getDocs(collection(db, "users", uid, "jadwalMengajarGuru"));
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return urutkanJadwal(list);
}

// Simpan (tambah / edit) jadwal mengajar guru dengan dukungan offline
export async function simpanJadwalMengajarGuru(
  uid,
  { id, hari, jamKe, waktu, kelasId, namaKelas, tahunAjaranId, mapel, catatan }
) {
  const h = DAFTAR_HARI_MENGAJAR.includes(hari) ? hari : "Senin";
  const j = String(jamKe || "").trim();
  const w = String(waktu || "").trim();
  const m = String(mapel || "").trim();
  const nk = String(namaKelas || "").trim();

  if (!j && !w) {
    throw new Error("Isi Jam Ke- atau rentang waktu pelajaran.");
  }
  if (!kelasId && !nk) {
    throw new Error("Pilih kelas terlebih dahulu.");
  }
  if (!m) {
    throw new Error("Pilih mata pelajaran terlebih dahulu.");
  }

  const ref = id
    ? doc(db, "users", uid, "jadwalMengajarGuru", id)
    : doc(collection(db, "users", uid, "jadwalMengajarGuru"));

  const payload = {
    hari: h,
    jamKe: j,
    waktu: w,
    kelasId: kelasId || "",
    namaKelas: nk,
    tahunAjaranId: tahunAjaranId || "",
    mapel: m,
    catatan: String(catatan || "").trim(),
    updatedAt: serverTimestamp(),
  };

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusJadwalMengajarGuru(uid, id) {
  const ref = doc(db, "users", uid, "jadwalMengajarGuru", id);
  return tulisDenganOffline(deleteDoc(ref));
}
