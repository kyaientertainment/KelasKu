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

// Menyamakan format nama untuk pengecekan ganda (abaikan huruf besar/kecil & spasi berlebih)
export function normalisasiNama(nama) {
  return String(nama || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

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
export async function ambilSemuaSiswaKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "siswa"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export async function ambilSiswa(uid, kelasId) {
  const semua = await ambilSemuaSiswaKelas(uid, kelasId);
  return semua.filter((s) => !s.diarsipkan);
}

export async function tambahSiswa(uid, { nama, kelasId }) {
  const namaBersih = nama.trim().replace(/\s+/g, " ");
  await addDoc(collection(db, "users", uid, "siswa"), {
    nama: namaBersih,
    kelasId,
    diarsipkan: false,
    createdAt: serverTimestamp(),
  });
}

export async function arsipkanSiswa(uid, siswaId) {
  await updateDoc(doc(db, "users", uid, "siswa", siswaId), { diarsipkan: true });
}

// Mencari siswa aktif yang memiliki nama kembar di satu kelas
export function cariSiswaGanda(daftarSiswaAktif) {
  const terlihat = new Set();
  const duplikat = [];
  daftarSiswaAktif.forEach((s) => {
    const kunci = normalisasiNama(s.nama);
    if (!kunci) return;
    if (terlihat.has(kunci)) {
      duplikat.push(s);
    } else {
      terlihat.add(kunci);
    }
  });
  return duplikat;
}

// Mengarsipkan salinan ganda (menyisakan 1 nama per siswa, aman bagi riwayat lama)
export async function rapikanSiswaGanda(uid, daftarSiswaAktif) {
  const duplikat = cariSiswaGanda(daftarSiswaAktif);
  if (duplikat.length === 0) return 0;

  const ukuranChunk = 400;
  for (let i = 0; i < duplikat.length; i += ukuranChunk) {
    const batch = writeBatch(db);
    duplikat.slice(i, i + ukuranChunk).forEach((s) => {
      batch.update(doc(db, "users", uid, "siswa", s.id), { diarsipkan: true });
    });
    await batch.commit();
  }
  return duplikat.length;
}

// 5. IMPORT & EXPORT EXCEL (SheetJS) — DENGAN PENCEGAH NAMA GANDA
export async function importSiswaDariExcel(
  uid,
  kelasId,
  file,
  daftarSiswaAktifSaatIni = null
) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet);

  const HEADER_ABAIKAN = new Set(["nama siswa", "nama", "nama lengkap"]);

  const daftarMentah = rows
    .map((row) => {
      const nilai =
        row["Nama Siswa"] ||
        row["nama siswa"] ||
        row["Nama"] ||
        row["nama"] ||
        row["Nama Lengkap"] ||
        row["nama lengkap"] ||
        Object.values(row)[0];
      return nilai ? String(nilai).trim().replace(/\s+/g, " ") : "";
    })
    .filter((n) => n.length > 0 && !HEADER_ABAIKAN.has(normalisasiNama(n)));

  if (daftarMentah.length === 0) {
    throw new Error(
      "Tidak ada nama siswa yang ditemukan. Pastikan ada kolom berjudul 'Nama Siswa'."
    );
  }

  // Ambil daftar nama aktif di kelas ini untuk dicocokkan (cegah duplikat dengan DB)
  const siswaAda =
    daftarSiswaAktifSaatIni !== null
      ? daftarSiswaAktifSaatIni
      : await ambilSiswa(uid, kelasId);

  const namaSudahAda = new Set(siswaAda.map((s) => normalisasiNama(s.nama)));
  const namaDalamFile = new Set();

  const namaBaru = [];
  const daftarDilewati = [];

  daftarMentah.forEach((nama) => {
    const kunci = normalisasiNama(nama);
    if (namaSudahAda.has(kunci) || namaDalamFile.has(kunci)) {
      daftarDilewati.push(nama);
    } else {
      namaDalamFile.add(kunci);
      namaBaru.push(nama);
    }
  });

  // Simpan hanya nama baru secara bertahap (aman jika > 450 siswa)
  const ukuranChunk = 400;
  for (let i = 0; i < namaBaru.length; i += ukuranChunk) {
    const batch = writeBatch(db);
    namaBaru.slice(i, i + ukuranChunk).forEach((nama) => {
      const newRef = doc(collection(db, "users", uid, "siswa"));
      batch.set(newRef, {
        nama,
        kelasId,
        diarsipkan: false,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  return {
    ditambahkan: namaBaru.length,
    dilewati: daftarDilewati.length,
    daftarDilewati,
  };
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
