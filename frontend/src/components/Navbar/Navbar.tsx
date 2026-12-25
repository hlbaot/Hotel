"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  label: string;
  href: string;
  icon?: React.ReactNode;
  badge?: string;
}

interface NavbarProps {
  items: NavItem[];
  className?: string;
  onItemClick?: () => void;
  orientation?: "horizontal" | "vertical";
}

export const Navbar: React.FC<NavbarProps> = ({
  items,
  className = "",
  onItemClick,
  orientation = "horizontal",
}) => {
  const pathname = usePathname();

  if (orientation === "vertical") {
    return (
      <nav className={`flex flex-col gap-1 ${className}`} aria-label="Menu điều hướng">
        {items.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={onItemClick}
              className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                isActive
                  ? "bg-[#2F8F83] text-white shadow-xs"
                  : "text-[#3B3632] hover:bg-[#EBF5F3] hover:text-[#2F8F83]"
              }`}
            >
              <div className="flex items-center gap-3">
                {item.icon && <span className="text-base">{item.icon}</span>}
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#E8A06A] text-white">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className={`flex items-center gap-1.5 ${className}`} aria-label="Menu điều hướng">
      {items.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onItemClick}
            className={`relative px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-all duration-150 ${
              isActive
                ? "text-[#2F8F83] bg-[#EBF5F3] font-bold"
                : "text-[#3B3632] hover:text-[#2F8F83] hover:bg-[#F5EFEB]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
};
