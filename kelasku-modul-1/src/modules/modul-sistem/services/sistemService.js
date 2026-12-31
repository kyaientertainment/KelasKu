import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  query,
  where,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

const SEMUA_KOLEKSI_BACKUP = [
  "tahunAjaran",
  "kelas",
  "siswa",
  "presensi",
  "pengaturanNilai",
  "nilaiAsesmen",
  "jurnalMengajar",
  "tugas",
  "bankTp",
  "remedialPengayaan",
  "targetKurikulum",
  "laciMateri",
  "anekdot",
  "konseling",
  "kasKelas",
  "jadwalPelajaran",
  "piketKelas",
  "prestasiEkskul",
  "hariLiburKegiatan",
  "jadwalMengajarGuru",
  "pengaturan",
];

// #25 Generator Deskripsi Rapor Otomatis
export function buatDeskripsiRapor({ namaSiswa, mapel, nilaiAkhir, kktp = 75, daftarTp = [] }) {
  const nilai = Number(nilaiAkhir);
  const tpTeks =
    daftarTp.length > 0
      ? daftarTp.slice(0, 3).map((t) => t.deskripsi || t.kode).join(", ")
      : `materi pembelajaran ${mapel}`;

  if (Number.isNaN(nilai)) {
    return `${namaSiswa} mengikuti pembelajaran ${mapel} dengan baik dan terus didorong untuk menyelesaikan seluruh asesmen pada ${tpTeks}.`;
  }
  if (nilai >= 90) {
    return `Menunjukkan penguasaan yang sangat baik dalam ${tpTeks} dengan perolehan nilai ${nilai} pada mata pelajaran ${mapel}.`;
  }
  if (nilai >= kktp) {
    return `Menunjukkan penguasaan yang baik dalam ${tpTeks}. Perlu mempertahankan konsistensi belajar agar pemahaman pada ${mapel} semakin optimal.`;
  }
  return `Perlu bimbingan dan pendampingan lebih lanjut dalam ${tpTeks} pada mata pelajaran ${mapel} agar mencapai ketuntasan belajar yang diharapkan.`;
}

// #27 Kloning Tahun Ajaran (1 klik salin struktur kelas + daftar siswa aktif ke TA baru)
export async function kloningTahunAjaran(uid, taSumberId, namaTaBaru) {
  const bersih = String(namaTaBaru || "").trim();
  if (!bersih) throw new Error("Nama tahun ajaran baru tidak boleh kosong.");

  const taBaruRef = await addDoc(collection(db, "users", uid, "tahunAjaran"), {
    nama: bersih,
    diarsipkan: false,
    createdAt: serverTimestamp(),
  });

  const qKelas = query(
    collection(db, "users", uid, "kelas"),
    where("tahunAjaranId", "==", taSumberId)
  );
  const snapKelas = await getDocs(qKelas);
  let jumlahKelas = 0;
  let jumlahSiswa = 0;

  for (const kDoc of snapKelas.docs) {
    const kData = kDoc.data();
    const kBaruRef = await addDoc(collection(db, "users", uid, "kelas"), {
      nama: kData.nama,
      tahunAjaranId: taBaruRef.id,
      createdAt: serverTimestamp(),
    });
    jumlahKelas += 1;

    const qSiswa = query(
      collection(db, "users", uid, "siswa"),
      where("kelasId", "==", kDoc.id)
    );
    const snapSiswa = await getDocs(qSiswa);
    const batch = writeBatch(db);
    snapSiswa.docs.forEach((sDoc) => {
      const sData = sDoc.data();
      if (!sData.diarsipkan) {
        const sBaruRef = doc(collection(db, "users", uid, "siswa"));
        batch.set(sBaruRef, {
          nama: sData.nama,
          kelasId: kBaruRef.id,
          diarsipkan: false,
          createdAt: serverTimestamp(),
        });
        jumlahSiswa += 1;
      }
    });
    await batch.commit();
  }

  return { taBaruId: taBaruRef.id, jumlahKelas, jumlahSiswa };
}

// #28 Backup & Restore JSON Mandiri
export async function exportBackupJson(uid) {
  const payload = {
    aplikasi: "KelasKu",
    versi: "2.0",
    tanggalBackup: new Date().toISOString(),
    koleksi: {},
  };

  for (const namaKol of SEMUA_KOLEKSI_BACKUP) {
    const snap = await getDocs(collection(db, "users", uid, namaKol));
    payload.koleksi[namaKol] = snap.docs.map((d) => ({
      id: d.id,
      data: d.data(),
    }));
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Backup_KelasKu_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return Object.values(payload.koleksi).reduce((acc, arr) => acc + arr.length, 0);
}

export async function importBackupJson(uid, file) {
  const teks = await file.text();
  const parsed = JSON.parse(teks);
  if (parsed?.aplikasi !== "KelasKu" || typeof parsed?.koleksi !== "object") {
    throw new Error("Format file backup JSON tidak valid.");
  }

  const operasi = [];
  Object.entries(parsed.koleksi).forEach(([namaKol, docs]) => {
    if (!SEMUA_KOLEKSI_BACKUP.includes(namaKol) || !Array.isArray(docs)) return;
    docs.forEach((item) => {
      if (item?.id && item?.data) {
        operasi.push({
          ref: doc(db, "users", uid, namaKol, item.id),
          data: item.data,
        });
      }
    });
  });

  for (let i = 0; i < operasi.length; i += 350) {
    const batch = writeBatch(db);
    operasi.slice(i, i + 350).forEach((op) => {
      batch.set(op.ref, op.data, { merge: true });
    });
    await batch.commit();
  }
  return operasi.length;
}

// #29 Feedback & Lapor Bug
export async function kirimFeedback(uid, { jenis, pesan }) {
  await addDoc(collection(db, "users", uid, "feedback"), {
    jenis: jenis || "Saran",
    pesan: pesan.trim(),
    createdAt: serverTimestamp(),
  });
}
