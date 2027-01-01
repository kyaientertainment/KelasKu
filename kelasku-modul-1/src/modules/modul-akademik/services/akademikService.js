import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { ambilLogoDataUrlUntukCetak } from "@/lib/logoHelper";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export {
  ambilTahunAjaran,
  ambilKelas,
  ambilSemuaSiswaKelas,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";

export {
  getTanggalHariIni,
  getBulanDariTanggal,
  getSemesterDariTanggal,
  formatTanggalIndonesia,
  formatBulanIndonesia,
} from "@/modules/modul-presensi/services/presensiService";

export const KATEGORI_NILAI = ["Formatif", "Sumatif", "STS", "SAS"];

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

export const BOBOT_BAWAAN = {
  Formatif: 20,
  Sumatif: 30,
  STS: 25,
  SAS: 25,
  KATEGORI_NILAI,
  BOBOT_BAWAAN,
  KKTP_BAWAAN,
  hitungRekapNilaiAkhir,
} from "./akademikService";

const URUTAN_KATEGORI = {
  Formatif: 1,
  Sumatif: 2,
  STS: 3,
  SAS: 4,
};

export const KKTP_BAWAAN = 75;
const MAKS_PENILAIAN_PER_LEMBAR_PDF = 5;

// Membuat ID aman dari nama mapel (hindari spasi/simbol di path Firestore)
export function slugMapel(mapel) {
  return String(mapel || "umum")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "umum";
function bersihkanNamaFile(teks) {
  return (
    String(teks || "Data")
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Data"
  );
}

function formatTanggalSingkat(tgl) {
  if (!tgl) return "-";
  const cocok = String(tgl).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return String(tgl);
  return `${cocok[3]}/${cocok[2]}/${cocok[1]}`;
}

// Helper tulis dengan dukungan mode offline / sinyal lemah
async function tulisDenganOffline(operasiPromise) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    operasiPromise.catch(() => {});
    return { offline: true };
function formatTanggalPanjangIndonesia() {
  return new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Pisahkan "TP 1.1 — Deskripsi..." menjadi 2 baris agar lebih mudah dibaca
function rapikanTeksTp(tpCatatan) {
  const bersih = String(tpCatatan || "").trim();
  if (!bersih) return "TP belum diisi";
  if (bersih.includes(" — ")) {
    const idx = bersih.indexOf(" — ");
    const kode = bersih.slice(0, idx).trim();
    const desk = bersih.slice(idx + 3).trim();
    if (kode && desk) return `${kode}\n${desk}`;
}
  return bersih;
}

function ambilAngkaNilai(entry) {
  const raw = entry?.nilai;
  if (raw === "" || raw === null || raw === undefined) return null;
  const num = Number(raw);
  return Number.isNaN(num) ? null : num;
}

  let selesaiServer = false;
  const wrapped = operasiPromise.then(() => {
    selesaiServer = true;
function urutkanDanLabeliAsesmen(daftarAsesmen) {
  const urut = [...(daftarAsesmen || [])].sort((a, b) => {
    const ka = URUTAN_KATEGORI[a.kategori] || 99;
    const kb = URUTAN_KATEGORI[b.kategori] || 99;
    if (ka !== kb) return ka - kb;
    const ta = String(a.tanggal || "");
    const tb = String(b.tanggal || "");
    if (ta !== tb) return ta.localeCompare(tb);
    return String(a.judul || "").localeCompare(String(b.judul || ""), "id", {
      numeric: true,
    });
  });

  const totalPerKat = {};
  urut.forEach((a) => {
    const k = a.kategori || "Nilai";
    totalPerKat[k] = (totalPerKat[k] || 0) + 1;
  });

  const counterPerKat = {};
  return urut.map((a) => {
    const k = a.kategori || "Nilai";
    counterPerKat[k] = (counterPerKat[k] || 0) + 1;
    const prefix = k === "Formatif" ? "F" : k === "Sumatif" ? "S" : k;
    const kodeKolom =
      totalPerKat[k] > 1 || k === "Formatif" || k === "Sumatif"
        ? `${prefix}${counterPerKat[k]}`
        : prefix;
    return { ...a, kodeKolom };
});
  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve("timeout"), 5000)
  );
  await Promise.race([wrapped, timeout]);
  return { offline: !selesaiServer };
}

// ==========================================================
// FITUR #9 & #10: BUKU NILAI & PENGATURAN BOBOT / KKTP
// ==========================================================
export async function ambilPengaturanNilaiKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "pengaturanNilai"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
function hitungRingkasanAngka(daftarAngka) {
  const valid = daftarAngka.filter((v) => v !== null && !Number.isNaN(v));
  if (valid.length === 0) {
    return { rata: null, tertinggi: null, terendah: null, jumlah: 0 };
  }
  const total = valid.reduce((acc, v) => acc + v, 0);
  return {
    rata: Math.round((total / valid.length) * 10) / 10,
    tertinggi: Math.max(...valid),
    terendah: Math.min(...valid),
    jumlah: valid.length,
  };
}

export async function simpanPengaturanNilai(
  uid,
  { kelasId, tahunAjaranId, mapel, kktp, bobot }
) {
  const docId = `${kelasId}_${slugMapel(mapel)}`;
  const ref = doc(db, "users", uid, "pengaturanNilai", docId);
  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    mapel: mapel.trim(),
    kktp: Number(kktp) || KKTP_BAWAAN,
    bobot: {
      Formatif: Math.max(0, Number(bobot.Formatif) || 0),
      Sumatif: Math.max(0, Number(bobot.Sumatif) || 0),
      STS: Math.max(0, Number(bobot.STS) || 0),
      SAS: Math.max(0, Number(bobot.SAS) || 0),
function siapkanDatasetEkspor({
  semuaSiswa,
  daftarAsesmen,
  bobot,
  kktp,
}) {
  const bobotFinal = { ...BOBOT_BAWAAN, ...(bobot || {}) };
  const kktpNum = Number(kktp) || KKTP_BAWAAN;
  const asesmenBerlabel = urutkanDanLabeliAsesmen(daftarAsesmen);

  const rekap = hitungRekapNilaiAkhir({
    daftarSiswaSemua: semuaSiswa || [],
    daftarAsesmen: asesmenBerlabel,
    bobot: bobotFinal,
    kktp: kktpNum,
  });

  const statPerAsesmen = {};
  asesmenBerlabel.forEach((a) => {
    const nilaiList = rekap.baris.map((b) =>
      ambilAngkaNilai(a.skorSiswa?.[b.id])
    );
    statPerAsesmen[a.id] = hitungRingkasanAngka(nilaiList);
  });

  const statPerKategori = {};
  KATEGORI_NILAI.forEach((kat) => {
    const nilaiList = rekap.baris.map((b) =>
      b.rata[kat] === null || b.rata[kat] === undefined ? null : Number(b.rata[kat])
    );
    statPerKategori[kat] = hitungRingkasanAngka(nilaiList);
  });

  const statAkhir = hitungRingkasanAngka(
    rekap.baris.map((b) =>
      b.nilaiAkhir === null || b.nilaiAkhir === undefined
        ? null
        : Number(b.nilaiAkhir)
    )
  );

  return {
    bobotFinal,
    kktpNum,
    asesmenBerlabel,
    rekap,
    stat: {
      perAsesmen: statPerAsesmen,
      perKategori: statPerKategori,
      akhir: statAkhir,
},
    updatedAt: serverTimestamp(),
};
}

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: docId } };
function warnaHeaderKategori(kategori) {
  if (kategori === "Formatif") return [224, 242, 254]; // sky-100
  if (kategori === "Sumatif") return [224, 231, 255]; // indigo-100
  if (kategori === "STS") return [254, 243, 199]; // amber-100
  if (kategori === "SAS") return [243, 232, 255]; // purple-100
  return [241, 245, 249];
}

export async function ambilAsesmenKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "nilaiAsesmen"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
function buatTeksStatus(status) {
  if (status === "tuntas") return "Tuntas";
  if (status === "remedial") return "Remedial";
  return "Belum";
}

// 1 asesmen (berisi nilai seluruh siswa) = 1 dokumen (hemat kuota Spark Plan)
export async function simpanAsesmen(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, kategori, judul, tanggal, tpCatatan, skorSiswa }
function labelBobotRingkas(bobot) {
  return `F ${Number(bobot.Formatif) || 0}% • S ${Number(bobot.Sumatif) || 0}% • STS ${Number(bobot.STS) || 0}% • SAS ${Number(bobot.SAS) || 0}%`;
}

async function gambarKopPdfLandscape(
  docPdf,
  logoData,
  { namaSekolah, judulLaporan, subJudul, subJudul2 }
) {
  const ref = id
    ? doc(db, "users", uid, "nilaiAsesmen", id)
    : doc(collection(db, "users", uid, "nilaiAsesmen"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    kategori,
    judul: judul.trim(),
    tanggal,
    tpCatatan: (tpCatatan || "").trim(),
    skorSiswa: skorSiswa || {},
    updatedAt: serverTimestamp(),
  };
  const pageWidth = docPdf.internal.pageSize.getWidth();

  if (logoData) {
    try {
      const formatGambar =
        logoData.startsWith("data:image/jpeg") ||
        logoData.startsWith("data:image/jpg")
          ? "JPEG"
          : "PNG";
      docPdf.addImage(logoData, formatGambar, 12, 7.5, 17.5, 17.5);
    } catch {
      // Abaikan jika format logo tidak didukung jsPDF
    }
  }

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(13);
  docPdf.text(
    String(namaSekolah || "MI Salafiyah Wareng").toUpperCase(),
    pageWidth / 2,
    12.5,
    { align: "center" }
  );

  docPdf.setFontSize(10.5);
  docPdf.text(judulLaporan, pageWidth / 2, 18.2, { align: "center" });

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8.2);
  docPdf.text(subJudul, pageWidth / 2, 23.2, { align: "center" });

  if (subJudul2) {
    docPdf.setFontSize(7.5);
    docPdf.setTextColor(71, 85, 105);
    docPdf.text(subJudul2, pageWidth / 2, 27.2, { align: "center" });
    docPdf.setTextColor(15, 23, 42);
  }

  docPdf.setDrawColor(15, 23, 42);
  docPdf.setLineWidth(0.6);
  docPdf.line(10, 29.8, pageWidth - 10, 29.8);
  docPdf.setLineWidth(0.2);
  docPdf.line(10, 30.8, pageWidth - 10, 30.8);

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
  return 34;
}

export async function hapusAsesmen(uid, asesmenId) {
  const ref = doc(db, "users", uid, "nilaiAsesmen", asesmenId);
  return tulisDenganOffline(deleteDoc(ref));
function gambarTandaTanganLandscape(docPdf, profil) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const namaSekolah = profil?.namaSekolah || "MI Salafiyah Wareng";
  const namaGuru = profil?.namaGuru || "_____________________";
  const namaKepala = profil?.namaKepalaSekolah || "_____________________";

  let y = (docPdf.lastAutoTable?.finalY || 120) + 10;
  if (y + 34 > pageHeight - 10) {
    docPdf.addPage();
    y = 20;
  }

  const tgl = formatTanggalPanjangIndonesia();
  const xKiri = 22;
  const xKanan = pageWidth - 84;

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9);

  // Kolom Kiri: Kepala Sekolah / Madrasah
  docPdf.text("Mengetahui,", xKiri, y);
  docPdf.text("Kepala Sekolah / Madrasah,", xKiri, y + 4.5);
  docPdf.setFont("helvetica", "bold");
  docPdf.text(namaKepala, xKiri, y + 23.5);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8);
  docPdf.text(namaSekolah, xKiri, y + 27.8);

  // Kolom Kanan: Guru Kelas / Mapel
  docPdf.setFontSize(9);
  docPdf.text(tgl, xKanan, y);
  docPdf.text("Guru Mata Pelajaran / Kelas,", xKanan, y + 4.5);
  docPdf.setFont("helvetica", "bold");
  docPdf.text(namaGuru, xKanan, y + 23.5);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8);
  docPdf.text(namaSekolah, xKanan, y + 27.8);
}

