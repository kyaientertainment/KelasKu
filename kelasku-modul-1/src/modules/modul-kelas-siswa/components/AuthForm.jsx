"use client";
import { useEffect, useState } from "react";
import { daftarGuru, loginGuru } from "../services/kelasSiswaService";
import LogoSekolah from "@/components/LogoSekolah";
import { bacaCacheLogoLokal } from "@/lib/logoHelper";

export default function AuthForm() {
  const [modeDaftar, setModeDaftar] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [namaGuru, setNamaGuru] = useState("");
  const [namaSekolah, setNamaSekolah] = useState("MI Salafiyah Wareng");
  const [logoCache, setLogoCache] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const cache = bacaCacheLogoLokal();
    if (cache.logoUrl) setLogoCache(cache.logoUrl);
    if (cache.namaSekolah) setNamaSekolah(cache.namaSekolah);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (modeDaftar) {
        await daftarGuru({ username, password, namaGuru, namaSekolah });
      } else {
        await loginGuru({ username, password });
      }
    } catch (err) {
      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Username atau password salah.");
      } else if (err.code === "auth/email-already-in-use") {
        setError("Username tersebut sudah terdaftar. Silakan pilih username lain.");
      } else {
        setError(err.message || "Terjadi kesalahan. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-emerald-50 to-slate-100">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <LogoSekolah
            logoUrl={logoCache}
            namaSekolah={namaSekolah}
            size="lg"
            className="mb-3"
          />
          <h1 className="text-2xl font-bold text-emerald-700">KelasKu</h1>
          <p className="text-sm text-slate-600 font-medium mt-0.5">
            {namaSekolah || "MI Salafiyah Wareng"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Administrasi kelas lengkap, cepat & ramah HP
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {modeDaftar && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap Guru
                </label>
                <input
                  type="text"
                  required
                  value={namaGuru}
                  onChange={(e) => setNamaGuru(e.target.value)}
                  placeholder="Misal: Ahmad Fauzi, S.Pd.I"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  required
                  value={namaSekolah}
                  onChange={(e) => setNamaSekolah(e.target.value)}
                  placeholder="MI Salafiyah Wareng"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Username
            </label>
            <input
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Misal: guru_kelas4"
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {error && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition disabled:opacity-60"
          >
            {loading
              ? "Memproses..."
              : modeDaftar
              ? "Buat Akun Guru"
              : "Masuk ke KelasKu"}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => {
              setModeDaftar(!modeDaftar);
              setError("");
            }}
            className="text-sm text-emerald-700 hover:underline font-medium"
          >
            {modeDaftar
              ? "Sudah punya akun? Masuk di sini"
              : "Belum punya akun? Daftar akun baru"}
          </button>
        </div>
      </div>
    </div>
  );
}
