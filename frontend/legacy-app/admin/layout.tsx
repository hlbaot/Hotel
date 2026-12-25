import React from "react";
import { RoleGuard } from "../../components/RouteGuard/RoleGuard";

export default function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RoleGuard allowedRoles={["ADMIN"]}>{children}</RoleGuard>;
}
