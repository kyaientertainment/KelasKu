import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  ambilTahunAjaran,
  ambilKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import { ambilHariLiburKegiatan } from "@/lib/hariLiburService";
import { ambilJadwalMengajarGuru } from "@/lib/jadwalGuruService";

// Ambil seluruh data ringkas yang dibutuhkan Dashboard secara paralel (hemat baca Firestore)
export async function muatDataDashboard(uid) {
  const [
    daftarTA,
    jadwalGuru,
    hariLibur,
    snapKelas,
    snapJurnal,
    snapTugas,
  ] = await Promise.all([
    ambilTahunAjaran(uid).catch(() => []),
    ambilJadwalMengajarGuru(uid).catch(() => []),
    ambilHariLiburKegiatan(uid).catch(() => []),
    getDocs(collection(db, "users", uid, "kelas")).catch(() => ({ docs: [] })),
    getDocs(collection(db, "users", uid, "jurnalMengajar")).catch(() => ({ docs: [] })),
    getDocs(collection(db, "users", uid, "tugas")).catch(() => ({ docs: [] })),
  ]);

  const semuaKelas = snapKelas.docs.map((d) => ({ id: d.id, ...d.data() }));
  const semuaJurnal = snapJurnal.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
  const semuaTugas = snapTugas.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));

  // Jika belum ada jadwal di jadwalMengajarGuru, siapkan fallback cek jadwalPelajaran
  let jadwalFallback = [];
  if (jadwalGuru.length === 0) {
    try {
      const snapJP = await getDocs(collection(db, "users", uid, "jadwalPelajaran"));
      jadwalFallback = snapJP.docs.map((d) => {
        const data = d.data();
        const kls = semuaKelas.find((k) => k.id === data.kelasId);
        return {
          id: d.id,
          hari: data.hari || "Senin",
          jamKe: data.jamKe || "",
          waktu: "",
          kelasId: data.kelasId || "",
          namaKelas: kls?.nama || "Kelas",
          tahunAjaranId: data.tahunAjaranId || kls?.tahunAjaranId || "",
          mapel: data.mapel || "",
          catatan: data.catatan || "",
          sumber: "walikelas",
        };
      });
    } catch {
      jadwalFallback = [];
    }
  }

  return {
    daftarTA,
    semuaKelas,
    jadwalGuru,
    jadwalFallback,
    hariLibur,
    semuaJurnal,
    semuaTugas,
  };
}

// Cari materi terakhir yang diajarkan untuk pasangan kelasId + mapel
export function cariJurnalTerakhir(semuaJurnal = [], kelasId, mapel) {
  const targetMapel = String(mapel || "").trim().toLowerCase();
  if (!kelasId || !targetMapel) return null;

  const cocok = semuaJurnal
    .filter(
      (j) =>
        j.kelasId === kelasId &&
        String(j.mapel || "").trim().toLowerCase() === targetMapel
    )
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));

  return cocok[0] || null;
}

// Cari Tugas Rumah (PR) aktif untuk pasangan kelasId + mapel pada tanggal acuan
// Kriteria PR aktif:
// 1. Memiliki tenggat >= tanggalAcuan (masih berjalan), ATAU
// 2. Belum semua siswa menyelesaikan tugas (jika statusSiswa ada), ATAU
// 3. Jika tanpa tenggat, tugas terbaru dalam 14 hari terakhir yang belum tuntas penuh.
export function cariTugasAktif(semuaTugas = [], kelasId, mapel, tanggalAcuan) {
  const targetMapel = String(mapel || "").trim().toLowerCase();
  if (!kelasId || !targetMapel) return [];

  const cocok = semuaTugas.filter(
    (t) =>
      t.kelasId === kelasId &&
      String(t.mapel || "").trim().toLowerCase() === targetMapel
  );

  const aktif = cocok.filter((t) => {
    const entries = Object.values(t.statusSiswa || {});
    const totalSiswa = entries.length;
    const selesaiCount = entries.filter((e) => e?.selesai).length;
    const semuaTuntas = totalSiswa > 0 && selesaiCount >= totalSiswa;

    if (t.tenggat && tanggalAcuan) {
      if (t.tenggat >= tanggalAcuan && !semuaTuntas) return true;
      if (t.tenggat >= tanggalAcuan && totalSiswa === 0) return true;
    }

    // Jika tidak ada tenggat atau tenggat sudah lewat tetapi masih banyak yang belum selesai (dibuat <= 14 hari lalu)
    if (!semuaTuntas && t.tanggal && tanggalAcuan) {
      const diffMs =
        new Date(tanggalAcuan + "T00:00:00") - new Date(t.tanggal + "T00:00:00");
      const diffHari = diffMs / (1000 * 60 * 60 * 24);
      if (diffHari >= -1 && diffHari <= 14) return true;
    }
    return false;
  });

  // Urutkan berdasarkan tenggat terdekat dulu, lalu tanggal terbaru
  return aktif
    .map((t) => {
      const entries = Object.values(t.statusSiswa || {});
      const selesai = entries.filter((e) => e?.selesai).length;
      const total = entries.length;
      return {
        ...t,
        selesai,
        total,
        lewatTenggat: Boolean(t.tenggat && tanggalAcuan && t.tenggat < tanggalAcuan),
      };
    })
    .sort((a, b) => {
      if (a.tenggat && b.tenggat) return a.tenggat < b.tenggat ? -1 : 1;
      if (a.tenggat) return -1;
      if (b.tenggat) return 1;
      return (a.tanggal || "") < (b.tanggal || "") ? 1 : -1;
    });
}
