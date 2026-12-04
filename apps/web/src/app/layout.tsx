import type { Metadata } from "next";
import { CookieConsentProvider } from "@/components/CookieConsent";
import { PlannerProvider } from "@/components/PlannerProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Opinto Planner — Finnish Higher Education Course Planner",
  description:
    "Deterministic academic scheduling, conflict analysis, RIPA cross-study tracking, and scenario planning for all 35 Finnish Universities & UAS.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-canvas text-text-primary antialiased">
        <CookieConsentProvider>
          <PlannerProvider>{children}</PlannerProvider>
        </CookieConsentProvider>
      </body>
    </html>
  );
}
