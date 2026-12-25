"use client";
import { ArrowRight, PanelLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useViewer } from "../shared/api";
import { adminLinks, ownerLinks, tenantLinks } from "../shared/shell";
import { Empty, Pending } from "../shared/ui";
import dynamic from "next/dynamic";
const Assistant = dynamic(() => import("./assistant").then((m) => m.Assistant));
const Ledger = dynamic(() => import("./ledger").then((m) => m.Ledger));
const AdminPanel = dynamic(() =>
  import("./operations").then((m) => m.AdminPanel),
);
const OwnerPanel = dynamic(() =>
  import("./operations").then((m) => m.OwnerPanel),
);
import { Onboarding, TenantHub } from "./tenant";
export function Protected({ parts }: { parts: string[] }) {
  const path = "/" + parts.join("/"),
    router = useRouter(),
    viewer = useViewer();
  useEffect(() => {
    if (viewer.data === null)
      router.replace(
        "/login?next=" +
          encodeURIComponent(location.pathname + location.search),
      );
  }, [viewer.data, router]);
  if (!viewer.data)
    return (
      <div className="wrap page">
        <Pending
          loading={viewer.isPending}
          error={viewer.error}
          retry={viewer.refetch}
        >
          <Empty title="Đăng nhập để tiếp tục">
            <Link
              className="btn primary"
              href={"/login?next=" + encodeURIComponent(path)}
            >
              Đăng nhập
            </Link>
          </Empty>
        </Pending>
      </div>
    );
  const u = viewer.data;
  if (path === "/onboarding")
    return (
      <div className="wrap page">
        <Onboarding />
      </div>
    );
  if (path === "/assistant") return <Assistant />;
  const admin = parts[0] === "admin",
    owner = parts[0] === "landlord" && parts[1] !== "onboarding";
  if (
    (admin && !u.roles.includes("ADMIN")) ||
    (owner && !u.roles.includes("LANDLORD"))
  )
    return (
      <div className="wrap page">
        <Empty title="Tài khoản chưa được cấp quyền">
          <Link
            className="textLink"
            href={owner ? "/landlord/onboarding" : "/me"}
          >
            {owner ? "Xem hồ sơ chủ trọ" : "Quay lại trang cá nhân"}
          </Link>
        </Empty>
      </div>
    );
  const links = admin ? adminLinks : owner ? ownerLinks : tenantLinks;
  const title =
    links.find(([h]) => path === h)?.[1] ??
    (parts[1] === "onboarding"
      ? "Trở thành chủ trọ"
      : parts[2] === "new"
        ? "Tạo mới"
        : parts.length > 2
          ? "Chi tiết"
          : u.name);
  const page = admin ? (
    <AdminPanel path={path} />
  ) : owner ? (
    <OwnerPanel viewer={u} path={path} />
  ) : ["/me/contracts", "/me/invoices"].includes(path) ? (
    <Ledger section={parts[1]} />
  ) : (
    <TenantHub viewer={u} path={path} />
  );
  return (
    <div
      className={
        "wrap workspace " + (path.endsWith("/messages") ? "inboxPage" : "")
      }
    >
      <aside className="workspaceNav">
        <b className="row">
          <PanelLeft size={18} />
          {admin ? "Quản trị" : owner ? "Chủ trọ" : "Cá nhân"}
        </b>
        <nav aria-label="Chức năng">
          {links.map(([h, t]) => (
            <Link
              key={h}
              href={h}
              aria-current={h === path ? "page" : undefined}
            >
              {t}
            </Link>
          ))}
        </nav>
        <div className="smallRoleLinks">
          <Link href="/me">Cá nhân</Link>
          {u.roles.includes("LANDLORD") && (
            <Link href="/landlord">Chủ trọ</Link>
          )}
          {u.roles.includes("ADMIN") && <Link href="/admin">Quản trị</Link>}
        </div>
      </aside>
      <div className="workspaceMain stack">
        <div className="row between wrapLine">
          <h1>{title}</h1>
          {owner && (
            <Link className="btn primary" href="/landlord/listings/new">
              Tạo tin đăng
            </Link>
          )}
          {path === "/me" && (
            <Link className="textLink" href="/discover">
              Gợi ý phòng <ArrowRight className="inline" size={16} />
            </Link>
          )}
        </div>
        {page}
      </div>
    </div>
  );
}
