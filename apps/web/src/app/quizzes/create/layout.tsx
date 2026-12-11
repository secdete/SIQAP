import type { Metadata } from "next";

export const metadata: Metadata = {
  // Explicit suffix: a plain title at this depth skips the root template
  // (the /quizzes layout sits in between without one).
  title: "Buat Kuis • SIQAP",
  robots: { index: false, follow: true },
};

export default function CreateQuizLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
