import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LXC UID/GID Mapping Calculator",
  description: "Calculate LXC UID/GID mappings for Proxmox unprivileged containers",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

