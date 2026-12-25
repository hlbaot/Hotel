import { estimate, defaults } from "@tro/shared";
import { canTransition, calculateBill } from "./billing";
import { weighted, validateFilter } from "./discovery";
import { extract, mergeState } from "./assistant";
import { db } from "./base";

afterAll(() => db.$disconnect());
test("Unknown charges are not free", () => {
  const fees = {
    rent: 2500000,
    deposit: 2500000,
    electricity: 3500,
    water: 15000,
    internet: 0,
    parking: null,
    management: 0,
    other: 0,
  };
  const missing = estimate(fees);
  expect(missing.monthly).toBeNull();
  expect(estimate(fees, { ...defaults, vehicles: 0 })).toMatchObject({
    monthly: 2840000,
    initial: 5340000,
  });
});
test("Normalizes weights and respects hard ranges", () => {
  expect(weighted([0.8, 0.6, 1], [0.17, 0.2, 0.12])).toBeCloseTo(76.73, 2);
  expect(() => validateFilter({ origin: { lat: 91, lon: 120 } })).toThrow();
  expect(() => validateFilter({ radius: 100 })).toThrow();
  expect(() => validateFilter({ min: 10, max: 1 })).toThrow();
  expect(() => validateFilter({ ids: ['";DROP'] })).toThrow();
  expect(() => validateFilter({ prefer: ["bad"] })).toThrow();
});
test("Contract acceptance is tenant-only", () => {
  expect(canTransition("PENDING_ACCEPTANCE", "ACTIVE", false)).toBe(false);
  expect(canTransition("PENDING_ACCEPTANCE", "ACTIVE", true)).toBe(true);
  expect(canTransition("TERMINATED", "ACTIVE", true)).toBe(false);
});
test("Safe invoice total and readings", () => {
  const base = {
    contract_id: crypto.randomUUID(),
    due: new Date(),
    period: new Date(),
    discount: 20000,
    items: [],
    electricity: { previous: 5, current_value: 15, rate: 3000 },
  };
  expect(calculateBill({ rent: 3000000, fees: 50000 }, base).total).toBe(
    3060000n,
  );
  expect(() =>
    calculateBill(
      { rent: 1, fees: 0 },
      { ...base, electricity: { ...base.electricity, current_value: 4 } },
    ),
  ).toThrow();
});
test("Conversational constraints preserve requirements across turns", () => {
  const question =
    "Mình học HUTECH, cần máy lạnh, WC riêng, không chung chủ, ngân sách 3 triệu";
  const first = mergeState({ filter: {} }, extract(question), question);
  expect(first.budget).toBe(3000000);
  expect(first.filter.must).toContain("AC");
  const next = mergeState(first, extract("chỉ tiền thuê"), "chỉ tiền thuê");
  expect(next.filter.max).toBe(3000000);
  expect(next.filter.must).toEqual(first.filter.must);
});
