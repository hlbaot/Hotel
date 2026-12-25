"use client";

import React from "react";
import { Header } from "../../components/Header/Header";
import { Logo } from "../../components/Logo/Logo";
import styles from "../../scss/layouts/GuestLayout.module.scss";

interface GuestLayoutProps {
  children: React.ReactNode;
}

export const GuestLayout: React.FC<GuestLayoutProps> = ({ children }) => {
  return (
    <div className={styles.layoutWrapper}>
      {/* Header & Navbar Component */}
      <Header variant="guest" />

      {/* Main Content */}
      <main className={styles.mainContent}>{children}</main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <div className={styles.footerBrand}>
            <Logo size="sm" showSlogan />
            <p className={styles.footerDesc}>
              Hệ thống quản lý phòng trọ tiện lợi, mang lại cảm giác an tâm và ấm áp như chính ngôi nhà của bạn.
            </p>
          </div>
          <div className={styles.footerCopy}>
            &copy; 2026 Trọ Ơi. Thiết kế dành cho sự bình yên của bạn.
          </div>
        </div>
      </footer>
    </div>
  );
};
