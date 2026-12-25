import React from "react";
import { RoleGuard } from "../../components/RouteGuard/RoleGuard";

export default function CustomerRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RoleGuard allowedRoles={["CUSTOMER", "ADMIN"]}>{children}</RoleGuard>;
}
