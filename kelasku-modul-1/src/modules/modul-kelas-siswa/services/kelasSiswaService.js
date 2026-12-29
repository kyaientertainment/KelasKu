import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import * as XLSX from "xlsx";
import { auth, db } from "@/lib/firebase";

// Mengubah username menjadi format email internal untuk Firebase Auth
function formatUsernameToEmail(username) {
  const bersih = username.trim().toLowerCase();
  if (!/^[a-z0-9._]{3,20}$/.test(bersih)) {
    throw new Error(
      "Username harus 3–20 karakter dan hanya boleh huruf, angka, titik, atau garis bawah (tanpa spasi)."
    );
  }
  return `${bersih}@kelasku.local`;
}

// 1. AUTENTIKASI & PROFIL GURU
export async function daftarGuru({ username, password, namaGuru, namaSekolah }) {
  const email = formatUsernameToEmail(username);
  if (password.length < 6) {
    throw new Error("Password minimal 6 karakter.");
  }
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, "users", cred.user.uid), {
    username: username.trim().toLowerCase(),
    namaGuru: namaGuru.trim() || "Guru KelasKu",
    namaSekolah: namaSekolah.trim() || "MI Salafiyah Wareng",
    createdAt: serverTimestamp(),
  });
  return cred.user;
}

export async function loginGuru({ username, password }) {
  const email = formatUsernameToEmail(username);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function logoutGuru() {
  await signOut(auth);
}

export async function ambilProfilGuru(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists()
    ? snap.data()
    : { namaGuru: "Guru", namaSekolah: "MI Salafiyah Wareng" };
}

export async function simpanProfilGuru(uid, { namaGuru, namaSekolah }) {
  await setDoc(
    doc(db, "users", uid),
    { namaGuru: namaGuru.trim(), namaSekolah: namaSekolah.trim() },
    { merge: true }
  );
}

// 2. TAHUN AJARAN
export async function ambilTahunAjaran(uid) {
  const snap = await getDocs(collection(db, "users", uid, "tahunAjaran"));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.nama > b.nama ? -1 : 1));
}

export async function tambahTahunAjaran(uid, nama) {
  const ref = await addDoc(collection(db, "users", uid, "tahunAjaran"), {
    nama: nama.trim(),
    diarsipkan: false,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function ubahStatusArsipTA(uid, taId, diarsipkan) {
  await updateDoc(doc(db, "users", uid, "tahunAjaran", taId), { diarsipkan });
}

// 3. MULTI-KELAS
export async function ambilKelas(uid, tahunAjaranId) {
  const q = query(
    collection(db, "users", uid, "kelas"),
    where("tahunAjaranId", "==", tahunAjaranId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export async function tambahKelas(uid, { nama, tahunAjaranId }) {
  const ref = await addDoc(collection(db, "users", uid, "kelas"), {
    nama: nama.trim(),
    tahunAjaranId,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// 4. DATA SISWA RINGKAS (Arsip / soft-delete agar aman untuk Modul 2 & 3)
export async function ambilSiswa(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "siswa"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => !s.diarsipkan)
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export async function tambahSiswa(uid, { nama, kelasId }) {
  await addDoc(collection(db, "users", uid, "siswa"), {
    nama: nama.trim(),
    kelasId,
    diarsipkan: false,
    createdAt: serverTimestamp(),
  });
}

export async function arsipkanSiswa(uid, siswaId) {
  await updateDoc(doc(db, "users", uid, "siswa", siswaId), { diarsipkan: true });
}

// 5. IMPORT & EXPORT EXCEL (SheetJS)
export async function importSiswaDariExcel(uid, kelasId, file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet);

  const daftarNama = rows
    .map((row) => {
      const nilai =
        row["Nama Siswa"] ||
        row["nama siswa"] ||
        row["Nama"] ||
        row["nama"] ||
        Object.values(row)[0];
      return nilai ? String(nilai).trim() : "";
    })
    .filter((n) => n.length > 0);

  if (daftarNama.length === 0) {
    throw new Error(
      "Tidak ada nama siswa yang ditemukan. Pastikan ada kolom berjudul 'Nama Siswa'."
    );
  }

  const batch = writeBatch(db);
  daftarNama.forEach((nama) => {
    const newRef = doc(collection(db, "users", uid, "siswa"));
    batch.set(newRef, {
      nama,
      kelasId,
      diarsipkan: false,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
  return daftarNama.length;
}

export function exportSiswaKeExcel(daftarSiswa, namaKelas) {
  const data = daftarSiswa.map((s, idx) => ({
    No: idx + 1,
    "Nama Siswa": s.nama,
    Kelas: namaKelas,
  }));
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Data Siswa");
  XLSX.writeFile(workbook, `Siswa_${namaKelas.replace(/\s+/g, "_")}.xlsx`);
}
