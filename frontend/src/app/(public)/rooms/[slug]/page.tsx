import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { RoomDetail, type Detail } from "../../../../features/detail";
type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => {
  const res = await fetch(
    (process.env.API_INTERNAL ?? "http://127.0.0.1:4100") +
      "/api/v1/listings/" +
      encodeURIComponent(slug),
    { cache: "no-store" },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw Error("Không tải được tin phòng");
  return (await res.json()) as Detail;
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Tin không còn hiển thị", robots: { index: false } };
  return {
    title: r.title,
    description: r.description.slice(0, 158),
    openGraph: {
      title: r.title,
      description: r.description.slice(0, 158),
      images: r.photos
        .slice(0, 1)
        .map(
          (p) =>
            new URL(p, process.env.WEB_URL ?? "http://localhost:3000").href,
        ),
    },
    robots: { index: !r.demo },
  };
}
export default async function Room({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  return <RoomDetail slug={slug} initial={data} />;
}
