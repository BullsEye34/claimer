import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { ensureWorkerStarted } from "@/lib/worker-init";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

ensureWorkerStarted();

export const metadata: Metadata = {
  title: "InsurTech POC — Claims & Fraud",
  description: "AI-powered claims processing and fraud detection",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-gray-50 flex flex-col">
        <Nav />
        <main className="flex-1 container mx-auto px-4 py-8 max-w-7xl">{children}</main>
      </body>
    </html>
  );
}
