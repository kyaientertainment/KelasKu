import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { ambilLogoDataUrlUntukCetak } from "@/lib/logoHelper";
import { formatRupiah } from "@/lib/firestoreHelper";

const URUTAN_KATEGORI = ["Formatif", "Sumatif", "STS", "SAS"];
const BOBOT_DEFAULT = { Formatif: 20, Sumatif: 30, STS: 25, SAS: 25 };

const WARNA_KATEGORI_PDF = {
  Formatif: [3, 105, 161], // sky-700
  Sumatif: [67, 56, 202], // indigo-700
  STS: [180, 83, 9], // amber-700
  SAS: [107, 33, 168], // purple-800
};

function slugNamaFile(teks) {
  return (
    String(teks || "Data")
      .trim()
      .replace(/[\\/:*?"<>|']+/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 60) || "Data"
  );
}

function formatTglPendek(tanggalIso) {
  if (!tanggalIso) return "-";
  const bagian = String(tanggalIso).split("-");
  if (bagian.length !== 3) return String(tanggalIso);
  const [y, m, d] = bagian;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

function urutkanAsesmenUntukLaporan(daftarAsesmen = []) {
  return [...daftarAsesmen].sort((a, b) => {
    const idxA = URUTAN_KATEGORI.indexOf(a.kategori);
    const idxB = URUTAN_KATEGORI.indexOf(b.kategori);
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    if (rankA !== rankB) return rankA - rankB;
    const tglCompare = String(a.tanggal || "").localeCompare(String(b.tanggal || ""));
    if (tglCompare !== 0) return tglCompare;
    return String(a.judul || "").localeCompare(String(b.judul || ""), "id");
  });
}

function ambilSkorNumerik(asesmen, siswaId) {
  const entry = asesmen?.skorSiswa?.[siswaId];
  const val = entry?.nilai;
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? null : num;
}

function buatLabelKolomNilaiDanTp(asesmen, maxTpChars = 95) {
  const judul = String(asesmen.judul || "Penilaian").trim();
  const tgl = formatTglPendek(asesmen.tanggal);
  const tpRaw = String(asesmen.tpCatatan || "").trim();
  const tpTampil = tpRaw
    ? maxTpChars > 0 && tpRaw.length > maxTpChars
      ? `${tpRaw.slice(0, maxTpChars - 1).trim()}...`
      : tpRaw
    : "-";
  return `${judul}\n${tgl}\nTP: ${tpTampil}`;
}

function hitungStatistikAsesmen(asesmen, barisNilai = []) {
  const skorValid = barisNilai
    .map((b) => ambilSkorNumerik(asesmen, b.id))
    .filter((v) => v !== null);
  if (skorValid.length === 0) {
    return { jumlahDinilai: 0, rata: null, tertinggi: null, terendah: null };
  }
  const sum = skorValid.reduce((acc, v) => acc + v, 0);
  return {
    jumlahDinilai: skorValid.length,
    rata: Math.round((sum / skorValid.length) * 10) / 10,
    tertinggi: Math.max(...skorValid),
    terendah: Math.min(...skorValid),
  };
}

function hurufKolomExcel(indeksNol) {
  let n = indeksNol + 1;
  let hasil = "";
  while (n > 0) {
    const sisa = (n - 1) % 26;
    hasil = String.fromCharCode(65 + sisa) + hasil;
    n = Math.floor((n - 1) / 26);
  }
  return hasil;
}

function formatRingkasanBobot(bobot = BOBOT_DEFAULT) {
  return URUTAN_KATEGORI.map((k) => `${k} ${Number(bobot?.[k]) || 0}%`).join(" | ");
}

function kelompokkanPerKategori(daftarAsesmenUrut = []) {
  const grup = [];
  daftarAsesmenUrut.forEach((a, idx) => {
    const kat = a.kategori || "Lainnya";
    const terakhir = grup[grup.length - 1];
    if (terakhir && terakhir.kategori === kat) {
      terakhir.jumlah += 1;
    } else {
      grup.push({ kategori: kat, mulai: idx, jumlah: 1 });
    }
  });
  return grup;
}

async function siapkanKopPdf(docPdf, { namaSekolah, logoUrl, judulLaporan, subJudul }) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const startY = 14;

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
    docPdf.setFontSize(8.5);
    docPdf.text(subJudul, pageWidth / 2, startY + 14.5, {
      align: "center",
      maxWidth: pageWidth - 50,
    });
  }

  docPdf.setLineWidth(0.6);
  docPdf.line(14, 31, pageWidth - 14, 31);
  docPdf.setLineWidth(0.2);
  docPdf.line(14, 32, pageWidth - 14, 32);

  return 37;
}

function tambahTandaTanganPdf(docPdf, namaGuru, namaSekolah, yAwal = null) {
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const yDasar = yAwal !== null ? yAwal : (docPdf.lastAutoTable?.finalY || 120) + 12;
  let y = yDasar;
  if (y + 32 > pageHeight) {
    docPdf.addPage();
    y = 24;
  }

  const xKanan = pageWidth - 68;
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  const tgl = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  docPdf.text("Wali Kelas / Guru,", xKanan, y);
  docPdf.text(tgl, xKanan, y + 4.5);
  docPdf.setFont("helvetica", "bold");
  docPdf.text(namaGuru || "_____________________", xKanan, y + 23);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8.5);
  docPdf.text(namaSekolah || "MI Salafiyah Wareng", xKanan, y + 27.5);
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
  docPdf.save(`Rekap_Presensi_${slugNamaFile(namaKelas)}.pdf`);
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
  ws["!cols"] = [
    { wch: 5 },
    { wch: 30 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 18 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Rekap Presensi");
  XLSX.writeFile(
    wb,
    `Rekap_Presensi_${slugNamaFile(namaKelas)}_${slugNamaFile(periodeLabel)}.xlsx`
  );
}

export async function exportLegerNilaiPdf({
  profil,
  namaTA,
  namaKelas,
  mapel,
  semester,
  kktp,
  bobot,
  barisNilai,
}) {
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const infoBobot = bobot ? ` | Bobot: ${formatRingkasanBobot(bobot)}` : "";
  const startY = await siapkanKopPdf(docPdf, {
    namaSekolah: profil.namaSekolah,
    logoUrl: profil.logoUrl,
    judulLaporan: `LEGER NILAI — ${String(mapel || "").toUpperCase()}`,
    subJudul: `Kelas: ${namaKelas} | Semester ${semester} | TA: ${namaTA} | KKTP: ${kktp}${infoBobot}`,
  });

  autoTable(docPdf, {
    startY,
    head: [["No", "Nama Siswa", "Formatif", "Sumatif", "STS", "SAS", "Nilai Akhir", "Status"]],
    body: barisNilai.map((b, i) => [
      i + 1,
      b.diarsipkan ? `${b.nama} (Arsip)` : b.nama,
      b.rata?.Formatif ?? b.rataKategori?.Formatif ?? "-",
      b.rata?.Sumatif ?? b.rataKategori?.Sumatif ?? "-",
      b.rata?.STS ?? b.rataKategori?.STS ?? "-",
      b.rata?.SAS ?? b.rataKategori?.SAS ?? "-",
      b.nilaiAkhir ?? "-",
      b.nilaiAkhir === null ? "-" : b.nilaiAkhir >= kktp ? "Tuntas" : "Remedial",
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [4, 120, 87], textColor: 255, halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      2: { halign: "center", cellWidth: 19 },
      3: { halign: "center", cellWidth: 19 },
      4: { halign: "center", cellWidth: 16 },
      5: { halign: "center", cellWidth: 16 },
      6: { halign: "center", cellWidth: 22, fontStyle: "bold" },
      7: { halign: "center", cellWidth: 22 },
    },
  });

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah);
  docPdf.save(
    `Leger_Nilai_${slugNamaFile(namaKelas)}_${slugNamaFile(mapel)}_S${semester}.pdf`
  );
}

export function exportLegerNilaiExcel({ namaKelas, mapel, semester, kktp, barisNilai }) {
  const data = barisNilai.map((b, i) => ({
    No: i + 1,
    "Nama Siswa": b.diarsipkan ? `${b.nama} (Arsip)` : b.nama,
    Formatif: b.rata?.Formatif ?? b.rataKategori?.Formatif ?? "",
    Sumatif: b.rata?.Sumatif ?? b.rataKategori?.Sumatif ?? "",
    STS: b.rata?.STS ?? b.rataKategori?.STS ?? "",
    SAS: b.rata?.SAS ?? b.rataKategori?.SAS ?? "",
    "Nilai Akhir": b.nilaiAkhir ?? "",
    Status: b.nilaiAkhir === null ? "-" : b.nilaiAkhir >= kktp ? "Tuntas" : "Remedial",
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 30 },
    { wch: 11 },
    { wch: 11 },
    { wch: 10 },
    { wch: 10 },
    { wch: 13 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Leger Nilai");
  XLSX.writeFile(
    wb,
    `Leger_Nilai_${slugNamaFile(namaKelas)}_${slugNamaFile(mapel)}_S${semester}.xlsx`
  );
}

// FITUR BARU: EXPORT DETAIL NILAI PER PENILAIAN DENGAN TP DIGABUNG DI KOLOM NILAI (PDF LANDSCAPE)
export async function exportDetailNilaiTpPdf({
  profil,
  namaTA,
  namaKelas,
  mapel,
  semester,
  kktp = 75,
  bobot = BOBOT_DEFAULT,
  daftarAsesmen = [],
  barisNilai = [],
}) {
  if (!daftarAsesmen || daftarAsesmen.length === 0) {
    throw new Error("Belum ada data penilaian pada mata pelajaran dan semester ini.");
  }

  const asesmenUrut = urutkanAsesmenUntukLaporan(daftarAsesmen);
  const docPdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = docPdf.internal.pageSize.getWidth(); // 297 mm
  const pageHeight = docPdf.internal.pageSize.getHeight(); // 210 mm
  const marginX = 10;
  const lebarTabel = pageWidth - marginX * 2; // 277 mm

  // Jika <= 8 penilaian, muat dalam 1 tabel utuh. Jika > 8, pecah otomatis per 7 kolom agar tetap terbaca jelas.
  const chunks = [];
  if (asesmenUrut.length <= 8) {
    chunks.push(asesmenUrut);
  } else {
    for (let i = 0; i < asesmenUrut.length; i += 7) {
      chunks.push(asesmenUrut.slice(i, i + 7));
    }
  }

  const batasTpHeader = 100;
  const adaTpPanjang = asesmenUrut.some(
    (a) => String(a.tpCatatan || "").trim().length > batasTpHeader
  );

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    if (cIdx > 0) docPdf.addPage("a4", "landscape");

    const chunk = chunks[cIdx];
    const isLastChunk = cIdx === chunks.length - 1;
    const labelBagian = chunks.length > 1 ? ` | Bagian ${cIdx + 1}/${chunks.length}` : "";

    const startY = await siapkanKopPdf(docPdf, {
      namaSekolah: profil.namaSekolah,
      logoUrl: profil.logoUrl,
      judulLaporan: `REKAP NILAI DETAIL & TP — ${String(mapel || "").toUpperCase()}`,
      subJudul: `Kelas: ${namaKelas} | Semester ${semester} | TA: ${namaTA} | KKTP: ${kktp} | Bobot: ${formatRingkasanBobot(bobot)}${labelBagian}`,
    });

    const grupKat = kelompokkanPerKategori(chunk);
    const headRow1 = [
      {
        content: "No",
        rowSpan: 2,
        styles: { halign: "center", valign: "middle", fillColor: [4, 120, 87], textColor: 255 },
      },
      {
        content: "Nama Siswa",
        rowSpan: 2,
        styles: { halign: "left", valign: "middle", fillColor: [4, 120, 87], textColor: 255 },
      },
      ...grupKat.map((g) => ({
        content: `${g.kategori.toUpperCase()} (${Number(bobot?.[g.kategori]) || 0}%)`,
        colSpan: g.jumlah,
        styles: {
          halign: "center",
          valign: "middle",
          fillColor: WARNA_KATEGORI_PDF[g.kategori] || [4, 120, 87],
          textColor: 255,
          fontSize: 7.5,
        },
      })),
    ];

    if (isLastChunk) {
      headRow1.push(
        {
          content: "Nilai\nAkhir",
          rowSpan: 2,
          styles: { halign: "center", valign: "middle", fillColor: [4, 120, 87], textColor: 255 },
        },
        {
          content: "Status",
          rowSpan: 2,
          styles: { halign: "center", valign: "middle", fillColor: [4, 120, 87], textColor: 255 },
        }
      );
    }

    const headRow2 = chunk.map((a) => ({
      content: buatLabelKolomNilaiDanTp(a, batasTpHeader),
      styles: {
        halign: "center",
        valign: "middle",
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        fontSize: chunk.length >= 7 ? 6.2 : 6.8,
        cellPadding: 1.8,
        lineWidth: 0.2,
        lineColor: [203, 213, 225],
      },
    }));

    const body = barisNilai.map((b, idx) => {
      const row = [
        idx + 1,
        b.diarsipkan ? `${b.nama} (Arsip)` : b.nama,
        ...chunk.map((a) => {
          const skor = ambilSkorNumerik(a, b.id);
          return skor !== null ? skor : "-";
        }),
      ];
      if (isLastChunk) {
        row.push(
          b.nilaiAkhir !== null && b.nilaiAkhir !== undefined ? b.nilaiAkhir : "-",
          b.nilaiAkhir === null || b.nilaiAkhir === undefined
            ? "-"
            : b.nilaiAkhir >= kktp
              ? "Tuntas"
              : "Remedial"
        );
      }
      return row;
    });

    const statsChunk = chunk.map((a) => hitungStatistikAsesmen(a, barisNilai));
    const nilaiAkhirValid = barisNilai
      .map((b) => b.nilaiAkhir)
      .filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)))
      .map(Number);

    const rataAkhirKelas =
      nilaiAkhirValid.length > 0
        ? Math.round(
            (nilaiAkhirValid.reduce((acc, v) => acc + v, 0) / nilaiAkhirValid.length) * 10
          ) / 10
        : "-";
    const maxAkhirKelas = nilaiAkhirValid.length > 0 ? Math.max(...nilaiAkhirValid) : "-";
    const minAkhirKelas = nilaiAkhirValid.length > 0 ? Math.min(...nilaiAkhirValid) : "-";

    const foot = [
      [
        { content: "Rata-rata Kelas", colSpan: 2, styles: { halign: "right" } },
        ...statsChunk.map((s) => (s.rata !== null ? s.rata : "-")),
        ...(isLastChunk ? [rataAkhirKelas, ""] : []),
      ],
      [
        { content: "Tertinggi / Terendah", colSpan: 2, styles: { halign: "right" } },
        ...statsChunk.map((s) =>
          s.jumlahDinilai > 0 ? `${s.tertinggi} / ${s.terendah}` : "-"
        ),
        ...(isLastChunk
          ? [nilaiAkhirValid.length > 0 ? `${maxAkhirKelas} / ${minAkhirKelas}` : "-", ""]
          : []),
      ],
    ];

    const lebarNo = 9;
    const lebarNama = isLastChunk ? 48 : 54;
    const lebarAkhir = isLastChunk ? 16 : 0;
    const lebarStatus = isLastChunk ? 18 : 0;
    const lebarTersisa = lebarTabel - lebarNo - lebarNama - lebarAkhir - lebarStatus;
    const lebarAsesmen = Math.min(52, Math.floor((lebarTersisa / chunk.length) * 10) / 10);

    const columnStyles = {
      0: { halign: "center", cellWidth: lebarNo },
      1: { halign: "left", cellWidth: lebarNama },
    };
    chunk.forEach((_, idx) => {
      columnStyles[2 + idx] = { halign: "center", cellWidth: lebarAsesmen };
    });
    if (isLastChunk) {
      columnStyles[2 + chunk.length] = {
        halign: "center",
        cellWidth: lebarAkhir,
        fontStyle: "bold",
      };
      columnStyles[3 + chunk.length] = { halign: "center", cellWidth: lebarStatus };
    }

    autoTable(docPdf, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [headRow1, headRow2],
      body,
      foot,
      showFoot: "lastPage",
      theme: "grid",
      styles: {
        fontSize: 8,
        cellPadding: 2,
        overflow: "linebreak",
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        textColor: [15, 23, 42],
      },
      headStyles: {
        fontSize: 7.5,
        lineWidth: 0.2,
        lineColor: [203, 213, 225],
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        halign: "center",
        fontSize: 7.3,
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles,
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const colIdx = data.column.index;
        const raw = data.cell.raw;

        // Warna merah lembut untuk skor satuan di bawah KKTP
        if (colIdx >= 2 && colIdx < 2 + chunk.length && typeof raw === "number") {
          if (raw < kktp) {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }

        if (isLastChunk && colIdx === 2 + chunk.length && typeof raw === "number") {
          data.cell.styles.textColor = raw >= kktp ? [4, 120, 87] : [185, 28, 28];
        }

        if (isLastChunk && colIdx === 3 + chunk.length) {
          if (raw === "Tuntas") {
            data.cell.styles.textColor = [4, 120, 87];
            data.cell.styles.fontStyle = "bold";
          } else if (raw === "Remedial") {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    });

    if (isLastChunk) {
      let yCursor = (docPdf.lastAutoTable?.finalY || 120) + 6;
      const jmlTuntas = barisNilai.filter(
        (b) => b.nilaiAkhir !== null && b.nilaiAkhir !== undefined && b.nilaiAkhir >= kktp
      ).length;
      const jmlRemedial = barisNilai.filter(
        (b) => b.nilaiAkhir !== null && b.nilaiAkhir !== undefined && b.nilaiAkhir < kktp
      ).length;
      const jmlBelum = barisNilai.length - jmlTuntas - jmlRemedial;

      if (yCursor + 12 > pageHeight) {
        docPdf.addPage("a4", "landscape");
        yCursor = 18;
      }

      docPdf.setFont("helvetica", "normal");
      docPdf.setFontSize(8.2);
      docPdf.setTextColor(51, 65, 85);
      docPdf.text(
        `Ringkasan: Total ${barisNilai.length} siswa | Tuntas: ${jmlTuntas} | Remedial: ${jmlRemedial} | Belum Dinilai: ${jmlBelum} | Jumlah Penilaian: ${asesmenUrut.length}`,
        marginX,
        yCursor
      );
      yCursor += 5;

      // Lampirkan teks lengkap hanya jika ada TP yang melebihi batas header kolom
      if (adaTpPanjang) {
        const daftarPanjang = asesmenUrut.filter(
          (a) => String(a.tpCatatan || "").trim().length > batasTpHeader
        );
        docPdf.setFont("helvetica", "bold");
        docPdf.setFontSize(7.5);
        docPdf.text("Keterangan TP Lengkap (terpotong di header kolom):", marginX, yCursor);
        yCursor += 4;
        docPdf.setFont("helvetica", "normal");
        docPdf.setFontSize(7);
        daftarPanjang.forEach((a) => {
          const teks = `• [${a.kategori}] ${a.judul} (${formatTglPendek(a.tanggal)}): ${String(a.tpCatatan).trim()}`;
          const barisTeks = docPdf.splitTextToSize(teks, lebarTabel);
          const tinggiButuh = barisTeks.length * 3.3;
          if (yCursor + tinggiButuh > pageHeight - 12) {
            docPdf.addPage("a4", "landscape");
            yCursor = 16;
          }
          docPdf.text(barisTeks, marginX, yCursor);
          yCursor += tinggiButuh + 0.8;
        });
      }

      docPdf.setTextColor(0, 0, 0);
      tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah, yCursor + 6);
    }
  }

  docPdf.save(
    `Detail_Nilai_TP_${slugNamaFile(namaKelas)}_${slugNamaFile(mapel)}_S${semester}.pdf`
  );
}

// FITUR BARU: EXPORT DETAIL NILAI PER PENILAIAN DENGAN TP DIGABUNG DI KOLOM NILAI (EXCEL .XLSX)
export function exportDetailNilaiTpExcel({
  profil,
  namaTA,
  namaKelas,
  mapel,
  semester,
  kktp = 75,
  bobot = BOBOT_DEFAULT,
  daftarAsesmen = [],
  barisNilai = [],
}) {
  if (!daftarAsesmen || daftarAsesmen.length === 0) {
    throw new Error("Belum ada data penilaian pada mata pelajaran dan semester ini.");
  }

  const asesmenUrut = urutkanAsesmenUntukLaporan(daftarAsesmen);
  const grupKat = kelompokkanPerKategori(asesmenUrut);
  const jumlahAsesmen = asesmenUrut.length;
  const colNilaiAkhir = 2 + jumlahAsesmen;
  const colStatus = 3 + jumlahAsesmen;
  const totalCols = 4 + jumlahAsesmen;
  const kktpNum = Number(kktp) || 75;

  // Baris 0-2: Judul & Metadata, Baris 3: kosong, Baris 4: Kategori (merged), Baris 5: Judul + Tanggal + TP Lengkap
  const rows = [
    [String(profil?.namaSekolah || "MI Salafiyah Wareng").toUpperCase()],
    [`REKAP NILAI DETAIL & TP — ${String(mapel || "").toUpperCase()}`],
    [
      `Kelas: ${namaKelas} | Semester ${semester} | TA: ${namaTA} | KKTP: ${kktpNum} | Bobot: ${formatRingkasanBobot(bobot)}`,
    ],
    [],
  ];

  const headerKatRow = Array(totalCols).fill("");
  headerKatRow[0] = "No";
  headerKatRow[1] = "Nama Siswa";
  grupKat.forEach((g) => {
    headerKatRow[2 + g.mulai] = `${g.kategori.toUpperCase()} (${Number(bobot?.[g.kategori]) || 0}%)`;
  });
  headerKatRow[colNilaiAkhir] = "Nilai Akhir";
  headerKatRow[colStatus] = "Status";
  rows.push(headerKatRow);

  const headerDetailRow = Array(totalCols).fill("");
  asesmenUrut.forEach((a, idx) => {
    headerDetailRow[2 + idx] = buatLabelKolomNilaiDanTp(a, 0); // TP lengkap tanpa dipotong
  });
  rows.push(headerDetailRow);

  const startDataExcelRow = 7; // 1-indexed di Excel (baris AoA ke-6)
  barisNilai.forEach((b, rIdx) => {
    const row = Array(totalCols).fill(null);
    row[0] = rIdx + 1;
    row[1] = b.diarsipkan ? `${b.nama} (Arsip)` : b.nama;
    asesmenUrut.forEach((a, aIdx) => {
      const skor = ambilSkorNumerik(a, b.id);
      row[2 + aIdx] = skor !== null ? skor : null;
    });
    row[colNilaiAkhir] =
      b.nilaiAkhir !== null && b.nilaiAkhir !== undefined ? Number(b.nilaiAkhir) : "";
    row[colStatus] =
      b.nilaiAkhir === null || b.nilaiAkhir === undefined
        ? "-"
        : b.nilaiAkhir >= kktpNum
          ? "Tuntas"
          : "Remedial";
    rows.push(row);
  });

  const endDataExcelRow = startDataExcelRow + Math.max(barisNilai.length, 1) - 1;
  const idxBarisRata = rows.length;
  rows.push(["Rata-rata Kelas", ...Array(totalCols - 1).fill("")]);
  const idxBarisMax = rows.length;
  rows.push(["Nilai Tertinggi", ...Array(totalCols - 1).fill("")]);
  const idxBarisMin = rows.length;
  rows.push(["Nilai Terendah", ...Array(totalCols - 1).fill("")]);
  const idxBarisJml = rows.length;
  rows.push(["Jumlah Dinilai", ...Array(totalCols - 1).fill("")]);

  // Baris kosong + ringkasan ketuntasan ringkas (kolom A:C) berbasis rumus COUNTIF
  rows.push([]);
  const idxRingHeader = rows.length;
  rows.push(["Ringkasan Ketuntasan", "", "Jumlah"]);
  const idxRingTuntas = rows.length;
  rows.push(["Tuntas", "", 0]);
  const idxRingRemedial = rows.length;
  rows.push(["Remedial", "", 0]);
  const idxRingBelum = rows.length;
  rows.push(["Belum Dinilai", "", 0]);

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Sisipkan rumus hidup Excel (dengan nilai cache v agar pratinjau non-Excel tetap menampilkan hasil)
  if (barisNilai.length > 0) {
    barisNilai.forEach((b, rIdx) => {
      const excelRow = startDataExcelRow + rIdx;
      const bagianNum = [];
      const bagianDen = [];
      grupKat.forEach((g) => {
        const w = Number(bobot?.[g.kategori]) || 0;
        if (w <= 0) return;
        const cStart = hurufKolomExcel(2 + g.mulai);
        const cEnd = hurufKolomExcel(2 + g.mulai + g.jumlah - 1);
        const range = `${cStart}${excelRow}:${cEnd}${excelRow}`;
        bagianNum.push(`IF(COUNT(${range})>0,AVERAGE(${range})*${w},0)`);
        bagianDen.push(`IF(COUNT(${range})>0,${w},0)`);
      });

      const addrNA = `${hurufKolomExcel(colNilaiAkhir)}${excelRow}`;
      if (bagianNum.length > 0) {
        const numExpr = bagianNum.join("+");
        const denExpr = bagianDen.join("+");
        const formulaNA = `IF((${denExpr})>0,ROUND((${numExpr})/(${denExpr}),1),"")`;
        ws[addrNA] =
          b.nilaiAkhir !== null && b.nilaiAkhir !== undefined
            ? { t: "n", f: formulaNA, v: Number(b.nilaiAkhir) }
            : { t: "s", f: formulaNA, v: "" };
      }

      const addrStatus = `${hurufKolomExcel(colStatus)}${excelRow}`;
      const statusTeks =
        b.nilaiAkhir === null || b.nilaiAkhir === undefined
          ? "-"
          : b.nilaiAkhir >= kktpNum
            ? "Tuntas"
            : "Remedial";
      ws[addrStatus] = {
        t: "s",
        f: `IF(${addrNA}="","-",IF(${addrNA}>=${kktpNum},"Tuntas","Remedial"))`,
        v: statusTeks,
      };
    });

    const statsSemua = asesmenUrut.map((a) => hitungStatistikAsesmen(a, barisNilai));
    const nilaiValidAkhir = barisNilai
      .map((b) => b.nilaiAkhir)
      .filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)))
      .map(Number);

    const setStatRow = (rowIdx, cIdx, formula, cachedVal) => {
      const addr = `${hurufKolomExcel(cIdx)}${rowIdx + 1}`;
      ws[addr] =
        cachedVal !== null && cachedVal !== undefined
          ? { t: "n", f: formula, v: cachedVal }
          : { t: "s", f: formula, v: "" };
    };

    for (let cIdx = 2; cIdx <= colNilaiAkhir; cIdx++) {
      const colHuruf = hurufKolomExcel(cIdx);
      const rangeKol = `${colHuruf}${startDataExcelRow}:${colHuruf}${endDataExcelRow}`;
      const isAkhir = cIdx === colNilaiAkhir;
      const st = isAkhir
        ? {
            jumlahDinilai: nilaiValidAkhir.length,
            rata:
              nilaiValidAkhir.length > 0
                ? Math.round(
                    (nilaiValidAkhir.reduce((s, v) => s + v, 0) / nilaiValidAkhir.length) * 10
                  ) / 10
                : null,
            tertinggi: nilaiValidAkhir.length > 0 ? Math.max(...nilaiValidAkhir) : null,
            terendah: nilaiValidAkhir.length > 0 ? Math.min(...nilaiValidAkhir) : null,
          }
        : statsSemua[cIdx - 2];

      setStatRow(
        idxBarisRata,
        cIdx,
        `IF(COUNT(${rangeKol})>0,ROUND(AVERAGE(${rangeKol}),1),"")`,
        st.rata
      );
      setStatRow(
        idxBarisMax,
        cIdx,
        `IF(COUNT(${rangeKol})>0,MAX(${rangeKol}),"")`,
        st.tertinggi
      );
      setStatRow(
        idxBarisMin,
        cIdx,
        `IF(COUNT(${rangeKol})>0,MIN(${rangeKol}),"")`,
        st.terendah
      );
      setStatRow(idxBarisJml, cIdx, `COUNT(${rangeKol})`, st.jumlahDinilai);
    }

    const colStatusHuruf = hurufKolomExcel(colStatus);
    const rangeStatus = `${colStatusHuruf}${startDataExcelRow}:${colStatusHuruf}${endDataExcelRow}`;
    const jmlTuntas = barisNilai.filter(
      (b) => b.nilaiAkhir !== null && b.nilaiAkhir !== undefined && b.nilaiAkhir >= kktpNum
    ).length;
    const jmlRemedial = barisNilai.filter(
      (b) => b.nilaiAkhir !== null && b.nilaiAkhir !== undefined && b.nilaiAkhir < kktpNum
    ).length;
    const jmlBelum = barisNilai.length - jmlTuntas - jmlRemedial;

    ws[`C${idxRingTuntas + 1}`] = {
      t: "n",
      f: `COUNTIF(${rangeStatus},"Tuntas")`,
      v: jmlTuntas,
    };
    ws[`C${idxRingRemedial + 1}`] = {
      t: "n",
      f: `COUNTIF(${rangeStatus},"Remedial")`,
      v: jmlRemedial,
    };
    ws[`C${idxRingBelum + 1}`] = {
      t: "n",
      f: `COUNTIF(${rangeStatus},"-")`,
      v: jmlBelum,
    };
  }

  // Merge sel tanpa tumpang tindih
  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: totalCols - 1 } },
    { s: { r: 4, c: 0 }, e: { r: 5, c: 0 } }, // No
    { s: { r: 4, c: 1 }, e: { r: 5, c: 1 } }, // Nama Siswa
    { s: { r: 4, c: colNilaiAkhir }, e: { r: 5, c: colNilaiAkhir } }, // Nilai Akhir
    { s: { r: 4, c: colStatus }, e: { r: 5, c: colStatus } }, // Status
    { s: { r: idxBarisRata, c: 0 }, e: { r: idxBarisRata, c: 1 } },
    { s: { r: idxBarisMax, c: 0 }, e: { r: idxBarisMax, c: 1 } },
    { s: { r: idxBarisMin, c: 0 }, e: { r: idxBarisMin, c: 1 } },
    { s: { r: idxBarisJml, c: 0 }, e: { r: idxBarisJml, c: 1 } },
    { s: { r: idxRingHeader, c: 0 }, e: { r: idxRingHeader, c: 1 } },
    { s: { r: idxRingTuntas, c: 0 }, e: { r: idxRingTuntas, c: 1 } },
    { s: { r: idxRingRemedial, c: 0 }, e: { r: idxRingRemedial, c: 1 } },
    { s: { r: idxRingBelum, c: 0 }, e: { r: idxRingBelum, c: 1 } },
  ];
  grupKat.forEach((g) => {
    if (g.jumlah > 1) {
      merges.push({
        s: { r: 4, c: 2 + g.mulai },
        e: { r: 4, c: 2 + g.mulai + g.jumlah - 1 },
      });
    }
  });
  ws["!merges"] = merges;

  ws["!cols"] = [
    { wch: 5 },
    { wch: 30 },
    ...asesmenUrut.map(() => ({ wch: 24 })),
    { wch: 13 },
    { wch: 12 },
  ];

  // Sesuaikan tinggi baris header Judul + Tanggal + TP agar tidak terpotong
  const maxBarisHeader = asesmenUrut.reduce((maks, a) => {
    const teks = buatLabelKolomNilaiDanTp(a, 0);
    const estBaris = teks
      .split("\n")
      .reduce((tot, line) => tot + Math.max(1, Math.ceil(line.length / 22)), 0);
    return Math.max(maks, estBaris);
  }, 3);

  ws["!rows"] = [
    { hpt: 22 },
    { hpt: 20 },
    { hpt: 18 },
    { hpt: 8 },
    { hpt: 22 },
    { hpt: Math.min(190, Math.max(54, maxBarisHeader * 14 + 10)) },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Nilai & TP");

  // Sheet ke-2 sebagai indeks referensi TP lengkap & statistik per penilaian
  const dataRefTp = asesmenUrut.map((a, idx) => {
    const st = hitungStatistikAsesmen(a, barisNilai);
    return {
      No: idx + 1,
      Kategori: a.kategori || "-",
      Tanggal: formatTglPendek(a.tanggal),
      "Judul Penilaian": a.judul || "-",
      "Tujuan Pembelajaran (TP) Lengkap": String(a.tpCatatan || "").trim() || "-",
      "Jml Dinilai": st.jumlahDinilai,
      "Rata-rata": st.rata ?? "",
      Tertinggi: st.tertinggi ?? "",
      Terendah: st.terendah ?? "",
    };
  });
  const wsRef = XLSX.utils.json_to_sheet(dataRefTp);
  wsRef["!cols"] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 13 },
    { wch: 28 },
    { wch: 58 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRef, "Referensi TP");

  XLSX.writeFile(
    wb,
    `Detail_Nilai_TP_${slugNamaFile(namaKelas)}_${slugNamaFile(mapel)}_S${semester}.xlsx`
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
  docPdf.save(`Jurnal_Mengajar_${slugNamaFile(namaKelas)}.pdf`);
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
  docPdf.save(`Laporan_Kas_${slugNamaFile(namaKelas)}.pdf`);
}

// #23 KARTU LAPORAN SISWA (PDF siap kirim ke orang tua — TANPA data konseling ber-PIN)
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

  tambahTandaTanganPdf(docPdf, profil.namaGuru, profil.namaSekolah, nextY + 8);
  docPdf.save(`Kartu_Laporan_${slugNamaFile(namaSiswa)}.pdf`);
}
