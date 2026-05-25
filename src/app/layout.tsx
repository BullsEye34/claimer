import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { UserProvider } from "@/components/UserContext";
import { ensureWorkerStarted } from "@/lib/worker-init";
import { getSession } from "@/lib/auth";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

ensureWorkerStarted();

export const metadata: Metadata = {
  title: "Claimer — AI Claims Processing",
  description: "AI-powered insurance claims processing and fraud detection",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();

  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-gray-50 flex flex-col">
        <UserProvider user={user}>
          <Nav />
          <main className="flex-1 container mx-auto px-4 py-8 max-w-7xl">
            {children}
          </main>
        </UserProvider>
      </body>
    </html>
  );
}
