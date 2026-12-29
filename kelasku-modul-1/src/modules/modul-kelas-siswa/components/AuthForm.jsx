"use client";
import { useState } from "react";
import { daftarGuru, loginGuru } from "../services/kelasSiswaService";

export default function AuthForm() {
  const [modeDaftar, setModeDaftar] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [namaGuru, setNamaGuru] = useState("");
  const [namaSekolah, setNamaSekolah] = useState("MI Salafiyah Wareng");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      if (err.code === "auth/email-already-in-use") {
        setError("Username sudah dipakai guru lain. Silakan pilih username lain.");
      } else if (err.code === "auth/invalid-credential") {
        setError("Username atau password salah. Silakan cek kembali.");
      } else if (err.code === "auth/operation-not-allowed") {
        setError("Login Email/Password belum dinyalakan di Firebase Console.");
      } else {
        setError(err.message || "Terjadi kendala saat masuk.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-emerald-700">KelasKu</h1>
          <p className="text-sm text-slate-500 mt-1">
            Administrasi Kelas Praktis • MI Salafiyah Wareng
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Username (tanpa spasi)
            </label>
            <input
              type="text"
              required
              placeholder="contoh: budi_mi"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Password (minimal 6 karakter)
            </label>
            <input
              type="password"
              required
              placeholder="••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {modeDaftar && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap Guru
                </label>
                <input
                  type="text"
                  required
                  placeholder="contoh: Ahmad Fauzi, S.Pd."
                  value={namaGuru}
                  onChange={(e) => setNamaGuru(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Madrasah / Sekolah
                </label>
                <input
                  type="text"
                  required
                  value={namaSekolah}
                  onChange={(e) => setNamaSekolah(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition disabled:opacity-50"
          >
            {loading ? "Memproses..." : modeDaftar ? "Daftar Akun Guru" : "Masuk"}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-slate-600">
          {modeDaftar ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <button
            type="button"
            onClick={() => {
              setModeDaftar(!modeDaftar);
              setError("");
            }}
            className="text-emerald-700 font-semibold hover:underline"
          >
            {modeDaftar ? "Masuk di sini" : "Daftar gratis"}
          </button>
        </div>
      </div>
    </div>
  );
}
