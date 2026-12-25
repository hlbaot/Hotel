export const amenities = {
  AC: "Máy lạnh",
  WC: "WC riêng",
  WIFI: "Wi-Fi",
  PARKING: "Chỗ để xe",
  KITCHEN: "Bếp",
  BALCONY: "Ban công",
  WINDOW: "Cửa sổ",
  WASHER: "Máy giặt",
  LIFT: "Thang máy",
  CAMERA: "Camera",
  FLEX: "Tự do giờ giấc",
  PET: "Cho nuôi thú cưng",
  PRIVATE: "Không chung chủ",
  FURNISHED: "Có nội thất",
  EMPTY: "Không nội thất",
};
export type Point = { lon: number; lat: number };
export type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  roles: string[];
  onboarded: boolean;
  verified: boolean;
  landlord: string | null;
};
export type Usage = {
  kwh?: number;
  waterM3?: number;
  vehicles?: number;
  travel?: number;
};
export type Fees = {
  rent: number;
  deposit: number | null;
  electricity: number | null;
  water: number | null;
  internet: number | null;
  parking: number | null;
  management: number | null;
  other: number | null;
};
export type Listing = Fees &
  Point & {
    id: string;
    room_id: string;
    slug: string;
    title: string;
    description: string;
    photos: string[];
    city: string;
    district: string;
    property: string;
    rules: string;
    display: string;
    area: number;
    kind: string;
    amenities: string[];
    demo: boolean;
    verified_at: string | null;
    updated: string;
    distance: number | null;
    distances: number[];
    available: string;
    score: number;
    monthly: number | null;
    reasons: string[];
    rating: number | null;
    travelMinutes?: number;
  };
export type Campus = Point & {
  id: string;
  name: string;
  university: string;
  university_id: string;
  address: string;
  demo: boolean;
  verified: boolean;
  source: string;
};
export const money = (v: number | null | undefined) =>
  v == null ? "Chưa rõ" : new Intl.NumberFormat("vi-VN").format(v) + " đ";
export const defaults = { kwh: 80, waterM3: 4, vehicles: 1, travel: 0 };
export function estimate(f: Fees, u: Usage = {}) {
  const { kwh, waterM3, vehicles, travel } = { ...defaults, ...u };
  const variable = (amount: number | null, n: number) =>
    n === 0 ? 0 : amount == null ? null : amount * n;
  const lines: Record<string, number | null> = {
    "Tiền thuê": f.rent,
    Điện: variable(f.electricity, kwh),
    Nước: variable(f.water, waterM3),
    Internet: f.internet,
    "Gửi xe": variable(f.parking, vehicles),
    "Quản lý": f.management,
    "Chi phí khác": f.other,
    "Di chuyển": travel,
  };
  const missing = Object.keys(lines).filter((k) => lines[k] == null);
  const known = Object.values(lines).reduce<number>((a, b) => a + (b ?? 0), 0);
  if (!Number.isSafeInteger(known)) throw Error("Chi phí vượt giới hạn");
  return {
    lines,
    known,
    missing,
    monthly: missing.length ? null : known,
    initial: missing.length || f.deposit == null ? null : known + f.deposit,
  };
}
