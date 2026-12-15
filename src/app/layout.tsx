import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nomad — AI advertising intelligence",
  description:
    "Describe your business, let Nomad build and manage your Meta advertising campaigns, and talk to customers automatically.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-paper text-ink font-sans">{children}</body>
    </html>
  );
}
