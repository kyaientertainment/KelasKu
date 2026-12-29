import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { ambilLogoDataUrlUntukCetak } from "@/lib/logoHelper";
import { formatRupiah } from "@/lib/firestoreHelper";

async function siapkanKopPdf(docPdf, { namaSekolah, logoUrl, judulLaporan, subJudul }) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  let startY = 14;

  const logoData = await ambilLogoDataUrlUntukCetak(logoUrl);
  if (logoData) {
    try {
      docPdf.addImage(logoData, "PNG", 14, 10, 18, 18);
    } catch {
      // abaikan jika format tidak didukung jsPDF
    }
  }

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(13);
  docPdf.text(String(namaSekolah || "MI Salafiyah Wareng").toUpperCase(), pageWidth / 2, startY + 2, {
    align: "center",
  });

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text(judulLaporan, pageWidth / 2, startY + 9, { align: "center" });

  if (subJudul) {
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(9);
    docPdf.text(subJudul, pageWidth / 2, startY + 14.5, { align: "center" });
  }

  docPdf.setLineWidth(0.6);
  docPdf.line(14, 31, pageWidth - 14, 31);
  docPdf.setLineWidth(0.2);
  docPdf.line(14, 32, pageWidth - 14, 32);

  return 37;
}

function tambahTandaTanganPdf(docPdf, namaGuru, namaSekolah) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const yAkhir = (docPdf.lastAutoTable?.finalY || 120) + 14;
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const y = yAkhir + 25 > pageHeight ? 24 : yAkhir;
  if (y === 24) docPdf.addPage();

  const xKanan = pageWidth - 68;
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  const tgl = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  docPdf.text(`Wali Kelas / Guru,`, xKanan, y);
  docPdf.text(tgl, xKanan, y + 4.5);
  docPdf.setFont("helvetica", "bold");
  docPdf.text(namaGuru || "_____________________", xKanan, y + 24);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8.5);
  docPdf.text(namaSekolah || "MI Salafiyah Wareng", xKanan, y + 28.5);
}

export async function exportPresensiPdf({
  profil,
  namaTA,
  namaKelas,
  periodeLabel,
  rekap,
}) {
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: "REKAPITULASI PRESENSI SISWA",
    subJudul: `Kelas: ${namaKelas} | Tahun Ajaran: ${namaTA} | Periode: ${periodeLabel}`,
  });

  autoTable(docPdf, {
    startY,
    head: [["No", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "% Hadir"]],
    body: rekap.baris.map((b, i) => [
      i + 1,
      b.nama,
      b.H,
      b.S,
      b.I,
      b.A,
      `${b.persentase}%`,
    ]),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255 },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      2: { halign: "center", cellWidth: 18 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 18 },
      5: { halign: "center", cellWidth: 18 },
      6: { halign: "center", cellWidth: 20 },
    },
  });

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(`Rekap_Presensi_${namaKelas.replace(/\s+/g, "_")}.pdf`);
}

