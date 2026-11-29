import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CarePulse AI | 10Alytics Health Capacity & Burnout Copilot",
  description:
    "Early-warning staff burnout prediction and peer-adjusted resource efficiency platform built by Team The Aces for the 10Alytics Hackathon.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-[#F8F9FA] text-[#111827]`}>
        {children}
      </body>
    </html>
  );
}
