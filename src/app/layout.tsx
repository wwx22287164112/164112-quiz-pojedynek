import type { Metadata, Viewport } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import AppNavbar from "@/components/AppNavbar";
import { ToastProvider } from "@/components/ToastProvider";
import { isAdmin } from "@/lib/auth/current";

export const metadata: Metadata = {
  title: "Quiz-pojedynek",
  description: "Quiz dla dwóch graczy rozgrywany na zmianę",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// async: reads the admin cookie so the navbar knows whether to show "Wyloguj"
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>
        <ToastProvider>
          <AppNavbar isAdmin={await isAdmin()} />
          <main className="container pb-5">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
