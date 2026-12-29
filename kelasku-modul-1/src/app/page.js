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

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [profil, setProfil] = useState({
    namaGuru: "",
    namaSekolah: "MI Salafiyah Wareng",
  });
  const [tabAktif, setTabAktif] = useState("kelas"); // "kelas" | "presensi" | "akademik"
  const [editProfil, setEditProfil] = useState(false);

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

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Header & Navigasi Sticky Bersama (Anti Tumpang Tindih) */}
      <div className="sticky top-0 z-20 shadow-sm">
        <header className="bg-emerald-700 text-white p-4">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
            <div>
              <h1 className="font-bold text-lg leading-tight">KelasKu</h1>
              <p className="text-xs text-emerald-100">
                {profil.namaGuru || "Guru"} • {profil.namaSekolah}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setTabAktif("kelas");
                  setEditProfil((prev) => (tabAktif === "kelas" ? !prev : true));
                }}
                className="text-xs bg-emerald-600 hover:bg-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-500"
              >
                Profil
              </button>
              <button
                onClick={logoutGuru}
                className="text-xs bg-emerald-800 hover:bg-emerald-900 px-3 py-1.5 rounded-lg"
              >
                Keluar
              </button>
            </div>
          </div>
        </header>

        {/* Navigasi Antar Modul (Mobile-First) */}
        <nav className="bg-white border-b border-slate-200">
          <div className="max-w-2xl mx-auto flex px-1">
            <button
              onClick={() => setTabAktif("kelas")}
              className={`flex-1 py-3 text-xs sm:text-sm font-semibold border-b-2 transition ${
                tabAktif === "kelas"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              1. Kelas & Siswa
            </button>
            <button
              onClick={() => {
                setEditProfil(false);
                setTabAktif("presensi");
              }}
              className={`flex-1 py-3 text-xs sm:text-sm font-semibold border-b-2 transition ${
                tabAktif === "presensi"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              2. Presensi
            </button>
            <button
              onClick={() => {
                setEditProfil(false);
                setTabAktif("akademik");
              }}
              className={`flex-1 py-3 text-xs sm:text-sm font-semibold border-b-2 transition ${
                tabAktif === "akademik"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              3. Akademik
            </button>
          </div>
        </nav>
      </div>

      {/* Isi Modul Aktif */}
      {tabAktif === "kelas" && (
        <ModulKelasSiswa
          user={user}
          hideHeader={true}
          editProfilEksternal={editProfil}
          onTutupEditProfil={() => setEditProfil(false)}
          onProfilBerubah={(p) => setProfil(p)}
          onBukaPresensi={() => {
            setEditProfil(false);
            setTabAktif("presensi");
          }}
          onBukaAkademik={() => {
            setEditProfil(false);
            setTabAktif("akademik");
          }}
        />
      )}

      {tabAktif === "presensi" && (
        <ModulPresensi
          user={user}
          onBukaKelasSiswa={() => setTabAktif("kelas")}
        />
      )}

      {tabAktif === "akademik" && (
        <ModulAkademik
          user={user}
          onBukaKelasSiswa={() => setTabAktif("kelas")}
        />
      )}
    </div>
  );
}
