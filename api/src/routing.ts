import { z } from "zod";
import { point, missingProvider } from "./base";
export const modes = ["walking", "cycling", "driving"] as const;
export type Mode = (typeof modes)[number];
export type Journey = { meters: number; seconds: number; expires: number };
const cache = new Map<string, Journey>();
export async function route(
  from: z.infer<typeof point>,
  to: z.infer<typeof point>,
  mode: Mode,
) {
  if (!process.env.ROUTING_URL) throw missingProvider();
  const key = [from.lon, from.lat, to.lon, to.lat, mode].join(":");
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached;
  const profile = process.env["ROUTING_PROFILE_" + mode.toUpperCase()];
  if (!profile || !/^\w+$/.test(profile)) throw missingProvider();
  const path = new URL(
    "route/v1/" +
      profile +
      "/" +
      from.lon +
      "," +
      from.lat +
      ";" +
      to.lon +
      "," +
      to.lat,
    process.env.ROUTING_URL,
  );
  path.searchParams.set("overview", "false");
  const result = await fetch(path, { signal: AbortSignal.timeout(2500) });
  if (!result.ok) throw missingProvider();
  const first = z
    .object({
      routes: z
        .array(
          z.object({
            distance: z.number().nonnegative(),
            duration: z.number().nonnegative(),
          }),
        )
        .min(1),
    })
    .parse(await result.json()).routes[0];
  const value = {
    meters: Math.round(first.distance),
    seconds: Math.ceil(first.duration),
    expires: Date.now() + 900000,
  };
  if (cache.size >= 500) cache.delete(cache.keys().next().value ?? "");
  cache.set(key, value);
  return value;
}
