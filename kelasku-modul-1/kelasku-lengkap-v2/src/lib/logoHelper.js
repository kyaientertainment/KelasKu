// Link halaman pratinjau ImgBB yang diberikan untuk referensi MI Salafiyah Wareng
export const LINK_HALAMAN_LOGO_MI = "https://ibb.co.com/psHp59r";
export const KUNCI_STORAGE_LOGO = "kelasku_logo_preview";
export const KUNCI_STORAGE_SEKOLAH = "kelasku_nama_sekolah";

export function isHalamanPratinjauImgBB(url) {
  const u = String(url || "").trim().toLowerCase();
  if (!u) return false;
  return (
    (u.includes("ibb.co.com/") || u.includes("://ibb.co/")) &&
    !u.includes("i.ibb.co")
  );
}

export function isLogoUrlValid(url) {
  const u = String(url || "").trim();
  if (!u) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u)) {
    return true;
  }
  try {
    const parsed = new URL(u);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validasiInputLogo(url) {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u)) {
    if (u.length > 250000) {
      throw new Error("Ukuran file logo terlalu besar. Gunakan gambar di bawah 180 KB.");
    }
    return u;
  }
  if (isHalamanPratinjauImgBB(u)) {
    throw new Error(
      "Link ini adalah halaman pratinjau ImgBB, bukan link gambar langsung. Buka halaman tersebut lalu salin Direct link (berawalan https://i.ibb.co/...) atau unggah file gambarnya langsung."
    );
  }
  const denganProtokol = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  let parsed;
  try {
    parsed = new URL(denganProtokol);
  } catch {
    throw new Error("Format link logo tidak valid.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Link logo hanya boleh menggunakan http:// atau https://.");
  }
  return parsed.toString();
}

// Kompres file logo di browser menjadi dataURL kecil (< ~40 KB) agar hemat Firestore & jalan offline
export async function kompresLogoFile(file) {
  if (!file) throw new Error("Pilih file gambar terlebih dahulu.");
  if (!file.type.startsWith("image/")) {
    throw new Error("File harus berupa gambar (PNG, JPG, atau WebP).");
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });

  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maks = 192;
      let w = img.width || maks;
      let h = img.height || maks;
      if (w > maks || h > maks) {
        const skala = Math.min(maks / w, maks / h);
        w = Math.round(w * skala);
        h = Math.round(h * skala);
      }
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const output =
        file.type === "image/png" || file.type === "image/webp"
          ? canvas.toDataURL("image/png")
          : canvas.toDataURL("image/jpeg", 0.85);
      if (output.length > 240000) {
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } else {
        resolve(output);
      }
    };
    img.onerror = () => reject(new Error("Gambar tidak bisa diproses."));
    img.src = dataUrl;
  });
}

// Siapkan gambar logo menjadi dataURL untuk jsPDF / Canvas Kartu Siswa (aman CORS)
export async function ambilLogoDataUrlUntukCetak(logoUrl) {
  if (!isLogoUrlValid(logoUrl)) return null;
  if (logoUrl.startsWith("data:image/")) return logoUrl;

  return await new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        const maks = 192;
        const skala = Math.min(maks / (img.width || maks), maks / (img.height || maks), 1);
        canvas.width = Math.max(1, Math.round((img.width || maks) * skala));
        canvas.height = Math.max(1, Math.round((img.height || maks) * skala));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = logoUrl;
  });
}

export function simpanCacheLogoLokal({ logoUrl, namaSekolah }) {
  if (typeof window === "undefined") return;
  try {
    if (logoUrl) {
      localStorage.setItem(KUNCI_STORAGE_LOGO, logoUrl);
    } else {
      localStorage.removeItem(KUNCI_STORAGE_LOGO);
    }
    if (namaSekolah) {
      localStorage.setItem(KUNCI_STORAGE_SEKOLAH, namaSekolah);
    }
  } catch {
    // abaikan jika kuota localStorage penuh
  }
}

export function bacaCacheLogoLokal() {
  if (typeof window === "undefined") {
    return { logoUrl: "", namaSekolah: "MI Salafiyah Wareng" };
  }
  try {
    return {
      logoUrl: localStorage.getItem(KUNCI_STORAGE_LOGO) || "",
      namaSekolah:
        localStorage.getItem(KUNCI_STORAGE_SEKOLAH) || "MI Salafiyah Wareng",
    };
  } catch {
    return { logoUrl: "", namaSekolah: "MI Salafiyah Wareng" };
  }
}
