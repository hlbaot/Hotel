"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "../Logo/Logo";
import { Button } from "../Button/Button";
import { Navbar, NavItem } from "../Navbar/Navbar";
import { useAuth } from "../../hooks/useAuth";

interface HeaderProps {
  navItems?: NavItem[];
  variant?: "guest" | "customer" | "admin";
  className?: string;
}

const DEFAULT_GUEST_NAV: NavItem[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Phòng trống", href: "/#rooms" },
  { label: "Đánh giá & Góp ý", href: "/#reviews" },
];

const DEFAULT_CUSTOMER_NAV: NavItem[] = [
  { label: "Hồ sơ của tôi", href: "/me" },
  { label: "Hợp đồng & Phòng", href: "/me#contracts" },
  { label: "Hóa đơn điện nước", href: "/me#invoices" },
];

export const Header: React.FC<HeaderProps> = ({
  navItems,
  variant = "guest",
  className = "",
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const items =
    navItems || (variant === "customer" ? DEFAULT_CUSTOMER_NAV : DEFAULT_GUEST_NAV);

  return (
    <header
      className={`sticky top-0 z-50 w-full bg-[#FBF7F2]/92 backdrop-blur-md border-b border-[#EFE8DE] shadow-[0_1px_10px_rgba(59,54,50,0.04)] ${className}`}
    >
      <div className="w-full max-w-[1200px] mx-auto px-4 md:px-6 h-[72px] grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-4">
        {/* Logo */}
        <div className="justify-self-start flex items-center">
          <Logo size="md" showSlogan={variant !== "admin"} />
        </div>

        {/* Desktop Navbar (Centered) */}
        <div className="hidden md:flex justify-self-center items-center">
          <Navbar items={items} />
        </div>

        {/* Desktop Auth / User Action */}
        <div className="hidden md:flex justify-self-end items-center gap-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-[#7A726B] whitespace-nowrap">
                Chào, <strong className="text-[#3B3632]">{user?.fullName || user?.username}</strong>
              </span>
              {user?.role === "ADMIN" && variant !== "admin" && (
                <Link href="/admin">
                  <Button variant="outline" size="sm">
                    Khu Quản trị
                  </Button>
                </Link>
              )}
              {user?.role === "CUSTOMER" && variant !== "customer" && (
                <Link href="/me">
                  <Button variant="outline" size="sm">
                    Phòng của tôi
                  </Button>
                </Link>
              )}
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Đăng xuất
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Đăng nhập
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Đăng ký ngay
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Toggle Button */}
        <button
          type="button"
          className="md:hidden justify-self-end flex items-center justify-center w-10 h-10 rounded-lg text-[#3B3632] hover:bg-black/5 transition-colors"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Mở menu điều hướng"
          aria-expanded={mobileMenuOpen}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-6 h-6"
          >
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden flex flex-col gap-3 p-4 bg-white border-b border-[#EFE8DE] shadow-md animate-in slide-in-from-top-2 duration-150">
          <Navbar
            items={items}
            orientation="vertical"
            onItemClick={() => setMobileMenuOpen(false)}
          />

          <div className="pt-3 mt-1 border-t border-[#EFE8DE] flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <div className="text-xs text-[#7A726B] px-3 py-1">
                  Đang đăng nhập: <strong>{user?.fullName}</strong> ({user?.role})
                </div>
                {user?.role === "ADMIN" && (
                  <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="outline" fullWidth size="md">
                      Trang Quản trị
                    </Button>
                  </Link>
                )}
                {user?.role === "CUSTOMER" && (
                  <Link href="/me" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="outline" fullWidth size="md">
                      Hồ sơ & Phòng thuê
                    </Button>
                  </Link>
                )}
                <Button variant="ghost" fullWidth size="md" onClick={handleLogout}>
                  Đăng xuất
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" fullWidth size="md">
                    Đăng nhập
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" fullWidth size="md">
                    Đăng ký
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
