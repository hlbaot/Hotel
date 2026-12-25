"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import type { User } from "@tro/shared";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChevronDown,
  GraduationCap,
  Heart,
  House,
  LogOut,
  Map,
  Menu,
  MessageCircle,
  Moon,
  PanelsTopLeft,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserRound,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { api, useData, useViewer } from "./api";
import { Sheet } from "./ui";
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 20000,
            refetchOnWindowFocus: true,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster richColors position="top-center" duration={3000} />
    </QueryClientProvider>
  );
}
export function Logo() {
  return (
    <Link className="brand" href="/" aria-label="Trọ Ơi · Trang chủ">
      <img
        src="/images/logo.png"
        alt="Trọ Ơi"
        className="brandLogo"
        width={127}
        height={44}
      />
    </Link>
  );
}
export const tenantLinks = [
  ["/discover", "Gợi ý cho bạn"],
  ["/me/profile", "Hồ sơ cá nhân"],
  ["/me/preferences", "Tiêu chí tìm phòng"],
  ["/me/favorites", "Đã lưu"],
  ["/me/compare", "So sánh"],
  ["/me/appointments", "Lịch xem phòng"],
  ["/me/messages", "Tin nhắn"],
  ["/me/notifications", "Thông báo"],
  ["/me/contracts", "Hợp đồng"],
  ["/me/invoices", "Hóa đơn"],
  ["/me/search-history", "Lịch sử tìm"],
  ["/me/saved-searches", "Tìm kiếm đã lưu"],
  ["/me/settings", "Cài đặt"],
];
export const ownerLinks = [
  ["/landlord", "Tổng quan"],
  ["/landlord/properties", "Khu trọ"],
  ["/landlord/rooms", "Quản lý phòng"],
  ["/landlord/listings", "Tin đăng"],
  ["/landlord/appointments", "Lịch xem"],
  ["/landlord/messages", "Tin nhắn"],
  ["/landlord/tenants", "Khách thuê"],
  ["/landlord/contracts", "Hợp đồng"],
  ["/landlord/invoices", "Hóa đơn"],
  ["/landlord/payments", "Thu tiền"],
  ["/landlord/analytics", "Thống kê"],
  ["/landlord/import", "Nhập bảng tính"],
  ["/landlord/settings", "Cài đặt"],
];
export const adminLinks = [
  ["/admin", "Tổng quan"],
  ["/admin/users", "Tài khoản"],
  ["/admin/landlords", "Hồ sơ chủ trọ"],
  ["/admin/properties", "Khu trọ"],
  ["/admin/rooms", "Phòng"],
  ["/admin/listings", "Tin đăng"],
  ["/admin/moderation", "Kiểm duyệt"],
  ["/admin/reports", "Báo cáo"],
  ["/admin/reviews", "Đánh giá"],
  ["/admin/universities", "Trường học"],
  ["/admin/campuses", "Cơ sở"],
  ["/admin/appointments", "Lịch xem"],
  ["/admin/analytics", "Thống kê"],
  ["/admin/audit-logs", "Nhật ký"],
  ["/admin/ai-monitoring", "Hoạt động TroAI"],
  ["/admin/settings", "Cấu hình"],
];
export function ownerHref(user?: User | null) {
  return user?.roles.includes("LANDLORD")
    ? "/landlord/listings/new"
    : "/landlord/onboarding";
}
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    session = useViewer(),
    user = session.data,
    qc = useQueryClient();
  const [open, setOpen] = useState(false),
    [dark, setDark] = useState(false);
  const alerts = useData<{ seen: boolean }[]>(
    "me/notifications",
    undefined,
    !!user,
    45000,
  );
  const unread = alerts.data?.some((n) => !n.seen);
  const auth = [
    "/register",
    "/login",
    "/verify-email",
    "/reset-password",
    "/forgot-password",
    "/onboarding",
  ].includes(path);
  const hideBottom =
    auth ||
    path.startsWith("/rooms/") ||
    path === "/assistant" ||
    path === "/map" ||
    path.endsWith("/messages");
  useEffect(() => {
    const v = localStorage.getItem("theme") === "dark";
    document.documentElement.classList.toggle("dark", v);
    const raf = requestAnimationFrame(() => setDark(v));
    return () => cancelAnimationFrame(raf);
  }, []);
  function theme() {
    document.documentElement.classList.toggle("dark", !dark);
    localStorage.setItem("theme", dark ? "light" : "dark");
    setDark(!dark);
  }
  async function logout() {
    try {
      await api("auth/logout", "POST");
      qc.clear();
      qc.setQueryData(["viewer"], null);
      router.replace("/");
      setOpen(false);
    } catch {
      (await import("sonner")).toast.error("Đăng xuất chưa thành công");
    }
  }
  const nav = [
    ["/search", "Tìm phòng"],
    ["/map", "Bản đồ"],
    ["/universities", "Trường học"],
    ["/assistant", "TroAI"],
  ];
  const tabs = [
    { href: "/", text: "Trang chủ", Icon: House },
    { href: "/search", text: "Tìm phòng", Icon: Search },
    { href: "/assistant", text: "TroAI", Icon: Sparkles },
    { href: "/me/favorites", text: "Đã lưu", Icon: Heart },
    { href: "/me", text: "Cá nhân", Icon: UserRound },
  ];
  const navTo = (href: string) =>
    path === href || (href !== "/" && path.startsWith(href + "/"));
  return (
    <>
      <a href="#content" className="skip">
        Đến nội dung
      </a>
      <header className="siteHead">
        <div className="wrap headInner">
          <Logo />
          <nav className="links" aria-label="Chính">
            <Link href="/" className={path === "/" ? "current" : ""}>
              Trang chủ
            </Link>
            {nav.map(([href, t]) => (
              <Link
                key={href}
                href={href}
                className={
                  (navTo(href) ? "current " : "") +
                  (t === "TroAI" ? "assistantLink" : "")
                }
              >
                {t === "TroAI" && <Sparkles size={17} fill="currentColor" />}
                {t}
              </Link>
            ))}
          </nav>
          <div className="row accountBtns">
            {user ? (
              <>
                <Link
                  className="icon"
                  aria-label="Thông báo"
                  href="/me/notifications"
                >
                  <Bell />
                  {unread && <i className="indicator" />}
                </Link>
                <button className="row personal" onClick={() => setOpen(true)}>
                  <span className="avatar">{user.name[0]}</span>
                  <span>{user.name.split(" ").at(-1)}</span>
                  <ChevronDown size={15} />
                </button>
              </>
            ) : (
              <Link href="/login" className="loginBtn">
                Đăng nhập
              </Link>
            )}
            <Link href={ownerHref(user)} className="btn primary publish">
              <Plus /> Đăng tin
            </Link>
            <button
              className="icon mobileMenu"
              aria-label="Mở trình đơn"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
            {!user && (
              <button
                aria-label="Giao diện sáng hoặc tối"
                className="icon desktopTheme"
                onClick={theme}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
            )}
          </div>
        </div>
      </header>
      <main id="content" className={hideBottom ? "" : "hasBottom"}>
        {children}
      </main>
      {!auth &&
        !path.startsWith("/admin") &&
        !path.startsWith("/landlord") &&
        !path.startsWith("/me") &&
        !["/assistant", "/map", "/search"].includes(path) && (
          <footer>
            <div className="wrap between row wrapLine">
              <Logo />
              <div className="row wrapLine">
                {[
                  ["/about", "Về Trọ Ơi"],
                  ["/help", "Trợ giúp"],
                  ["/contact", "Liên hệ"],
                  ["/privacy", "Quyền riêng tư"],
                  ["/terms", "Điều khoản"],
                  ["/register", "Đăng ký"],
                ].map(([h, t]) => (
                  <Link key={h} href={h}>
                    {t}
                  </Link>
                ))}
              </div>
            </div>
          </footer>
        )}
      {!hideBottom && (
        <nav aria-label="Điều hướng di động" className="bottomNav">
          {tabs.map(({ href, text, Icon }) => (
            <Link
              key={href}
              href={href}
              className={
                (navTo(href) &&
                (href !== "/me" || !path.startsWith("/me/favorites"))
                  ? "selected "
                  : "") + (href === "/assistant" ? "aiButton" : "")
              }
            >
              <span>
                <Icon size={21} />
              </span>
              {text}
            </Link>
          ))}
        </nav>
      )}
      {!auth && path !== "/assistant" && (
        <Link className="floatingAI" aria-label="Hỏi TroAI" href="/assistant">
          <Sparkles size={23} />
        </Link>
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={user?.name ?? "Trọ Ơi"}
      >
        <div
          className="menuList"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {!user && (
            <Link href="/register">
              <UserRound /> Tạo tài khoản
            </Link>
          )}
          <Link href="/search">
            <Search /> Tìm phòng
          </Link>
          <Link href="/map">
            <Map /> Bản đồ phòng trọ
          </Link>
          <Link href="/universities">
            <GraduationCap /> Tìm gần trường
          </Link>
          <Link href="/assistant">
            <Sparkles /> TroAI
          </Link>
          <Link href={ownerHref(user)}>
            <Plus /> Đăng tin cho thuê
          </Link>
          {user && (
            <>
              <Link href="/me">
                <UserRound /> Tài khoản
              </Link>
              <Link href="/me/appointments">
                <CalendarDays /> Lịch xem phòng
              </Link>
              <Link href="/me/messages">
                <MessageCircle /> Tin nhắn
              </Link>
              <Link href="/me/preferences">
                <SlidersHorizontal /> Điều chỉnh gợi ý
              </Link>
              {user.roles.includes("LANDLORD") && (
                <Link href="/landlord">
                  <PanelsTopLeft /> Quản lý nhà trọ
                </Link>
              )}
              {user.roles.includes("ADMIN") && (
                <Link href="/admin">
                  <PanelsTopLeft /> Quản trị nền tảng
                </Link>
              )}
            </>
          )}
          <button onClick={theme}>
            {dark ? <Sun /> : <Moon />}Chế độ {dark ? "sáng" : "tối"}
          </button>
          <Link href="/help">
            Trợ giúp <ArrowRight />
          </Link>
          {user && (
            <button onClick={logout}>
              <LogOut /> Đăng xuất
            </button>
          )}
        </div>
      </Sheet>
    </>
  );
}
