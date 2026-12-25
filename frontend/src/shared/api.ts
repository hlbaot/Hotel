"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Campus, Listing, Point, Usage, User } from "@tro/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
export type Filter = {
  q?: string;
  city?: string;
  district?: string;
  min?: number;
  max?: number;
  total?: number;
  deposit?: number;
  area?: number;
  areaMax?: number;
  date?: string;
  kind?: string;
  campus?: string;
  origin?: Point;
  destinations?: (Point & {
    weight: number;
    radius?: number;
    maxMinutes?: number;
  })[];
  radius?: number;
  must?: string[];
  prefer?: string[];
  verified?: boolean;
  days?: number;
  sort?: string;
  page?: number;
  limit?: number;
  ids?: string[];
  bbox?: number[];
  usage?: Usage;
  mode?: string;
  routing?: boolean;
  semantic?: boolean;
  weights?: number[];
};
export type Result = {
  items: Listing[];
  count: number;
  limit: number;
  page: number;
  warning?: string;
};
export type School = {
  id: string;
  name: string;
  aliases: string[];
  demo: boolean;
  campuses: Campus[];
};
export type Verb = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
let refreshing: Promise<boolean> | undefined;
async function renew() {
  refreshing ??= fetch("/api/v1/auth/refresh", {
    method: "POST",
    headers: { "X-Trooi": "1" },
  })
    .then((r) => r.ok)
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}
export async function api<T = unknown>(
  path: string,
  method: Verb = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const multipart = data instanceof FormData;
  const run = () =>
    fetch("/api/v1/" + path, {
      headers: {
        "X-Trooi": "1",
        ...(data !== undefined && !multipart
          ? { "Content-Type": "application/json" }
          : {}),
      },
      method,
      body:
        data === undefined
          ? undefined
          : multipart
            ? data
            : JSON.stringify(data),
      signal,
      cache: "no-store",
    });
  let r = await run();
  if (
    r.status === 401 &&
    !["auth/login", "auth/register", "auth/refresh", "auth/logout"].includes(
      path,
    ) &&
    (await renew())
  )
    r = await run();
  const value = await r.json().catch(() => null);
  if (!r.ok)
    throw new ApiError(value?.message ?? "Chưa kết nối được máy chủ", r.status);
  return value;
}
export function useData<T>(
  path: string,
  body?: unknown,
  enabled = true,
  poll?: number,
  initial?: T,
) {
  return useQuery<T, Error>({
    queryKey: [path, body],
    enabled: enabled && !!path,
    queryFn: ({ signal }) =>
      api<T>(path, body === undefined ? "GET" : "POST", body, signal),
    refetchInterval: poll ?? false,
    initialData: initial,
  });
}
export function useViewer() {
  return useQuery({
    queryKey: ["viewer"],
    queryFn: async () => {
      try {
        return await api<User>("auth/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60000,
    retry: false,
  });
}
export function useAction() {
  const qc = useQueryClient(),
    router = useRouter(),
    [busy, setBusy] = useState(false);
  async function act<T = unknown>(
    path: string,
    method: Verb = "POST",
    data?: unknown,
    success?: string,
    after?: (v: T) => void,
  ) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api<T>(path, method, data);
      if (success) toast.success(success);
      after?.(result);
      await qc.invalidateQueries({
        predicate: (q) =>
          !["search/advanced", "universities"].includes(
            String(q.queryKey[0]),
          ) ||
          path.startsWith("admin/") ||
          path.startsWith("landlord/"),
      });
      return result;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401)
        router.push(
          "/login?next=" +
            encodeURIComponent(location.pathname + location.search),
        );
      else
        toast.error(
          e instanceof Error ? e.message : "Chưa thực hiện được, thử lại sau.",
        );
    } finally {
      setBusy(false);
    }
  }
  return { act, busy };
}
export function url(f: Filter, path = "/search") {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(f))
    if (
      v !== undefined &&
      v !== "" &&
      k !== "origin" &&
      k !== "destinations" &&
      k !== "bbox" &&
      k !== "routing"
    )
      params.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  return path + (params.size ? "?" + params : "");
}
export function parseUrl(s: string): Filter {
  const out: Record<string, unknown> = {};
  for (const [k, v] of new URLSearchParams(s)) {
    if (!v) continue;
    if (
      [
        "q",
        "sort",
        "district",
        "city",
        "kind",
        "campus",
        "date",
        "mode",
      ].includes(k)
    )
      out[k] = v;
    if (
      [
        "min",
        "max",
        "area",
        "areaMax",
        "total",
        "deposit",
        "radius",
        "page",
        "days",
        "limit",
      ].includes(k) &&
      Number.isFinite(+v)
    )
      out[k] = Number(v);
    if (["must", "prefer", "weights", "usage", "ids"].includes(k)) {
      try {
        const x: unknown = JSON.parse(v);
        if (
          (Array.isArray(x) &&
            x.every((a) => typeof a === "string" || typeof a === "number")) ||
          (k === "usage" && x && typeof x === "object")
        )
          out[k] = x;
      } catch {
        continue;
      }
    }
    if (["verified", "semantic"].includes(k)) out[k] = v === "true";
  }
  return out;
}
export const unaccent = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .toLowerCase()
    .trim();
export const localTime = (d: string | Date) =>
  new Date(d).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
export const localDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
export function logSearch(filter: Filter, saved = false) {
  const clean = { ...filter };
  if (clean.origin || clean.destinations || clean.bbox)
    return Promise.resolve();
  return api("me/searches", "POST", { criteria: clean, saved });
}

export function useClock() {
  const [now, set] = useState(0);
  useEffect(() => {
    const tick = () => set(Date.now());
    const raf = requestAnimationFrame(tick);
    const timer = setInterval(tick, 30000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);
  return now;
}
