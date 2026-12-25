import Link from "next/link";
export default function Missing() {
  return (
    <div className="wrap section">
      <h1>Không tìm thấy trang này</h1>
      <Link className="btn" href="/search">
        Tìm phòng khác
      </Link>
    </div>
  );
}
