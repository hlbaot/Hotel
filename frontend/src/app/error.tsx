"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="wrap section">
      <h1>Trang này chưa tải được</h1>
      <button className="btn" onClick={reset}>
        Thử lại
      </button>
    </div>
  );
}
