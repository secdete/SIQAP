import type { Metadata } from "next";

// Player screen: per-session, never indexed.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ pin: string }>;
}): Promise<Metadata> {
  const { pin } = await params;
  return {
    title: `Main Kuis ${pin}`,
    robots: { index: false, follow: false },
  };
}

export default function PlayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
