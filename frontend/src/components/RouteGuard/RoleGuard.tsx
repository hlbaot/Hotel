"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../../hooks/useAuth";
import { Role } from "../../types";
import { Button } from "../Button/Button";

interface RoleGuardProps {
  allowedRoles: Role[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Kiểm tra phiên đăng nhập
    if (!isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }

    setChecking(false);
  }, [isAuthenticated, router, pathname]);

  if (checking) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-[#2F8F83] border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-semibold text-[#7A726B]">
          Đang xác thực quyền truy cập...
        </span>
      </div>
    );
  }

  // Trường hợp đã đăng nhập nhưng không đủ quyền (ví dụ CUSTOMER truy cập /admin)
  if (user && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#EFE8DE] rounded-2xl p-8 text-center shadow-lg">
          <div className="w-16 h-16 bg-[#FDF1EF] text-[#DE6456] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
            🚫
          </div>
          <h2 className="text-xl font-bold text-[#3B3632] mb-2">
            Không Có Quyền Truy Cập
          </h2>
          <p className="text-sm text-[#7A726B] mb-6 leading-relaxed">
            Tài khoản của bạn ({user.role}) không có quyền truy cập vào khu vực này. Vui lòng liên hệ ban quản trị hoặc quay lại trang cá nhân.
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              fullWidth
              size="md"
              onClick={() => router.push(user.role === "ADMIN" ? "/admin" : "/me")}
            >
              Về trang của bạn ({user.role === "ADMIN" ? "Quản trị" : "Phòng của tôi"})
            </Button>
            <Button
              variant="outline"
              fullWidth
              size="md"
              onClick={() => router.push("/")}
            >
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
