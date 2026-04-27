import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fulfillment Dashboard",
  description: "Sell Abroad — orders fulfillment monitoring",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