// Kalkulator Nilai Akhir proporsional berdasarkan kategori yang sudah diisi
export function hitungRekapNilaiAkhir({
  daftarSiswaSemua,
// ==========================================================
// EKSPOR PDF LANDSCAPE (Opsi B: TP Lengkap di Sub-Header Kolom)
// ==========================================================
export async function exportNilaiLengkapPdf({
  profil,
  namaTA = "-",
  namaKelas = "Kelas",
  mapel = "Mata Pelajaran",
  semester = 1,
  bobot,
  kktp,
  semuaSiswa,
daftarAsesmen,
  bobot = BOBOT_BAWAAN,
  kktp = KKTP_BAWAAN,
}) {
  const peta = {};

  daftarSiswaSemua.forEach((s) => {
    peta[s.id] = {
      id: s.id,
      nama: s.nama,
      diarsipkan: Boolean(s.diarsipkan),
      Formatif: [],
      Sumatif: [],
      STS: [],
      SAS: [],
    };
  const { bobotFinal, kktpNum, asesmenBerlabel, rekap, stat } =
    siapkanDatasetEkspor({
      semuaSiswa,
      daftarAsesmen,
      bobot,
      kktp,
    });

  if (asesmenBerlabel.length === 0) {
    throw new Error("Belum ada penilaian yang dibuat untuk diekspor.");
  }
  if (rekap.baris.length === 0) {
    throw new Error("Belum ada data siswa di kelas ini.");
  }

  const docPdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
});

  daftarAsesmen.forEach((a) => {
    if (!KATEGORI_NILAI.includes(a.kategori)) return;
    Object.entries(a.skorSiswa || {}).forEach(([sid, entry]) => {
      const nilaiNum = entry?.nilai;
      if (nilaiNum === "" || nilaiNum === null || nilaiNum === undefined) return;
      const angka = Number(nilaiNum);
      if (Number.isNaN(angka)) return;

      if (!peta[sid]) {
        peta[sid] = {
          id: sid,
          nama: entry?.nama || "Siswa (Diarsipkan)",
          diarsipkan: true,
          Formatif: [],
          Sumatif: [],
          STS: [],
          SAS: [],
        };
  const namaSekolah = profil?.namaSekolah || "MI Salafiyah Wareng";
  const logoData = await ambilLogoDataUrlUntukCetak(profil?.logoUrl);
  const labelSem = Number(semester) === 1 ? "Ganjil" : "Genap";

  const chunks = [];
  for (
    let i = 0;
    i < asesmenBerlabel.length;
    i += MAKS_PENILAIAN_PER_LEMBAR_PDF
  ) {
    chunks.push(asesmenBerlabel.slice(i, i + MAKS_PENILAIAN_PER_LEMBAR_PDF));
  }

  const usableWidth = 277; // A4 Landscape 297mm - margin kiri 10mm - kanan 10mm
  const lebarNo = 8;
  const lebarNama = 42;
  const lebarKat = 11;
  const lebarAkhir = 13;
  const lebarStatus = 16;
  const lebarRingkasanKanan = lebarKat * 4 + lebarAkhir + lebarStatus; // 73mm

  const daftarBarisRingkasan = [
    {
      label: "Rata-rata Kelas",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].rata ?? "-",
      ambilKat: (k) => stat.perKategori[k].rata ?? "-",
      ambilAkhir: () => stat.akhir.rata ?? "-",
      ambilStatus: () => "-",
    },
    {
      label: "Nilai Tertinggi",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].tertinggi ?? "-",
      ambilKat: (k) => stat.perKategori[k].tertinggi ?? "-",
      ambilAkhir: () => stat.akhir.tertinggi ?? "-",
      ambilStatus: () => "-",
    },
    {
      label: "Nilai Terendah",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].terendah ?? "-",
      ambilKat: (k) => stat.perKategori[k].terendah ?? "-",
      ambilAkhir: () => stat.akhir.terendah ?? "-",
      ambilStatus: () => "-",
    },
    {
      label: "Jumlah Dinilai",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].jumlah,
      ambilKat: (k) => stat.perKategori[k].jumlah,
      ambilAkhir: () => stat.akhir.jumlah,
      ambilStatus: () => `T:${rekap.jumlahTuntas} R:${rekap.jumlahRemedial}`,
    },
  ];

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    if (cIdx > 0) docPdf.addPage();

    const chunkAsesmen = chunks[cIdx];
    const isLastChunk = cIdx === chunks.length - 1;
    const sisaLebar =
      usableWidth - lebarNo - lebarNama - (isLastChunk ? lebarRingkasanKanan : 0);
    const lebarAsesmen = sisaLebar / chunkAsesmen.length;

    const infoLembar =
      chunks.length > 1 ? `  |  Lembar Kolom ${cIdx + 1}/${chunks.length}` : "";

    const startY = await gambarKopPdfLandscape(docPdf, logoData, {
      namaSekolah,
      judulLaporan: `DAFTAR NILAI MATA PELAJARAN — ${String(mapel).toUpperCase()}`,
      subJudul: `Kelas: ${namaKelas}  |  Tahun Ajaran: ${namaTA}  |  Semester ${semester} (${labelSem})  |  KKTP: ${kktpNum}`,
      subJudul2: `Bobot: ${labelBobotRingkas(bobotFinal)}  |  Total Penilaian: ${asesmenBerlabel.length}${infoLembar}`,
    });

    // Header 3 baris (Opsi B): Baris 1 Judul, Baris 2 Kategori & Tanggal, Baris 3 TP Lengkap
    const headRow1 = [
      {
        content: "No",
        rowSpan: 3,
        styles: { halign: "center", valign: "middle" },
      },
      {
        content: "Nama Siswa",
        rowSpan: 3,
        styles: { halign: "left", valign: "middle" },
      },
      ...chunkAsesmen.map((a) => ({
        content: `${a.kodeKolom}\n${a.judul}`,
        styles: { halign: "center", valign: "middle", fontSize: 7.2 },
      })),
    ];

    const headRow2 = [
      ...chunkAsesmen.map((a) => ({
        content: `${a.kategori} • ${formatTanggalSingkat(a.tanggal)}`,
        styles: {
          halign: "center",
          valign: "middle",
          fontStyle: "bold",
          fontSize: 6.2,
          fillColor: warnaHeaderKategori(a.kategori),
          textColor: [30, 41, 59],
          cellPadding: 1.2,
        },
      })),
    ];

    const headRow3 = [
      ...chunkAsesmen.map((a) => ({
        content: `TP: ${rapikanTeksTp(a.tpCatatan)}`,
        styles: {
          halign: "left",
          valign: "top",
          fontStyle: "normal",
          fontSize: 6,
          fillColor: [240, 253, 244],
          textColor: [30, 41, 59],
          cellPadding: 1.5,
        },
      })),
    ];

    if (isLastChunk) {
      headRow1.push(
        {
          content: "Rata-rata Kategori",
          colSpan: 4,
          styles: { halign: "center", valign: "middle", fontSize: 6.8 },
        },
        {
          content: "Nilai\nAkhir",
          rowSpan: 3,
          styles: { halign: "center", valign: "middle", fontSize: 7 },
        },
        {
          content: "Status",
          rowSpan: 3,
          styles: { halign: "center", valign: "middle", fontSize: 7 },
        }
      );

      headRow2.push(
        {
          content: "F",
          rowSpan: 2,
          styles: {
            halign: "center",
            valign: "middle",
            fillColor: [224, 242, 254],
            textColor: [7, 89, 133],
            fontSize: 6.8,
          },
        },
        {
          content: "S",
          rowSpan: 2,
          styles: {
            halign: "center",
            valign: "middle",
            fillColor: [224, 231, 255],
            textColor: [55, 48, 163],
            fontSize: 6.8,
          },
        },
        {
          content: "STS",
          rowSpan: 2,
          styles: {
            halign: "center",
            valign: "middle",
            fillColor: [254, 243, 199],
            textColor: [146, 64, 14],
            fontSize: 6.5,
          },
        },
        {
          content: "SAS",
          rowSpan: 2,
          styles: {
            halign: "center",
            valign: "middle",
            fillColor: [243, 232, 255],
            textColor: [107, 33, 168],
            fontSize: 6.5,
          },
        }
      );
    }

    const bodySiswa = rekap.baris.map((b, idx) => {
      const baris = [
        idx + 1,
        b.diarsipkan ? `${b.nama} (Arsip)` : b.nama,
        ...chunkAsesmen.map((a) => {
          const val = ambilAngkaNilai(a.skorSiswa?.[b.id]);
          return val === null ? "-" : val;
        }),
      ];

      if (isLastChunk) {
        baris.push(
          b.rata.Formatif ?? "-",
          b.rata.Sumatif ?? "-",
          b.rata.STS ?? "-",
          b.rata.SAS ?? "-",
          b.nilaiAkhir ?? "-",
          buatTeksStatus(b.status)
        );
}
      peta[sid][a.kategori].push(angka);

      return baris;
});
  });

  const kategoriAdaData = KATEGORI_NILAI.filter((kat) =>
    daftarAsesmen.some((a) => a.kategori === kat)
  );
  const totalBobotPengaturan = KATEGORI_NILAI.reduce(
    (sum, k) => sum + (Number(bobot[k]) || 0),
    0
  );
    const bodyRingkasan = daftarBarisRingkasan.map((sr) => [
      {
        content: sr.label,
        colSpan: 2,
        styles: { halign: "right", fontStyle: "bold" },
      },
      ...chunkAsesmen.map((a) => ({
        content: String(sr.ambilAsesmen(a)),
        styles: { halign: "center", fontStyle: "bold" },
      })),
      ...(isLastChunk
        ? [
            ...KATEGORI_NILAI.map((k) => ({
              content: String(sr.ambilKat(k)),
              styles: { halign: "center", fontStyle: "bold" },
            })),
            {
              content: String(sr.ambilAkhir()),
              styles: { halign: "center", fontStyle: "bold" },
            },
            {
              content: sr.ambilStatus(),
              styles: { halign: "center", fontStyle: "bold", fontSize: 6.2 },
            },
          ]
        : []),
    ]);

    const columnStyles = {
      0: { halign: "center", cellWidth: lebarNo },
      1: { halign: "left", cellWidth: lebarNama },
    };
    chunkAsesmen.forEach((_, idx) => {
      columnStyles[2 + idx] = { halign: "center", cellWidth: lebarAsesmen };
    });

    const idxMulaiRingkasan = 2 + chunkAsesmen.length;
    if (isLastChunk) {
      KATEGORI_NILAI.forEach((_, idx) => {
        columnStyles[idxMulaiRingkasan + idx] = {
          halign: "center",
          cellWidth: lebarKat,
        };
      });
      columnStyles[idxMulaiRingkasan + 4] = {
        halign: "center",
        cellWidth: lebarAkhir,
      };
      columnStyles[idxMulaiRingkasan + 5] = {
        halign: "center",
        cellWidth: lebarStatus,
      };
    }

    autoTable(docPdf, {
      startY,
      margin: { top: 14, left: 10, right: 10, bottom: 13 },
      head: [headRow1, headRow2, headRow3],
      body: [...bodySiswa, ...bodyRingkasan],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        overflow: "linebreak",
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [4, 120, 87],
        textColor: 255,
        fontStyle: "bold",
        lineColor: [148, 163, 184],
        lineWidth: 0.25,
      },
      columnStyles,
      didParseCell(data) {
        if (data.section !== "body") return;

        // Baris statistik di bagian bawah
        if (data.row.index >= rekap.baris.length) {
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.textColor = [15, 23, 42];
          data.cell.styles.fontSize =
            isLastChunk && data.column.index === idxMulaiRingkasan + 5
              ? 6.1
              : 7;
          return;
        }

  const baris = Object.values(peta)
    .filter((b) => {
      const adaNilai = KATEGORI_NILAI.some((k) => b[k].length > 0);
      return !b.diarsipkan || adaNilai;
    })
    .map((b) => {
      const rata = {};
      let jumlahBerbobot = 0;
      let pembagiBobot = 0;
      let jumlahKategoriTerisi = 0;

      KATEGORI_NILAI.forEach((k) => {
        if (b[k].length > 0) {
          const avg = b[k].reduce((acc, v) => acc + v, 0) / b[k].length;
          rata[k] = Math.round(avg * 10) / 10;
          const w = Number(bobot[k]) || 0;
          if (w > 0) {
            jumlahBerbobot += avg * w;
            pembagiBobot += w;
        // Baris siswa: tandai merah jika skor < KKTP
        const col = data.column.index;
        if (col >= 2 && col < idxMulaiRingkasan) {
          const val = data.cell.raw;
          if (typeof val === "number" && val < kktpNum) {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fillColor = [254, 242, 242];
            data.cell.styles.fontStyle = "bold";
}
          jumlahKategoriTerisi += 1;
        } else {
          rata[k] = null;
}
      });

      const nilaiAkhir =
        pembagiBobot > 0
          ? Math.round((jumlahBerbobot / pembagiBobot) * 10) / 10
          : null;
        if (isLastChunk) {
          if (col === idxMulaiRingkasan + 4) {
            data.cell.styles.fontStyle = "bold";
            const val = data.cell.raw;
            if (typeof val === "number" && val < kktpNum) {
              data.cell.styles.textColor = [185, 28, 28];
            }
          }
          if (col === idxMulaiRingkasan + 5) {
            if (data.cell.raw === "Tuntas") {
              data.cell.styles.fillColor = [236, 253, 245];
              data.cell.styles.textColor = [6, 95, 70];
              data.cell.styles.fontStyle = "bold";
            } else if (data.cell.raw === "Remedial") {
              data.cell.styles.fillColor = [254, 242, 242];
              data.cell.styles.textColor = [185, 28, 28];
              data.cell.styles.fontStyle = "bold";
            }
          }
        }
      },
    });

      let status = "belum";
      if (nilaiAkhir !== null) {
        status = nilaiAkhir >= kktp ? "tuntas" : "remedial";
    if (isLastChunk) {
      if (rekap.isProporsional) {
        const yNote = (docPdf.lastAutoTable?.finalY || 120) + 5;
        docPdf.setFont("helvetica", "italic");
        docPdf.setFontSize(7.2);
        docPdf.setTextColor(71, 85, 105);
        docPdf.text(
          "* Nilai akhir dihitung secara proporsional dari kategori yang sudah memiliki nilai.",
          10,
          yNote
        );
}
      gambarTandaTanganLandscape(docPdf, profil);
    }
  }

      return {
        id: b.id,
        nama: b.nama,
        diarsipkan: b.diarsipkan,
        rata,
        nilaiAkhir,
        status,
        jumlahKategoriTerisi,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const dinilai = baris.filter((b) => b.nilaiAkhir !== null);
  const rataKelas =
    dinilai.length > 0
      ? Math.round(
          (dinilai.reduce((acc, b) => acc + b.nilaiAkhir, 0) / dinilai.length) * 10
        ) / 10
      : null;
  // Nomor halaman di bagian bawah setiap lembar
  const totalHalaman = docPdf.internal.getNumberOfPages();
  for (let i = 1; i <= totalHalaman; i++) {
    docPdf.setPage(i);
    const pw = docPdf.internal.pageSize.getWidth();
    const ph = docPdf.internal.pageSize.getHeight();
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(7);
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(
      `Dicetak dari KelasKu • ${namaSekolah} • Halaman ${i} dari ${totalHalaman}`,
      pw / 2,
      ph - 5,
      { align: "center" }
    );
  }

  return {
    baris,
    totalAsesmen: daftarAsesmen.length,
    kategoriAdaData,
    totalBobotPengaturan,
    rataKelas,
    jumlahTuntas: baris.filter((b) => b.status === "tuntas").length,
    jumlahRemedial: baris.filter((b) => b.status === "remedial").length,
    jumlahBelum: baris.filter((b) => b.status === "belum").length,
    isProporsional:
      baris.some((b) => b.jumlahKategoriTerisi > 0 && b.jumlahKategoriTerisi < 4) ||
      totalBobotPengaturan !== 100,
  };
  docPdf.save(
    `Daftar_Nilai_TP_${bersihkanNamaFile(namaKelas)}_${bersihkanNamaFile(mapel)}_S${semester}.pdf`
  );
}

// ==========================================================
// FITUR #11: JURNAL MENGAJAR HARIAN
// EKSPOR EXCEL (.xlsx) (Opsi B: TP Lengkap di Sub-Header Kolom)
// ==========================================================
export async function ambilJurnalKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "jurnalMengajar"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}
export function exportNilaiLengkapExcel({
  profil,
  namaTA = "-",
  namaKelas = "Kelas",
  mapel = "Mata Pelajaran",
  semester = 1,
  bobot,
  kktp,
  semuaSiswa,
  daftarAsesmen,
}) {
  const { bobotFinal, kktpNum, asesmenBerlabel, rekap, stat } =
    siapkanDatasetEkspor({
      semuaSiswa,
      daftarAsesmen,
      bobot,
      kktp,
    });

export async function simpanJurnal(
  uid,
  { id, kelasId, tahunAjaranId, semester, tanggal, jamPelajaran, mapel, materi, metode, refleksi }
) {
  const ref = id
    ? doc(db, "users", uid, "jurnalMengajar", id)
    : doc(collection(db, "users", uid, "jurnalMengajar"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    tanggal,
    jamPelajaran: (jamPelajaran || "").trim(),
    mapel: mapel.trim(),
    materi: materi.trim(),
    metode: (metode || "").trim(),
    refleksi: (refleksi || "").trim(),
    updatedAt: serverTimestamp(),
  };
  if (asesmenBerlabel.length === 0) {
    throw new Error("Belum ada penilaian yang dibuat untuk diekspor.");
  }
  if (rekap.baris.length === 0) {
    throw new Error("Belum ada data siswa di kelas ini.");
  }

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}
  const namaSekolah = profil?.namaSekolah || "MI Salafiyah Wareng";
  const namaGuru = profil?.namaGuru || "_____________________";
  const namaKepala = profil?.namaKepalaSekolah || "_____________________";
  const labelSem = Number(semester) === 1 ? "Ganjil" : "Genap";

  const jumlahAsesmen = asesmenBerlabel.length;
  const totalCols = 2 + jumlahAsesmen + 4 + 2;
  const lastCol = totalCols - 1;
  const colMulaiKat = 2 + jumlahAsesmen;

  const buatBarisKosong = () => new Array(totalCols).fill("");

  const rows = [];
  const merges = [];

  // Baris 0–2: Kop Sekolah & Identitas
  const rKop1 = buatBarisKosong();
  rKop1[0] = String(namaSekolah).toUpperCase();
  rows.push(rKop1);
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } });

  const rKop2 = buatBarisKosong();
  rKop2[0] = `DAFTAR NILAI MATA PELAJARAN — ${String(mapel).toUpperCase()}`;
  rows.push(rKop2);
  merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } });

  const rKop3 = buatBarisKosong();
  rKop3[0] = `Kelas: ${namaKelas} | Tahun Ajaran: ${namaTA} | Semester ${semester} (${labelSem}) | KKTP: ${kktpNum} | Bobot: ${labelBobotRingkas(bobotFinal)}`;
  rows.push(rKop3);
  merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } });

  // Baris 3: spasi kosong
  rows.push(buatBarisKosong());

  // Baris 4–6: Header 3 tingkat (Opsi B: Judul -> Kategori & Tanggal -> Deskripsi TP Lengkap)
  const header1 = buatBarisKosong();
  const header2 = buatBarisKosong();
  const header3 = buatBarisKosong();

  header1[0] = "No";
  header1[1] = "Nama Siswa";
  merges.push({ s: { r: 4, c: 0 }, e: { r: 6, c: 0 } });
  merges.push({ s: { r: 4, c: 1 }, e: { r: 6, c: 1 } });

  let maxBarisTp = 2;
  asesmenBerlabel.forEach((a, idx) => {
    const col = 2 + idx;
    header1[col] = `${a.kodeKolom} - ${a.judul}`;
    header2[col] = `${a.kategori} (${formatTanggalSingkat(a.tanggal)})`;
    const teksTp = `TP: ${rapikanTeksTp(a.tpCatatan)}`;
    header3[col] = teksTp;

    const estimasiBaris = teksTp
      .split("\n")
      .reduce((acc, line) => acc + Math.max(1, Math.ceil(line.length / 24)), 0);
    if (estimasiBaris > maxBarisTp) maxBarisTp = estimasiBaris;
  });

