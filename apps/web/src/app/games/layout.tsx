import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Arena Games",
  description:
    "Mainkan games latihan SIQAP: puzzle, menghafal gambar, cocokkan gambar, tarik garis, dan kuis cepat — langsung dari browser.",
};

export default function GamesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
