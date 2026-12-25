"use client";

import React from "react";
import Link from "next/link";
import { Header } from "../../components/Header/Header";
import styles from "../../scss/layouts/CustomerLayout.module.scss";

interface CustomerLayoutProps {
  children: React.ReactNode;
}

export const CustomerLayout: React.FC<CustomerLayoutProps> = ({ children }) => {
  return (
    <div className={styles.layoutWrapper}>
      {/* Header & Navbar Component */}
      <Header variant="customer" />

      <main className={styles.mainContent}>{children}</main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <span>&copy; 2026 Trọ Ơi - Dành cho khách thuê</span>
          <Link href="/" className={styles.backHome}>
            Xem danh sách phòng trống
          </Link>
        </div>
      </footer>
    </div>
  );
};
