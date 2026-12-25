"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RotateCw,
  SearchX,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { type ComponentProps, type ReactNode, useRef } from "react";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva("btn", {
  variants: {
    variant: {
      default: "primary",
      outline: "outline-btn",
      ghost: "ghost",
      danger: "danger",
    },
  },
  defaultVariants: { variant: "default" },
});
export function Button({
  className,
  variant,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type="button"
      className={twMerge(clsx(buttonVariants({ variant }), className))}
      {...props}
    />
  );
}
export function Sheet({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className={"sheet " + (wide ? "wide" : "")}
        >
          <div className="row between sheetTop">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Đóng">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Skeleton() {
  return (
    <div className="gridRooms" role="status" aria-label="Đang tải danh sách">
      {[1, 2, 3, 4].map((k) => (
        <div className="skeleton" key={k} />
      ))}
    </div>
  );
}
export function Empty({
  title = "Chưa có dữ liệu",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <SearchX size={32} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Pending({
  loading,
  error,
  retry,
  children,
}: {
  loading?: boolean;
  error?: Error | null;
  retry?: () => unknown;
  children: ReactNode;
}) {
  if (loading) return <Skeleton />;
  if (error)
    return (
      <div role="alert" className="empty">
        <p>{error.message}</p>
        {retry && (
          <Button variant="outline" onClick={() => retry()}>
            <RotateCw /> Thử lại
          </Button>
        )}
      </div>
    );
  return children;
}
export function Rail({
  children,
  title,
  href,
  sub,
}: {
  children: ReactNode;
  title: string;
  href?: string;
  sub?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const slide = (step: number) =>
    ref.current?.scrollBy({
      left: ref.current.clientWidth * 0.75 * step,
      behavior: "smooth",
    });
  return (
    <section className="section">
      <div className="row between sectionHead">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <div className="row">
          {href && (
            <Link className="more" href={href}>
              Xem tất cả <ChevronRight size={17} />
            </Link>
          )}
          <span className="row railBtns">
            <button
              className="icon"
              aria-label={"Trước · " + title}
              onClick={() => slide(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon"
              aria-label={"Sau · " + title}
              onClick={() => slide(1)}
            >
              <ChevronRight />
            </button>
          </span>
        </div>
      </div>
      <div className="rail" ref={ref}>
        {children}
      </div>
    </section>
  );
}
export function Page({
  title,
  sub,
  actions,
  children,
}: {
  title: string;
  sub?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.4, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="wrap page"
    >
      <div className="between row wrapLine pageTitle">
        <div>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions}
      </div>
      {children}
    </motion.div>
  );
}
export function Spinner() {
  return <LoaderCircle className="spin" aria-label="Đang tải" />;
}
