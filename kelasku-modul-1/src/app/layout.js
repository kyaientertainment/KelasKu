import "./globals.css";

export const metadata = {
  title: "KelasKu — MI Salafiyah Wareng",
  description: "Aplikasi web administrasi kelas yang ringan, cepat, dan ramah HP.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  );
}
