import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  tulisDenganOffline,
  hashPinAman,
  buatSaltAcak,
} from "@/lib/firestoreHelper";

export {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";

export {
  getTanggalHariIni,
  formatTanggalIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

export const DAFTAR_HARI = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

// ==========================================================
// #17 BUKU KASUS / CATATAN ANEKDOT
// ==========================================================
export async function ambilAnekdotKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "anekdot"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

export async function simpanAnekdot(uid, data) {
  const ref = data.id
    ? doc(db, "users", uid, "anekdot", data.id)
    : doc(collection(db, "users", uid, "anekdot"));
  const payload = {
    kelasId: data.kelasId,
    tahunAjaranId: data.tahunAjaranId || "",
    siswaId: data.siswaId,
    namaSiswa: data.namaSiswa,
    tanggal: data.tanggal,
    jenis: data.jenis || "Positif", // Positif | Pembinaan
    kategori: (data.kategori || "Sikap").trim(),
    catatan: data.catatan.trim(),
    tindakLanjut: (data.tindakLanjut || "").trim(),
    updatedAt: serverTimestamp(),
  };
  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusAnekdot(uid, id) {
  return tulisDenganOffline(deleteDoc(doc(db, "users", uid, "anekdot", id)));
}

// ==========================================================
// #18 KONSELING & HOME VISIT (TERKUNCI PIN SHA-256)
// ==========================================================
export async function ambilStatusPinKonseling(uid) {
  const snap = await getDoc(doc(db, "users", uid, "pengaturan", "pinKonseling"));
  return snap.exists() ? snap.data() : null;
}

export async function buatAtauGantiPinKonseling(uid, pinBaru) {
  const bersih = String(pinBaru || "").trim();
  if (!/^\d{4,6}$/.test(bersih)) {
    throw new Error("PIN harus terdiri dari 4 sampai 6 angka.");
  }
  const salt = buatSaltAcak();
  const hash = await hashPinAman(bersih, salt);
  const ref = doc(db, "users", uid, "pengaturan", "pinKonseling");
  const status = await tulisDenganOffline(
    setDoc(ref, { salt, hash, updatedAt: serverTimestamp() })
  );
  return { ...status, config: { salt, hash } };
}

export async function verifikasiPinKonseling(pinInput, config) {
  if (!config?.salt || !config?.hash) return false;
  const hasil = await hashPinAman(pinInput, config.salt);
  return hasil === config.hash;
}

export async function ambilKonselingKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "konseling"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

export async function simpanKonseling(uid, data) {
  const ref = data.id
    ? doc(db, "users", uid, "konseling", data.id)
    : doc(collection(db, "users", uid, "konseling"));
  const payload = {
    kelasId: data.kelasId,
    tahunAjaranId: data.tahunAjaranId || "",
    siswaId: data.siswaId,
    namaSiswa: data.namaSiswa,
    tanggal: data.tanggal,
    jenis: data.jenis || "Konseling", // Konseling | Home Visit | Panggilan Ortu
    permasalahan: data.permasalahan.trim(),
    hasilSolusi: (data.hasilSolusi || "").trim(),
    pihakTerkait: (data.pihakTerkait || "").trim(),
    updatedAt: serverTimestamp(),
  };
  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusKonseling(uid, id) {
  return tulisDenganOffline(deleteDoc(doc(db, "users", uid, "konseling", id)));
}

// ==========================================================
// #19 KAS KELAS
// ==========================================================
export async function ambilKasKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "kasKelas"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

export async function simpanKas(uid, data) {
  const ref = data.id
    ? doc(db, "users", uid, "kasKelas", data.id)
    : doc(collection(db, "users", uid, "kasKelas"));
  const nominal = Math.max(0, Number(data.nominal) || 0);
  if (nominal <= 0) throw new Error("Nominal harus lebih dari Rp0.");
  const payload = {
    kelasId: data.kelasId,
    tahunAjaranId: data.tahunAjaranId || "",
    tanggal: data.tanggal,
    jenis: data.jenis === "keluar" ? "keluar" : "masuk",
    nominal,
    keterangan: data.keterangan.trim(),
    updatedAt: serverTimestamp(),
  };
  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusKas(uid, id) {
  return tulisDenganOffline(deleteDoc(doc(db, "users", uid, "kasKelas", id)));
}

// ==========================================================
// #20 JADWAL PELAJARAN & PIKET
// ==========================================================
export async function ambilJadwalKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "jadwalPelajaran"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function simpanJadwal(uid, data) {
  const ref = data.id
    ? doc(db, "users", uid, "jadwalPelajaran", data.id)
    : doc(collection(db, "users", uid, "jadwalPelajaran"));
  const payload = {
    kelasId: data.kelasId,
    tahunAjaranId: data.tahunAjaranId || "",
    hari: data.hari,
    jamKe: (data.jamKe || "").trim(),
    mapel: data.mapel.trim(),
    catatan: (data.catatan || "").trim(),
    updatedAt: serverTimestamp(),
  };
  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusJadwal(uid, id) {
  return tulisDenganOffline(
    deleteDoc(doc(db, "users", uid, "jadwalPelajaran", id))
  );
}

export async function ambilPiketKelas(uid, kelasId) {
  const snap = await getDoc(doc(db, "users", uid, "piketKelas", kelasId));
  return snap.exists() ? snap.data()?.jadwal || {} : {};
}

export async function simpanPiketKelas(uid, kelasId, jadwalObj) {
  const ref = doc(db, "users", uid, "piketKelas", kelasId);
  return tulisDenganOffline(
    setDoc(ref, { kelasId, jadwal: jadwalObj, updatedAt: serverTimestamp() }, { merge: true })
  );
}

// ==========================================================
// #21 PRESTASI & EKSKUL
// ==========================================================
export async function ambilPrestasiKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "prestasiEkskul"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}

export async function simpanPrestasi(uid, data) {
  const ref = data.id
    ? doc(db, "users", uid, "prestasiEkskul", data.id)
    : doc(collection(db, "users", uid, "prestasiEkskul"));
  const payload = {
    kelasId: data.kelasId,
    tahunAjaranId: data.tahunAjaranId || "",
    siswaId: data.siswaId,
    namaSiswa: data.namaSiswa,
    tanggal: data.tanggal,
    jenis: data.jenis || "Prestasi", // Prestasi | Ekskul
    judul: data.judul.trim(),
    tingkat: (data.tingkat || "Sekolah").trim(),
    catatan: (data.catatan || "").trim(),
    updatedAt: serverTimestamp(),
  };
  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}

export async function hapusPrestasi(uid, id) {
  return tulisDenganOffline(
    deleteDoc(doc(db, "users", uid, "prestasiEkskul", id))
  );
}
