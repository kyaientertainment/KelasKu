"use client";
import { useEffect, useState } from "react";
import { isLogoUrlValid } from "@/lib/logoHelper";

export default function LogoSekolah({
  logoUrl = "",
  namaSekolah = "MI Salafiyah Wareng",
  size = "md",
  className = "",
}) {
  const [gagalMuat, setGagalMuat] = useState(false);

  useEffect(() => {
    setGagalMuat(false);
  }, [logoUrl]);

  const ukuranMap = {
    sm: "w-9 h-9 text-xs",
    md: "w-11 h-11 text-sm",
    lg: "w-16 h-16 text-lg",
    xl: "w-20 h-20 text-xl",
  };
  const clsUkuran = ukuranMap[size] || ukuranMap.md;

  const valid = isLogoUrlValid(logoUrl) && !gagalMuat;

  // Buat inisial singkat jika gambar belum dipasang / gagal dimuat
  const kata = String(namaSekolah || "MI")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const inisial =
    kata.length >= 2
      ? (kata[0][0] + kata[1][0]).toUpperCase()
      : String(kata[0] || "MI").slice(0, 2).toUpperCase();

  if (valid) {
    return (
      <div
        className={`${clsUkuran} rounded-full bg-white p-0.5 border-2 border-amber-300 shadow-sm flex items-center justify-center overflow-hidden shrink-0 ${className}`}
      >
        <img
          src={logoUrl}
          alt={`Logo ${namaSekolah}`}
          onError={() => setGagalMuat(true)}
          className="w-full h-full object-contain rounded-full"
        />
      </div>
    );
  }

  return (
    <div
      title={`Logo ${namaSekolah}`}
      className={`${clsUkuran} rounded-full bg-emerald-800 border-2 border-amber-300 shadow-sm flex items-center justify-center font-extrabold text-amber-200 tracking-tight shrink-0 ${className}`}
    >
      {inisial}
    </div>
  );
}
