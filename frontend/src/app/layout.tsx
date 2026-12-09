import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { ClerkShell } from "@/components/ClerkShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "RESQNET — Emergency Coordination & Public Safety",
  description:
    "Connected emergency incident reporting, resource coordination, and public shelter & safety information.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ClerkShell>
          <AppShell>{children}</AppShell>
        </ClerkShell>
      </body>
    </html>
  );
}
