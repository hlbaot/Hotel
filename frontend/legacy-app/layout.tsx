import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import { AuthProvider } from "../hooks/useAuth";
import "../scss/tailwind.css";
import "../scss/globals.scss";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Trọ Ơi - Hệ Thống Quản Lý & Thuê Phòng Trọ Ấm Áp",
  description: "Không gian sống thân thiện, quản lý phòng trọ minh bạch, tiện lợi ngay trên điện thoại của bạn.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={nunito.variable}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
