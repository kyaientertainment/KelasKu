import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { tulisDenganOffline, slugTeks } from "@/lib/firestoreHelper";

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

function rapikanDaftarMapel(daftar) {
  const terlihat = new Set();
  const hasil = [];
  (daftar || []).forEach((item) => {
    const bersih = String(item || "").trim().replace(/\s+/g, " ");
    const kunci = bersih.toLowerCase();
    if (bersih && !terlihat.has(kunci)) {
      terlihat.add(kunci);
      hasil.push(bersih);
    }
  });
  return hasil;
}

// Ambil master daftar mapel milik guru (1 kali baca Firestore)
export async function ambilDaftarMapel(uid) {
  const ref = doc(db, "users", uid, "pengaturan", "mapel");
  const snap = await getDoc(ref);
  if (snap.exists() && Array.isArray(snap.data()?.daftar)) {
    const bersih = rapikanDaftarMapel(snap.data().daftar);
    if (bersih.length > 0) return bersih;
  }
  return [...DAFTAR_MAPEL_BAWAAN];
}

export async function simpanDaftarMapel(uid, daftarBaru) {
  const bersih = rapikanDaftarMapel(daftarBaru);
  if (bersih.length === 0) {
    throw new Error("Minimal harus ada 1 mata pelajaran.");
  }
  const ref = doc(db, "users", uid, "pengaturan", "mapel");
  const status = await tulisDenganOffline(
    setDoc(ref, { daftar: bersih, updatedAt: serverTimestamp() }, { merge: true })
  );
  return { ...status, daftar: bersih };
}

export async function tambahMapel(uid, namaMapel, daftarSaatIni) {
  const bersih = String(namaMapel || "").trim().replace(/\s+/g, " ");
  if (!bersih) throw new Error("Nama mata pelajaran tidak boleh kosong.");
  const sudahAda = (daftarSaatIni || []).some(
    (m) => m.toLowerCase() === bersih.toLowerCase()
  );
  if (sudahAda) throw new Error(`Mapel "${bersih}" sudah ada di daftar.`);
  return simpanDaftarMapel(uid, [...(daftarSaatIni || []), bersih]);
}

export async function hapusMapel(uid, namaMapel, daftarSaatIni) {
  const sisa = (daftarSaatIni || []).filter(
    (m) => m.toLowerCase() !== String(namaMapel || "").toLowerCase()
  );
  if (sisa.length === 0) {
    throw new Error("Minimal harus tersisa 1 mata pelajaran.");
  }
  return simpanDaftarMapel(uid, sisa);
}

// Rename mapel di master list + opsional sinkronisasi ke seluruh data terkait agar nilai/jurnal/TP tetap tersambung
export async function editNamaMapel(
  uid,
  namaLama,
  namaBaru,
  daftarSaatIni,
  sinkronkanDataLama = true
) {
  const bersihBaru = String(namaBaru || "").trim().replace(/\s+/g, " ");
  if (!bersihBaru) throw new Error("Nama baru tidak boleh kosong.");
  if (bersihBaru.toLowerCase() !== namaLama.toLowerCase()) {
    const bentrok = (daftarSaatIni || []).some(
      (m) => m.toLowerCase() === bersihBaru.toLowerCase()
    );
    if (bentrok) {
      throw new Error(`Nama mapel "${bersihBaru}" sudah dipakai.`);
    }
  }

  const daftarBaru = (daftarSaatIni || []).map((m) =>
    m.toLowerCase() === namaLama.toLowerCase() ? bersihBaru : m
  );
  const resSimpan = await simpanDaftarMapel(uid, daftarBaru);

  let jumlahDiperbarui = 0;
  if (sinkronkanDataLama && namaLama !== bersihBaru) {
    const operasi = [];
    // Koleksi dengan ID bebas: cukup update field mapel
    const koleksiStandar = [
      "nilaiAsesmen",
      "jurnalMengajar",
      "tugas",
      "bankTp",
      "laciMateri",
      "jadwalPelajaran",
      "jadwalMengajarGuru",
    ];
    for (const namaKol of koleksiStandar) {
      const snap = await getDocs(collection(db, "users", uid, namaKol));
      snap.docs.forEach((d) => {
        const data = d.data();
        if (String(data.mapel || "").toLowerCase() === namaLama.toLowerCase()) {
          operasi.push({ tipe: "update", ref: d.ref, data: { mapel: bersihBaru } });
        }
      });
    }

    // Koleksi dengan ID berbasis slug mapel: tulis ID baru + hapus ID lama
    const koleksiSlug = ["pengaturanNilai", "remedialPengayaan", "targetKurikulum"];
    for (const namaKol of koleksiSlug) {
      const snap = await getDocs(collection(db, "users", uid, namaKol));
      snap.docs.forEach((d) => {
        const data = d.data();
        if (String(data.mapel || "").toLowerCase() === namaLama.toLowerCase()) {
          const idBaru =
            namaKol === "pengaturanNilai"
              ? `${data.kelasId}_${slugTeks(bersihBaru)}`
              : `${data.kelasId}_${slugTeks(bersihBaru)}_s${Number(data.semester) || 1}`;
          if (idBaru !== d.id) {
            operasi.push({
              tipe: "set",
              ref: doc(db, "users", uid, namaKol, idBaru),
              data: { ...data, mapel: bersihBaru, updatedAt: serverTimestamp() },
            });
            operasi.push({ tipe: "delete", ref: d.ref });
          } else {
            operasi.push({ tipe: "update", ref: d.ref, data: { mapel: bersihBaru } });
          }
        }
      });
    }

    // Eksekusi batch per 350 operasi
    for (let i = 0; i < operasi.length; i += 350) {
      const batch = writeBatch(db);
      operasi.slice(i, i + 350).forEach((op) => {
        if (op.tipe === "update") batch.update(op.ref, op.data);
        if (op.tipe === "set") batch.set(op.ref, op.data, { merge: true });
        if (op.tipe === "delete") batch.delete(op.ref);
      });
      await batch.commit();
    }
    jumlahDiperbarui = operasi.filter((o) => o.tipe !== "delete").length;
  }

  return { ...resSimpan, jumlahDiperbarui };
}

export async function resetMapelBawaan(uid) {
  return simpanDaftarMapel(uid, DAFTAR_MAPEL_BAWAAN);
}
