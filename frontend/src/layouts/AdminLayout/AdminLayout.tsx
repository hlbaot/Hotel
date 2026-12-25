"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../../hooks/useAuth";
import { Logo } from "../../components/Logo/Logo";
import { Button } from "../../components/Button/Button";
import styles from "../../scss/layouts/AdminLayout.module.scss";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const navItems = [
    { label: "Tổng quan (Dashboard)", href: "/admin", icon: "📊" },
    { label: "Quản lý phòng trọ", href: "#rooms", icon: "🚪", badge: "Sắp ra mắt" },
    { label: "Hợp đồng thuê", href: "#contracts", icon: "📝", badge: "Sắp ra mắt" },
    { label: "Hóa đơn điện nước", href: "#invoices", icon: "🧾", badge: "Sắp ra mắt" },
    { label: "Yêu cầu thuê phòng", href: "#requests", icon: "📬", badge: "Sắp ra mắt" },
  ];

  return (
    <div className={styles.adminWrapper}>
      {/* Sidebar Mobile Overlay */}
      {sidebarOpen && (
        <div
          className={styles.overlay}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <Logo size="md" />
          <span className={styles.badgeAdmin}>Quản trị</span>
        </div>

        <nav className={styles.sidebarNav}>
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`${styles.navItem} ${pathname === item.href ? styles.active : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
              {item.badge && <span className={styles.navBadge}>{item.badge}</span>}
            </Link>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.adminProfile}>
            <span className={styles.adminName}>{user?.fullName || "Chủ trọ"}</span>
            <span className={styles.adminEmail}>@{user?.username || "admin"}</span>
          </div>
          <Button variant="ghost" size="sm" fullWidth onClick={handleLogout}>
            Đăng xuất
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={styles.contentArea}>
        <header className={styles.topBar}>
          <button
            type="button"
            className={styles.menuToggle}
            onClick={() => setSidebarOpen(true)}
            aria-label="Mở menu quản trị"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.toggleIcon}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className={styles.topBarTitle}>Khu Vực Quản Trị Trọ Ơi</div>
          <Link href="/" className={styles.viewSiteLink}>
            Xem trang chủ &rarr;
          </Link>
        </header>

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
};
