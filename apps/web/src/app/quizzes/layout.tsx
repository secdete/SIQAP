import type { Metadata } from "next";

// Dashboard pages are functional, not content: keep them out of the index.
export const metadata: Metadata = {
  title: "Koleksi Kuis",
  robots: { index: false, follow: true },
};

export default function QuizzesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
