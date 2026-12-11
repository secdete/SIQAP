import type { Metadata } from "next";
import { Anton, Inter, Montserrat } from "next/font/google";
import "./globals.css";

// Self-hosted via next/font: no render-blocking request to fonts.googleapis.com
// and no layout shift (DESIGN.md §Font).
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-montserrat",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://siqap.vercel.app"),
  title: {
    default: "SIQAP • Sistem Informasi Akademik Pelajar",
    template: "%s • SIQAP",
  },
  description:
    "Platform kuis interaktif multiplayer realtime. Host kuis kelas, pameran, atau event dengan kapasitas 100-300 pemain gratis, AI quiz generator, dan scoring otomatis.",
  keywords: [
    "kuis interaktif",
    "quiz realtime",
    "kuis kelas",
    "AI quiz generator",
    "kuis multiplayer",
    "SIQAP",
  ],
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://siqap.vercel.app",
    siteName: "SIQAP",
    title: "SIQAP • Sistem Informasi Akademik Pelajar",
    description:
      "Platform kuis interaktif multiplayer realtime. Host kuis kelas, pameran, atau event dengan kapasitas 100-300 pemain gratis, AI quiz generator, dan scoring otomatis.",
  },
  twitter: {
    card: "summary",
    title: "SIQAP • Sistem Informasi Akademik Pelajar",
    description:
      "Platform kuis interaktif multiplayer realtime gratis untuk 100-300 pemain, lengkap dengan AI quiz generator.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${montserrat.variable} ${anton.variable}`}
    >
      <body className="bg-siqap-sand text-siqap-navy-dark min-h-screen antialiased selection:bg-siqap-orange selection:text-siqap-navy">
        {children}
      </body>
    </html>
  );
}