export async function hapusJurnal(uid, jurnalId) {
  const ref = doc(db, "users", uid, "jurnalMengajar", jurnalId);
  return tulisDenganOffline(deleteDoc(ref));
}
  header1[colMulaiKat] = "Rata-rata Kategori";
  merges.push({
    s: { r: 4, c: colMulaiKat },
    e: { r: 4, c: colMulaiKat + 3 },
  });

// ==========================================================
// FITUR #12: PELACAK KETUNTASAN TUGAS / PR
// ==========================================================
export async function ambilTugasKelas(uid, kelasId) {
  const q = query(
    collection(db, "users", uid, "tugas"),
    where("kelasId", "==", kelasId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => ((a.tanggal || "") < (b.tanggal || "") ? 1 : -1));
}
  KATEGORI_NILAI.forEach((kat, idx) => {
    const col = colMulaiKat + idx;
    header2[col] = kat;
    merges.push({ s: { r: 5, c: col }, e: { r: 6, c: col } });
  });

// 1 tugas (checklist seluruh siswa) = 1 dokumen (hemat kuota Spark Plan)
export async function simpanTugas(
  uid,
  { id, kelasId, tahunAjaranId, semester, mapel, judul, tanggal, tenggat, statusSiswa }
) {
  const ref = id
    ? doc(db, "users", uid, "tugas", id)
    : doc(collection(db, "users", uid, "tugas"));

  const payload = {
    kelasId,
    tahunAjaranId: tahunAjaranId || "",
    semester: Number(semester) || 1,
    mapel: mapel.trim(),
    judul: judul.trim(),
    tanggal,
    tenggat: tenggat || "",
    statusSiswa: statusSiswa || {},
    updatedAt: serverTimestamp(),
  };
  header1[colMulaiKat + 4] = "Nilai Akhir";
  header1[colMulaiKat + 5] = "Status";
  merges.push({
    s: { r: 4, c: colMulaiKat + 4 },
    e: { r: 6, c: colMulaiKat + 4 },
  });
  merges.push({
    s: { r: 4, c: colMulaiKat + 5 },
    e: { r: 6, c: colMulaiKat + 5 },
  });

  const status = await tulisDenganOffline(setDoc(ref, payload, { merge: true }));
  return { ...status, payload: { ...payload, id: ref.id } };
}
  rows.push(header1, header2, header3);

  // Baris Data Siswa (mulai indeks 7)
  rekap.baris.forEach((b, idx) => {
    const r = buatBarisKosong();
    r[0] = idx + 1;
    r[1] = b.diarsipkan ? `${b.nama} (Arsip)` : b.nama;

    asesmenBerlabel.forEach((a, aIdx) => {
      const val = ambilAngkaNilai(a.skorSiswa?.[b.id]);
      r[2 + aIdx] = val === null ? "" : val;
    });

    KATEGORI_NILAI.forEach((kat, kIdx) => {
      const v = b.rata[kat];
      r[colMulaiKat + kIdx] = v === null || v === undefined ? "" : Number(v);
    });

export async function hapusTugas(uid, tugasId) {
  const ref = doc(db, "users", uid, "tugas", tugasId);
  return tulisDenganOffline(deleteDoc(ref));
    r[colMulaiKat + 4] =
      b.nilaiAkhir === null || b.nilaiAkhir === undefined
        ? ""
        : Number(b.nilaiAkhir);
    r[colMulaiKat + 5] = buatTeksStatus(b.status);
    rows.push(r);
  });

  // Baris Statistik Kelas
  const barisStat = [
    {
      label: "Rata-rata Kelas",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].rata ?? "",
      ambilKat: (k) => stat.perKategori[k].rata ?? "",
      ambilAkhir: () => stat.akhir.rata ?? "",
      ambilStatus: () => "",
    },
    {
      label: "Nilai Tertinggi",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].tertinggi ?? "",
      ambilKat: (k) => stat.perKategori[k].tertinggi ?? "",
      ambilAkhir: () => stat.akhir.tertinggi ?? "",
      ambilStatus: () => "",
    },
    {
      label: "Nilai Terendah",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].terendah ?? "",
      ambilKat: (k) => stat.perKategori[k].terendah ?? "",
      ambilAkhir: () => stat.akhir.terendah ?? "",
      ambilStatus: () => "",
    },
    {
      label: "Jumlah Dinilai",
      ambilAsesmen: (a) => stat.perAsesmen[a.id].jumlah,
      ambilKat: (k) => stat.perKategori[k].jumlah,
      ambilAkhir: () => stat.akhir.jumlah,
      ambilStatus: () =>
        `Tuntas: ${rekap.jumlahTuntas} | Rem: ${rekap.jumlahRemedial}`,
    },
  ];

  barisStat.forEach((sr) => {
    const rIdx = rows.length;
    const r = buatBarisKosong();
    r[0] = sr.label;
    merges.push({ s: { r: rIdx, c: 0 }, e: { r: rIdx, c: 1 } });

    asesmenBerlabel.forEach((a, aIdx) => {
      r[2 + aIdx] = sr.ambilAsesmen(a);
    });
    KATEGORI_NILAI.forEach((kat, kIdx) => {
      r[colMulaiKat + kIdx] = sr.ambilKat(kat);
    });
    r[colMulaiKat + 4] = sr.ambilAkhir();
    r[colMulaiKat + 5] = sr.ambilStatus();
    rows.push(r);
  });

  // Catatan proporsional jika relevan
  if (rekap.isProporsional) {
    rows.push(buatBarisKosong());
    const rNoteIdx = rows.length;
    const rNote = buatBarisKosong();
    rNote[0] =
      "* Catatan: Nilai akhir dihitung proporsional dari kategori yang sudah memiliki nilai.";
    rows.push(rNote);
    merges.push({ s: { r: rNoteIdx, c: 0 }, e: { r: rNoteIdx, c: lastCol } });
  }

  // Blok Tanda Tangan
  rows.push(buatBarisKosong());
  rows.push(buatBarisKosong());

  const cKananAwal = Math.max(4, lastCol - 2);
  const tgl = formatTanggalPanjangIndonesia();

  const tambahBarisTtd = (teksKiri, teksKanan) => {
    const rIdx = rows.length;
    const r = buatBarisKosong();
    if (teksKiri) {
      r[1] = teksKiri;
      merges.push({ s: { r: rIdx, c: 1 }, e: { r: rIdx, c: 2 } });
    }
    if (teksKanan) {
      r[cKananAwal] = teksKanan;
      merges.push({ s: { r: rIdx, c: cKananAwal }, e: { r: rIdx, c: lastCol } });
    }
    rows.push(r);
  };

  tambahBarisTtd("Mengetahui,", tgl);
  tambahBarisTtd("Kepala Sekolah / Madrasah,", "Guru Mata Pelajaran / Kelas,");
  rows.push(buatBarisKosong());
  rows.push(buatBarisKosong());
  rows.push(buatBarisKosong());
  tambahBarisTtd(namaKepala, namaGuru);
  tambahBarisTtd(namaSekolah, namaSekolah);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!merges"] = merges;

  // Lebar kolom & tinggi baris agar teks TP rapi saat di-wrap di Excel
  ws["!cols"] = [
    { wch: 5 }, // No
    { wch: 28 }, // Nama Siswa
    ...asesmenBerlabel.map(() => ({ wch: 26 })), // Kolom Penilaian + TP lengkap
    { wch: 10 }, // F
    { wch: 10 }, // S
    { wch: 10 }, // STS
    { wch: 10 }, // SAS
    { wch: 12 }, // Nilai Akhir
    { wch: 18 }, // Status
  ];

  ws["!rows"] = [
    { hpt: 22 }, // Kop 1
    { hpt: 20 }, // Kop 2
    { hpt: 18 }, // Kop 3
    { hpt: 10 }, // Spasi
    { hpt: 30 }, // Header 1: Judul
    { hpt: 20 }, // Header 2: Kategori & Tanggal
    { hpt: Math.max(42, Math.min(240, maxBarisTp * 14 + 10)) }, // Header 3: TP Lengkap
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Daftar Nilai");
  XLSX.writeFile(
    wb,
    `Daftar_Nilai_TP_${bersihkanNamaFile(namaKelas)}_${bersihkanNamaFile(mapel)}_S${semester}.xlsx`
  );
}
