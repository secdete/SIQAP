import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Buat Kuis",
  robots: { index: false, follow: true },
};

export default function CreateQuizLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
