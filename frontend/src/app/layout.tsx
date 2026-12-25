import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/latin-800.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-800.css";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers, Shell } from "../shared/shell";
import "./detail.css";
import "./explore.css";
import "./forms.css";
import "./globals.css";
import "./workspace.css";
export const metadata: Metadata = {
  title: { template: "%s · Trọ Ơi", default: "Trọ Ơi — Tìm phòng trọ dài hạn" },
  description:
    "Khám phá phòng trọ, so sánh chi phí hằng tháng và đặt lịch xem phòng gần bạn.",
  openGraph: {
    title: "Trọ Ơi",
    description: "Tìm phòng theo vị trí và ngân sách của bạn.",
    locale: "vi_VN",
    type: "website",
    images: ["/images/logo.png"],
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};
export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
