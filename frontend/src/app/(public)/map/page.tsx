import { Suspense } from "react";
import { SearchPage } from "../../../features/search";
export const metadata = { title: "Bản đồ phòng trọ" };
export default function Page() {
  return (
    <Suspense>
      <SearchPage map />
    </Suspense>
  );
}
