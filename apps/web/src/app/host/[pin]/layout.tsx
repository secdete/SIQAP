import type { Metadata } from "next";

// Projector view for the host: utility screen, never indexed.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ pin: string }>;
}): Promise<Metadata> {
  const { pin } = await params;
  return {
    title: `Layar Host ${pin}`,
    robots: { index: false, follow: false },
  };
}

export default function HostLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
