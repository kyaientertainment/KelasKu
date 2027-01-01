// Helper tulis Firestore yang ramah mode Offline / sinyal lemah
export async function tulisDenganOffline(operasiPromise, timeoutMs = 5000) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    operasiPromise.catch(() => {});
    return { offline: true };
  }

  let selesaiServer = false;
  const wrapped = operasiPromise.then(() => {
    selesaiServer = true;
  });
  const timeout = new Promise((resolve) =>
    setTimeout(() => resolve("timeout"), timeoutMs)
  );
  await Promise.race([wrapped, timeout]);
  return { offline: !selesaiServer };
}

export function slugTeks(teks) {
  return (
    String(teks || "umum")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "umum"
  );
}

// Hash SHA-256 aman untuk PIN Konseling (tidak menyimpan PIN asli)
export async function hashPinAman(pin, salt) {
  const input = `${salt}:${String(pin || "").trim()}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const enc = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  throw new Error(
    "Browser tidak mendukung enkripsi PIN (pastikan membuka alamat https://)."
  );
}

export function buatSaltAcak() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return String(Date.now());
}

export function formatRupiah(angka) {
  const num = Number(angka) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}
