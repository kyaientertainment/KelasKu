import "./globals.css";

export const metadata = {
  title: "KelasKu — MI Salafiyah Wareng",
  description:
    "Aplikasi web administrasi kelas lengkap, ringan, cepat, dan ramah HP.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