export function exportPresensiExcel({ namaKelas, periodeLabel, rekap }) {
  const data = rekap.baris.map((b, i) => ({
    No: i + 1,
    "Nama Siswa": b.nama,
    Hadir: b.H,
    Sakit: b.S,
    Izin: b.I,
    Alpa: b.A,
    "Persentase Hadir": `${b.persentase}%`,
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Rekap Presensi");
  XLSX.writeFile(
    wb,
    `Rekap_Presensi_${namaKelas.replace(/\s+/g, "_")}_${periodeLabel.replace(/\s+/g, "_")}.xlsx`
  );
}

export async function exportLegerNilaiPdf({
  profil,
  namaTA,
  namaKelas,
  mapel,
  semester,
  kktp,
  barisNilai,
}) {
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: `LEGER NILAI — ${mapel.toUpperCase()}`,
    subJudul: `Kelas: ${namaKelas} | Semester ${semester} | TA: ${namaTA} | KKTP: ${kktp}`,
  });

  autoTable(docPdf, {
    startY,
    head: [["No", "Nama Siswa", "Formatif", "Sumatif", "STS", "SAS", "Nilai Akhir", "Status"]],
    body: barisNilai.map((b, i) => [
      i + 1,
      b.nama,
      b.rataKategori?.Formatif ?? "-",
      b.rataKategori?.Sumatif ?? "-",
      b.rataKategori?.STS ?? "-",
      b.rataKategori?.SAS ?? "-",
      b.nilaiAkhir ?? "-",
      b.nilaiAkhir === null ? "-" : b.nilaiAkhir >= kktp ? "Tuntas" : "Remedial",
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255 },
  });

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(`Leger_Nilai_${namaKelas.replace(/\s+/g, "_")}_${mapel.replace(/\s+/g, "_")}.pdf`);
}

export function exportLegerNilaiExcel({ namaKelas, mapel, semester, kktp, barisNilai }) {
  const data = barisNilai.map((b, i) => ({
    No: i + 1,
    "Nama Siswa": b.nama,
    Formatif: b.rataKategori?.Formatif ?? "",
    Sumatif: b.rataKategori?.Sumatif ?? "",
    STS: b.rataKategori?.STS ?? "",
    SAS: b.rataKategori?.SAS ?? "",
    "Nilai Akhir": b.nilaiAkhir ?? "",
    Status: b.nilaiAkhir === null ? "-" : b.nilaiAkhir >= kktp ? "Tuntas" : "Remedial",
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leger Nilai");
  XLSX.writeFile(
    wb,
    `Leger_Nilai_${namaKelas.replace(/\s+/g, "_")}_${mapel.replace(/\s+/g, "_")}_S${semester}.xlsx`
  );
}

export async function exportJurnalPdf({ profil, namaTA, namaKelas, daftarJurnal }) {
  const docPdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: "JURNAL MENGAJAR HARIAN",
    subJudul: `Kelas: ${namaKelas} | Tahun Ajaran: ${namaTA}`,
  });

  autoTable(docPdf, {
    startY,
    head: [["No", "Tanggal", "Mapel", "Materi / Topik", "Catatan / Refleksi"]],
    body: daftarJurnal.map((j, i) => [
      i + 1,
      j.tanggal || "-",
      j.mapel || "-",
      j.materi || "-",
      j.refleksi || j.catatan || "-",
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255 },
  });

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(`Jurnal_Mengajar_${namaKelas.replace(/\s+/g, "_")}.pdf`);
}

export async function exportKasPdf({ profil, namaTA, namaKelas, kasList }) {
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: "LAPORAN KAS KELAS",
    subJudul: `Kelas: ${namaKelas} | Tahun Ajaran: ${namaTA}`,
  });

  let saldo = 0;
  const rows = [...kasList]
    .sort((a, b) => ((a.tanggal || "") > (b.tanggal || "") ? 1 : -1))
    .map((k, i) => {
      const nom = Number(k.nominal) || 0;
      saldo += k.jenis === "keluar" ? -nom : nom;
      return [
        i + 1,
        k.tanggal,
        k.keterangan,
        k.jenis === "masuk" ? formatRupiah(nom) : "-",
        k.jenis === "keluar" ? formatRupiah(nom) : "-",
        formatRupiah(saldo),
      ];
    });

  autoTable(docPdf, {
    startY,
    head: [["No", "Tanggal", "Keterangan", "Masuk", "Keluar", "Saldo"]],
    body: rows,
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255 },
  });

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(`Laporan_Kas_${namaKelas.replace(/\s+/g, "_")}.pdf`);
}

// #23 KARTU LAPORAN SISWA (PDF & PNG siap kirim ke orang tua — TANPA data konseling ber-PIN)
export async function exportKartuSiswaPdf({
  profil,
  namaTA,
  namaKelas,
  namaSiswa,
  presensiSiswa,
  daftarNilaiMapel,
  anekdotPositif,
  prestasiSiswa,
}) {
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: "KARTU LAPORAN PERKEMBANGAN SISWA",
    subJudul: `Kelas: ${namaKelas} | Tahun Ajaran: ${namaTA}`,
  });

  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text(`Nama Siswa : ${namaSiswa}`, 14, startY + 2);

  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  docPdf.text(
    `Ringkasan Kehadiran : Hadir ${presensiSiswa.H} | Sakit ${presensiSiswa.S} | Izin ${presensiSiswa.I} | Alpa ${presensiSiswa.A} (${presensiSiswa.persentase}%)`,
    14,
    startY + 9
  );

  autoTable(docPdf, {
    startY: startY + 14,
    head: [["No", "Mata Pelajaran", "Nilai Akhir", "Status"]],
    body:
      daftarNilaiMapel.length > 0
        ? daftarNilaiMapel.map((n, i) => [
            i + 1,
            n.mapel,
            n.nilaiAkhir ?? "-",
            n.nilaiAkhir === null ? "-" : n.nilaiAkhir >= n.kktp ? "Tuntas" : "Perlu Bimbingan",
          ])
        : [["-", "Belum ada nilai tercatat", "-", "-"]],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255 },
  });

  let nextY = (docPdf.lastAutoTable?.finalY || 120) + 10;
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(10);
  docPdf.text("Catatan Perkembangan & Prestasi:", 14, nextY);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9);
  nextY += 6;
  const gabungan = [
    ...prestasiSiswa.map((p) => `• [Prestasi/Ekskul] ${p.judul} (${p.tingkat})`),
    ...anekdotPositif.map((a) => `• [${a.jenis}] ${a.catatan}`),
  ];
  if (gabungan.length === 0) {
    docPdf.text("• Terus pertahankan semangat belajar dan akhlak mulia.", 14, nextY);
  } else {
    gabungan.slice(0, 6).forEach((teks) => {
      docPdf.text(teks.slice(0, 95), 14, nextY);
      nextY += 5.5;
    });
  }

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(`Kartu_Laporan_${namaSiswa.replace(/\s+/g, "_")}.pdf`);
}
