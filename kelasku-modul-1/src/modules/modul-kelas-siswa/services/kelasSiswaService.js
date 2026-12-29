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
  deleteDoc,
  query,
  where,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import * as XLSX from "xlsx";
import { auth, db } from "@/lib/firebase";

export function normalisasiNama(nama) {
  return String(nama || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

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
    logoUrl: "",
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
    : { namaGuru: "Guru", namaSekolah: "MI Salafiyah Wareng", logoUrl: "" };
}

export async function simpanProfilGuru(uid, { namaGuru, namaSekolah, logoUrl }) {
  const payload = {
    namaGuru: namaGuru.trim(),
    namaSekolah: namaSekolah.trim(),
    updatedAt: serverTimestamp(),
  };
  if (typeof logoUrl === "string") {
    payload.logoUrl = logoUrl.trim();
  }
  await setDoc(doc(db, "users", uid), payload, { merge: true });
}

// 2. TAHUN AJARAN (Tambah, Edit, Arsip, Hapus)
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

export async function editTahunAjaran(uid, taId, namaBaru) {
  const bersih = String(namaBaru || "").trim();
  if (!bersih) throw new Error("Nama tahun ajaran tidak boleh kosong.");
  await updateDoc(doc(db, "users", uid, "tahunAjaran", taId), {
    nama: bersih,
    updatedAt: serverTimestamp(),
  });
}

export async function ubahStatusArsipTA(uid, taId, diarsipkan) {
  await updateDoc(doc(db, "users", uid, "tahunAjaran", taId), { diarsipkan });
}

export async function hapusTahunAjaran(uid, taId) {
  await deleteDoc(doc(db, "users", uid, "tahunAjaran", taId));
}

// 3. MULTI-KELAS (Tambah, Edit, Hapus)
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

export async function editKelas(uid, kelasId, namaBaru) {
  const bersih = String(namaBaru || "").trim();
  if (!bersih) throw new Error("Nama kelas tidak boleh kosong.");
  await updateDoc(doc(db, "users", uid, "kelas", kelasId), {
    nama: bersih,
    updatedAt: serverTimestamp(),
  });
}

export async function hapusKelas(uid, kelasId) {
  await deleteDoc(doc(db, "users", uid, "kelas", kelasId));
}

// 4. DATA SISWA (Tambah, Edit, Arsip, Pulihkan, Hapus Permanen)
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
  if (!namaBersih) throw new Error("Nama siswa tidak boleh kosong.");
  await addDoc(collection(db, "users", uid, "siswa"), {
    nama: namaBersih,
    kelasId,
    diarsipkan: false,
    createdAt: serverTimestamp(),
  });
}

export async function editSiswa(uid, siswaId, namaBaru) {
  const namaBersih = String(namaBaru || "").trim().replace(/\s+/g, " ");
  if (!namaBersih) throw new Error("Nama siswa tidak boleh kosong.");
  await updateDoc(doc(db, "users", uid, "siswa", siswaId), {
    nama: namaBersih,
    updatedAt: serverTimestamp(),
  });
}

export async function arsipkanSiswa(uid, siswaId) {
  await updateDoc(doc(db, "users", uid, "siswa", siswaId), { diarsipkan: true });
}

export async function pulihkanSiswa(uid, siswaId) {
  await updateDoc(doc(db, "users", uid, "siswa", siswaId), { diarsipkan: false });
}

export async function hapusSiswaPermanen(uid, siswaId) {
  await deleteDoc(doc(db, "users", uid, "siswa", siswaId));
}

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

// 5. IMPORT & EXPORT EXCEL (SheetJS)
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
