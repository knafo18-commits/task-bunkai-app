import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI業務改善ワークスペース",
  description: "業務フローのAI活用改善を支援するツール",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" style={{ height: '100%' }}>
      <body style={{ height: '100%' }}>{children}</body>
    </html>
  );
}
