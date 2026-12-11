import type { Metadata } from "next";

// Session report: per-session data, never indexed.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ pin: string }>;
}): Promise<Metadata> {
  const { pin } = await params;
  return {
    title: `Laporan Sesi ${pin}`,
    robots: { index: false, follow: false },
  };
}

export default function ReportsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
