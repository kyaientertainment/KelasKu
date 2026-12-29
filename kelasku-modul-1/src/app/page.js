"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import AuthForm from "@/modules/modul-kelas-siswa/components/AuthForm";
import ModulKelasSiswa from "@/modules/modul-kelas-siswa/components/ModulKelasSiswa";

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setMemuat(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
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

  return user ? <ModulKelasSiswa user={user} /> : <AuthForm />;
}
