import { NATIVE_ROUTE_SCRIPT } from "@/lib/nativeRoute";
import { asset } from "@/lib/base";
import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import PWARegister from "@/components/PWARegister";
import TextZoom from "@/components/TextZoom";

export const metadata: Metadata = {
  title: "VSLV · Học ngôn ngữ ký hiệu",
  description:
    "Học ngôn ngữ ký hiệu Việt Nam — xem mẫu, bật camera, app chấm đúng/sai ngay trên máy.",
  manifest: asset("/manifest.json"),
  applicationName: "VSLV",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "VSLV" },
  icons: { icon: asset("/favicon.png"), apple: asset("/icons/apple-touch-icon.png") },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <script dangerouslySetInnerHTML={{ __html: NATIVE_ROUTE_SCRIPT }} />
      </head>
      <body>
        {children}
        <PWARegister />
        <TextZoom />
      </body>
    </html>
  );
}
