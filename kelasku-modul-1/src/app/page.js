"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import {
  ambilProfilGuru,
  logoutGuru,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import { ambilDaftarMapel, DAFTAR_MAPEL_BAWAAN } from "@/lib/mapelService";
import { simpanCacheLogoLokal } from "@/lib/logoHelper";
import LogoSekolah from "@/components/LogoSekolah";
import AuthForm from "@/modules/modul-kelas-siswa/components/AuthForm";
import ModulDashboard from "@/modules/modul-dashboard/components/ModulDashboard";
import ModulKelasSiswa from "@/modules/modul-kelas-siswa/components/ModulKelasSiswa";
import ModulPresensi from "@/modules/modul-presensi/components/ModulPresensi";
import ModulAkademik from "@/modules/modul-akademik/components/ModulAkademik";
import ModulKurikulum from "@/modules/modul-kurikulum/components/ModulKurikulum";
import ModulWalikelas from "@/modules/modul-walikelas/components/ModulWalikelas";
import ModulLaporan from "@/modules/modul-laporan/components/ModulLaporan";
import ModulSistem from "@/modules/modul-sistem/components/ModulSistem";
import ModulPengaturan from "@/modules/modul-pengaturan/components/ModulPengaturan";

const MENU_NAV = [
  { id: "dashboard", label: "Dashboard", sub: "Beranda" },
  { id: "kelas", label: "Kelas & Siswa", sub: "Modul 1" },
  { id: "presensi", label: "Presensi & Absensi", sub: "Modul 2" },
  { id: "akademik", label: "Akademik & Nilai", sub: "Modul 3" },
  { id: "kurikulum", label: "Kurikulum & TP", sub: "Modul 4" },
  { id: "walikelas", label: "Wali Kelas & BK", sub: "Modul 5" },
  { id: "laporan", label: "Laporan & Cetak", sub: "Modul 6" },
  { id: "sistem", label: "Sistem & Backup", sub: "Modul 7" },
  { id: "pengaturan", label: "Pengaturan", sub: "Akun & Jadwal" },
];

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [cekAuth, setCekAuth] = useState(true);
  const [profil, setProfil] = useState({
    namaGuru: "Guru",
    namaSekolah: "MI Salafiyah Wareng",
    logoUrl: "",
  });
  const [daftarMapel, setDaftarMapel] = useState(DAFTAR_MAPEL_BAWAAN);
  const [modulAktif, setModulAktif] = useState("dashboard");
  const [konteksNav, setKonteksNav] = useState(null);
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    // Registrasi Service Worker PWA
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // Dark Mode dari localStorage
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("kelasku_dark_mode") === "1";
      setDarkMode(saved);
      document.documentElement.classList.toggle("dark", saved);

      setOnline(navigator.onLine);
      const onUp = () => setOnline(true);
      const onDown = () => setOnline(false);
      window.addEventListener("online", onUp);
      window.addEventListener("offline", onDown);
      return () => {
        window.removeEventListener("online", onUp);
        window.removeEventListener("offline", onDown);
      };
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setCekAuth(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const [p, m] = await Promise.all([
            ambilProfilGuru(u.uid),
            ambilDaftarMapel(u.uid),
          ]);
          setProfil(p);
          setDaftarMapel(m);
          simpanCacheLogoLokal({
            logoUrl: p.logoUrl || "",
            namaSekolah: p.namaSekolah || "MI Salafiyah Wareng",
          });
        } catch {
          // biarkan nilai default
        }
      }
      setCekAuth(false);
    });
    return () => unsub();
  }, []);

  function toggleDarkMode() {
    const baru = !darkMode;
    setDarkMode(baru);
    document.documentElement.classList.toggle("dark", baru);
    localStorage.setItem("kelasku_dark_mode", baru ? "1" : "0");
  }

  function navigasiKe(modulId, konteks = null) {
    setKonteksNav(konteks ? { ...konteks, _ts: Date.now() } : null);
    setModulAktif(modulId);
    setDrawerBuka(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="max-w-md bg-white p-6 rounded-2xl border border-amber-200 shadow-sm space-y-2 text-center">
          <h1 className="font-bold text-lg text-amber-800">
            Konfigurasi Firebase Belum Terpasang
          </h1>
          <p className="text-xs text-slate-600">
            Pastikan 6 Environment Variables Firebase sudah diatur di dashboard Vercel.
          </p>
        </div>
      </div>
    );
  }

  if (cekAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Memuat KelasKu...
      </div>
    );
  }

  if (!user) {
    return <AuthForm />;
  }

  const infoMenu = MENU_NAV.find((m) => m.id === modulAktif) || MENU_NAV[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* OVERLAY HP */}
      {drawerBuka && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 md:hidden"
          onClick={() => setDrawerBuka(false)}
        />
      )}

      {/* SIDEBAR KIRI */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          drawerBuka ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-slate-100 flex items-center gap-3">
          <LogoSekolah
            logoUrl={profil.logoUrl}
            namaSekolah={profil.namaSekolah}
            size="md"
          />
          <div className="min-w-0">
            <h1 className="font-extrabold text-emerald-700 text-base leading-tight">
              KelasKu
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              {profil.namaSekolah || "MI Salafiyah Wareng"}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {MENU_NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => navigasiKe(item.id, null)}
              className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-center justify-between ${
                modulAktif === item.id
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span className="text-sm font-semibold">{item.label}</span>
              <span
                className={`text-[10px] ${
                  modulAktif === item.id ? "text-emerald-100" : "text-slate-400"
                }`}
              >
                {item.sub}
              </span>
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between px-2 text-[11px]">
            <span className="text-slate-500 truncate">{profil.namaGuru}</span>
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                online
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {online ? "Online" : "Offline"}
            </span>
          </div>
          <button
            onClick={logoutGuru}
            className="w-full py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
          >
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerBuka(true)}
              className="md:hidden px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-bold"
              aria-label="Buka menu"
            >
              ☰
            </button>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-800 text-sm sm:text-base truncate">
                {infoMenu.label}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {profil.namaSekolah || "MI Salafiyah Wareng"} • {infoMenu.sub}
              </p>
            </div>
          </div>
          <button
            onClick={toggleDarkMode}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-slate-50 shrink-0"
          >
            {darkMode ? "Terang" : "Gelap"}
          </button>
        </header>

        <main className="p-4 sm:p-5 max-w-5xl w-full mx-auto flex-1">
          {modulAktif === "dashboard" && (
            <ModulDashboard
              user={user}
              profil={profil}
              onNavigasi={navigasiKe}
            />
          )}
          {modulAktif === "kelas" && (
            <ModulKelasSiswa
              user={user}
              profilAwal={profil}
              onProfilBerubah={setProfil}
              daftarMapel={daftarMapel}
              onMapelBerubah={setDaftarMapel}
            />
          )}
          {modulAktif === "presensi" && (
            <ModulPresensi
              user={user}
              konteksAwal={konteksNav}
              onBukaKelasSiswa={() => navigasiKe("kelas")}
            />
          )}
          {modulAktif === "akademik" && (
            <ModulAkademik
              user={user}
              profil={profil}
              daftarMapel={daftarMapel}
              onMapelBerubah={setDaftarMapel}
              konteksAwal={konteksNav}
              onBukaKelasSiswa={() => navigasiKe("kelas")}
              onBukaKurikulum={() => navigasiKe("kurikulum")}
            />
          )}
          {modulAktif === "kurikulum" && (
            <ModulKurikulum
              user={user}
              daftarMapel={daftarMapel}
              onMapelBerubah={setDaftarMapel}
            />
          )}
          {modulAktif === "walikelas" && (
            <ModulWalikelas user={user} daftarMapel={daftarMapel} />
          )}
          {modulAktif === "laporan" && (
            <ModulLaporan
              user={user}
              profil={profil}
              daftarMapel={daftarMapel}
            />
          )}
          {modulAktif === "sistem" && (
            <ModulSistem
              user={user}
              darkMode={darkMode}
              onToggleDarkMode={toggleDarkMode}
              daftarMapel={daftarMapel}
            />
          )}
          {modulAktif === "pengaturan" && (
            <ModulPengaturan
              user={user}
              profil={profil}
              onProfilBerubah={setProfil}
              daftarMapel={daftarMapel}
              onMapelBerubah={setDaftarMapel}
              darkMode={darkMode}
              onToggleDarkMode={toggleDarkMode}
              konteksAwal={konteksNav}
            />
          )}
        </main>
      </div>
    </div>
  );
}
