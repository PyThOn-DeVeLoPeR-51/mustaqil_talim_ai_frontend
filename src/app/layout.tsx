import type { Metadata } from "next";
import "./globals.css";
import { LocaleProvider, LanguageSwitcher } from "@/i18n/provider";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Mustaqil Ta'lim Platformasi",
  description: "Chizmachilik mustaqil ta'lim topshiriqlari va AI-tahlil platformasi",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body className="font-sans antialiased">
        <LocaleProvider>
          <LanguageSwitcher />
          {children}
          <Toaster richColors />
        </LocaleProvider>
      </body>
    </html>
  );
}
