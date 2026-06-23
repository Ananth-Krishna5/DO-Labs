import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataObserve — Data Explorer",
  description:
    "Free data tools for everyone. Convert CSV, Excel, JSON, and SQLite files into charts — no signup required.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden antialiased">
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
