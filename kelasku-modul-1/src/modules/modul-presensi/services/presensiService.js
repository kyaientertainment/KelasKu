import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// Menggunakan fungsi baca dari Modul 1 agar tidak menduplikasi logika database
export {
  ambilTahunAjaran,
  ambilKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";

// Ambil tanggal hari ini sesuai zona waktu perangkat (bukan UTC agar WIB akurat)
export function getTanggalHariIni() {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
  const hari = String(sekarang.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

export function getBulanDariTanggal(tanggal) {
  return tanggal ? tanggal.slice(0, 7) : getTanggalHariIni().slice(0, 7);
}

// Kalender Pendidikan MI/SD: Jul-Des = Semester 1 (Ganjil), Jan-Jun = Semester 2 (Genap)
export function getSemesterDariTanggal(tanggal) {
  const bulan = Number((tanggal || getTanggalHariIni()).split("-")[1]);
  return bulan >= 7 ? 1 : 2;
}

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const NAMA_HARI = [
  "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu",
];

export function formatTanggalIndonesia(tanggal) {
  if (!tanggal) return "";
  const [y, m, d] = tanggal.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${NAMA_HARI[dt.getDay()]}, ${d} ${NAMA_BULAN[m - 1]} ${y}`;
}

export function formatBulanIndonesia(bulanStr) {
  if (!bulanStr) return "";
  const [y, m] = bulanStr.split("-").map(Number);
  return `${NAMA_BULAN[m - 1]} ${y}`;
}

// Ambil seluruh siswa dalam kelas (termasuk yang diarsipkan agar rekap lama tidak error)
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

// Ambil seluruh dokumen presensi untuk 1 kelas (1 field query = bebas error composite index)
export async function ambilPresensiKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "presensi"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
}

// Hemat kuota: 1 kelas pada 1 tanggal disimpan dalam 1 dokumen saja
export async function simpanPresensiHarian(
  uid,
  { kelasId, tahunAjaranId, tanggal, catatanSiswa }
) {
  const docId = `${kelasId}_${tanggal}`;
  const ref = doc(db, "users", uid, "presensi", docId);
  const bulan = getBulanDariTanggal(tanggal);
  const semester = getSemesterDariTanggal(tanggal);

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    tanggal,
    bulan,
    semester,
    catatanSiswa,
    updatedAt: serverTimestamp(),
  };

  // Mode Offline: tulis ke penyimpanan lokal Firestore tanpa menunggu server
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setDoc(ref, payload, { merge: true }).catch(() => {});
    return { offline: true, docId, payload: { ...payload, id: docId } };
  }

  // Jika sinyal lemah, tetap kembalikan status tersimpan lokal setelah 5 detik
  let selesaiServer = false;
  const tulisPromise = setDoc(ref, payload, { merge: true }).then(() => {
    selesaiServer = true;
  });

  const timeoutPromise = new Promise((resolve) =>
    setTimeout(() => resolve("timeout"), 5000)
  );

  await Promise.race([tulisPromise, timeoutPromise]);

  return {
    offline: !selesaiServer,
    docId,
    payload: { ...payload, id: docId },
  };
}

// Hitung jumlah Alpa tiap siswa pada 1 bulan tertentu (untuk penanda dini di tab Input)
export function hitungAlpaBulanMap(semuaDokumen, bulan) {
  const dokBulan = semuaDokumen.filter(
    (d) => (d.bulan || getBulanDariTanggal(d.tanggal)) === bulan
  );
  const alpaMap = {};
  dokBulan.forEach((dok) => {
    Object.entries(dok.catatanSiswa || {}).forEach(([siswaId, data]) => {
      if (data?.status === "A") {
        alpaMap[siswaId] = (alpaMap[siswaId] || 0) + 1;
      }
    });
  });
  return alpaMap;
}

// Aturan Early Warning sesuai PRD:
// Alpa > 3 kali dalam sebulan => merah; 2–3 kali => kuning (waspada)
export function tentukanLevelPeringatan(maxAlpaSebulan) {
  if (maxAlpaSebulan > 3) return "merah";
  if (maxAlpaSebulan >= 2) return "kuning";
  return "normal";
}

// Kalkulasi rekap otomatis H/S/I/A + persentase kehadiran + Early Warning
export function hitungRekapPresensi({ daftarDokumen, daftarSiswaSemua }) {
  const peta = {};

  // Masukkan semua siswa di kelas (aktif & diarsipkan jika punya riwayat)
  daftarSiswaSemua.forEach((s) => {
    peta[s.id] = {
      id: s.id,
      nama: s.nama,
      diarsipkan: Boolean(s.diarsipkan),
      H: 0,
      S: 0,
      I: 0,
      A: 0,
      alpaPerBulan: {},
    };
  });

  let totalH = 0;
  let totalS = 0;
  let totalI = 0;
  let totalA = 0;

  daftarDokumen.forEach((dok) => {
    const bln = dok.bulan || getBulanDariTanggal(dok.tanggal);
    Object.entries(dok.catatanSiswa || {}).forEach(([siswaId, entry]) => {
      const status = entry?.status;
      if (!["H", "S", "I", "A"].includes(status)) return;

      // Tangani aman jika siswa sudah tidak ada di daftar siswa
      if (!peta[siswaId]) {
        peta[siswaId] = {
          id: siswaId,
          nama: entry?.nama || "Siswa (Diarsipkan)",
          diarsipkan: true,
          H: 0,
          S: 0,
          I: 0,
          A: 0,
          alpaPerBulan: {},
        };
      }

      peta[siswaId][status] += 1;
      if (status === "H") totalH += 1;
      if (status === "S") totalS += 1;
      if (status === "I") totalI += 1;
      if (status === "A") {
        totalA += 1;
        peta[siswaId].alpaPerBulan[bln] =
          (peta[siswaId].alpaPerBulan[bln] || 0) + 1;
      }
    });
  });

  const baris = Object.values(peta)
    // Sembunyikan siswa diarsipkan yang tidak memiliki catatan sama sekali di periode ini
    .filter((b) => !b.diarsipkan || b.H + b.S + b.I + b.A > 0)
    .map((b) => {
      const total = b.H + b.S + b.I + b.A;
      const persentase = total > 0 ? Math.round((b.H / total) * 100) : 0;
      const nilaiAlpaBulanan = Object.values(b.alpaPerBulan);
      const maxAlpaSebulan =
        nilaiAlpaBulanan.length > 0 ? Math.max(...nilaiAlpaBulanan) : 0;
      const levelPeringatan = tentukanLevelPeringatan(maxAlpaSebulan);

      return {
        ...b,
        total,
        persentase,
        maxAlpaSebulan,
        levelPeringatan,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const totalCatatan = totalH + totalS + totalI + totalA;
  const rataKehadiran =
    totalCatatan > 0 ? Math.round((totalH / totalCatatan) * 100) : 0;
  const jumlahMerah = baris.filter((b) => b.levelPeringatan === "merah").length;
  const jumlahKuning = baris.filter((b) => b.levelPeringatan === "kuning").length;

  return {
    baris,
    jumlahHari: daftarDokumen.length,
    rataKehadiran,
    totalH,
    totalS,
    totalI,
    totalA,
    jumlahMerah,
    jumlahKuning,
  };
}
