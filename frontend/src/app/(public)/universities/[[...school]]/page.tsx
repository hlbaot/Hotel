import { Universities } from "../../../../features/search";
export const metadata = { title: "Tìm trọ gần trường" };
export default async function Page({
  params,
}: {
  params: Promise<{ school?: string[] }>;
}) {
  return <Universities keyId={(await params).school?.[0]} />;
}
