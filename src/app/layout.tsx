import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Plemenito · cene zlata in srebra",
  description: "Cene zlata in srebra v živo, kalkulator premije in portfelj plemenitih kovin.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sl">
      <body className="antialiased">{children}</body>
    </html>
  );
}
