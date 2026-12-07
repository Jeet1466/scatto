import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Scatto Studio", description: "Turn a product URL into a narrated video." };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
