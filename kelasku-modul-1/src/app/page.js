"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import AuthForm from "@/modules/modul-kelas-siswa/components/AuthForm";
import ModulKelasSiswa from "@/modules/modul-kelas-siswa/components/ModulKelasSiswa";
import {
  ambilProfilGuru,
  logoutGuru,
} from "@/modules/modul-kelas-siswa/services/kelasSiswaService";
import ModulPresensi from "@/modules/modul-presensi/components/ModulPresensi";
import ModulAkademik from "@/modules/modul-akademik/components/ModulAkademik";
import ModulKurikulum from "@/modules/modul-kurikulum/components/ModulKurikulum";

const DAFTAR_MENU = [
  {
    id: "kelas",
    nomor: "1",
    label: "Kelas & Siswa",
    sublabel: "Tahun ajaran, kelas & data siswa",
    ikon: (
      <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id: "presensi",
    nomor: "2",
    label: "Presensi",
    sublabel: "Absensi 1-tap & rekap kehadiran",
    ikon: (
      <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  },
  {
    id: "akademik",
    nomor: "3",
    label: "Akademik",
    sublabel: "Buku nilai, jurnal & tugas/PR",
    ikon: (
      <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    id: "kurikulum",
    nomor: "4",
    label: "Kurikulum & TP",
    sublabel: "Bank TP, remedial, progres & materi",
    ikon: (
      <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
  },
];

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [profil, setProfil] = useState({
    namaGuru: "",
    namaSekolah: "MI Salafiyah Wareng",
  });
  const [tabAktif, setTabAktif] = useState("kelas");
  const [editProfil, setEditProfil] = useState(false);
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setMemuat(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const p = await ambilProfilGuru(currentUser.uid);
          setProfil(p);
        } catch {
          // biarkan profil bawaan sementara
        }
      }
      setMemuat(false);
    });
    return () => unsubscribe();
  }, []);

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white p-6 rounded-2xl border border-amber-200 shadow-sm space-y-3">
          <h1 className="text-lg font-bold text-amber-800">
            Konfigurasi Firebase Belum Diisi
          </h1>
          <p className="text-sm text-slate-600">
            Aplikasi <strong>KelasKu</strong> sudah berhasil tayang, tetapi 6
            kunci <strong>Environment Variables</strong> Firebase belum
            dimasukkan di pengaturan Vercel.
          </p>
          <p className="text-xs text-slate-500">
            Buka Vercel → Settings → Environment Variables → masukkan 6 kunci
            NEXT_PUBLIC_FIREBASE_* → lalu klik Redeploy.
          </p>
        </div>
      </div>
    );
  }

  if (memuat) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Memuat KelasKu...
      </div>
    );
  }

  if (!user) {
    return <AuthForm />;
  }

  const menuAktifObj =
    DAFTAR_MENU.find((m) => m.id === tabAktif) || DAFTAR_MENU[0];

  function pilihMenu(id) {
    setTabAktif(id);
    if (id !== "kelas") setEditProfil(false);
    setSidebarTerbuka(false);
  }

  function bukaProfilDariSidebar() {
    setTabAktif("kelas");
    setEditProfil((prev) => (tabAktif === "kelas" ? !prev : true));
    setSidebarTerbuka(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Lapisan Gelap Belakang Sidebar (Khusus Layar HP saat Menu Dibuka) */}
      {sidebarTerbuka && (
        <div
          onClick={() => setSidebarTerbuka(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
          aria-hidden="true"
        />
      )}

      {/* ==================== BILAH NAVIGASI SAMPING KIRI (SIDEBAR) ==================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-200 ease-in-out md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          sidebarTerbuka ? "translate-x-0 shadow-xl" : "-translate-x-full"
        }`}
      >
        {/* Header Hijau Sidebar */}
        <div className="bg-emerald-700 text-white p-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-bold text-lg leading-tight tracking-tight">
              KelasKu
            </h1>
            <p className="text-xs text-emerald-100 truncate mt-0.5">
              {profil.namaGuru || "Guru"}
            </p>
            <p className="text-[11px] text-emerald-200 truncate">
              {profil.namaSekolah}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarTerbuka(false)}
            className="md:hidden text-emerald-100 hover:text-white p-1 rounded-lg"
            aria-label="Tutup menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Daftar Menu Navigasi Vertikal */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Menu Utama
          </div>
          {DAFTAR_MENU.map((item) => {
            const aktif = tabAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => pilihMenu(item.id)}
                className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  aktif
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent"
                }`}
              >
                <span
                  className={`mt-0.5 ${
                    aktif ? "text-emerald-700" : "text-slate-400"
                  }`}
                >
                  {item.ikon}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-snug">
                    {item.nomor}. {item.label}
                  </div>
                  <div
                    className={`text-[11px] leading-tight mt-0.5 ${
                      aktif ? "text-emerald-700/80" : "text-slate-400"
                    }`}
                  >
                    {item.sublabel}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bagian Bawah Sidebar: Profil & Keluar */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-1.5">
          <button
            type="button"
            onClick={bukaProfilDariSidebar}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200/70 transition"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Ubah Profil Guru & Sekolah
          </button>
          <button
            type="button"
            onClick={logoutGuru}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 transition"
          >
            <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* ==================== AREA KONTEN KANAN ==================== */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Bilah Atas Ringkas (Khusus HP untuk Tombol Buka Menu Kiri) */}
        <header className="sticky top-0 z-20 bg-emerald-700 text-white px-4 py-3 flex items-center justify-between gap-3 shadow-sm md:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarTerbuka(true)}
              className="p-1.5 -ml-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-800 border border-emerald-500"
              aria-label="Buka bilah navigasi"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="min-w-0">
              <div className="font-bold text-sm leading-tight truncate">
                {menuAktifObj.nomor}. {menuAktifObj.label}
              </div>
              <div className="text-[11px] text-emerald-100 truncate">
                KelasKu • {profil.namaSekolah}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={bukaProfilDariSidebar}
            className="text-xs bg-emerald-600 hover:bg-emerald-800 px-2.5 py-1.5 rounded-lg border border-emerald-500 shrink-0"
          >
            Profil
          </button>
        </header>

        {/* Isi Modul Aktif */}
        <div className="flex-1">
          {tabAktif === "kelas" && (
            <ModulKelasSiswa
              user={user}
              hideHeader={true}
              editProfilEksternal={editProfil}
              onTutupEditProfil={() => setEditProfil(false)}
              onProfilBerubah={(p) => setProfil(p)}
              onBukaPresensi={() => pilihMenu("presensi")}
              onBukaAkademik={() => pilihMenu("akademik")}
            />
          )}

          {tabAktif === "presensi" && (
            <ModulPresensi
              user={user}
              onBukaKelasSiswa={() => pilihMenu("kelas")}
            />
          )}

          {tabAktif === "akademik" && (
            <ModulAkademik
              user={user}
              onBukaKelasSiswa={() => pilihMenu("kelas")}
              onBukaKurikulum={() => pilihMenu("kurikulum")}
            />
          )}

          {tabAktif === "kurikulum" && (
            <ModulKurikulum
              user={user}
              onBukaKelasSiswa={() => pilihMenu("kelas")}
              onBukaAkademik={() => pilihMenu("akademik")}
            />
          )}
        </div>
      </div>
    </div>
  );
}
