import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FinRights Agent",
  description:
    "Turn bank statements into evidence-backed complaint workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="border-t border-[#d8d2c3] bg-[#f7f5f0] px-6 py-4 text-center text-xs text-[#5f5a50]">
          Not legal advice. FinRights shows synthetic demo statements only; do not enter real card, account or personal
          details. Nothing is sent or filed for you.
        </footer>
      </body>
    </html>
  );
}
