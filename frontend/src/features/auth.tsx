"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@tro/shared";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { api } from "../shared/api";
import { Button, Spinner } from "../shared/ui";
export const authTitles = {
  login: "Đăng nhập",
  register: "Tạo tài khoản",
  "forgot-password": "Quên mật khẩu",
  "reset-password": "Đặt lại mật khẩu",
  "verify-email": "Xác nhận email",
};
type Mode = keyof typeof authTitles;
const dataSchema = z.object({
  email: z.email("Địa chỉ email chưa đúng").optional(),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").optional(),
  confirm: z.string().optional(),
  phone: z
    .string()
    .regex(/^(0\d{9}|\+84\d{9})$/, "Số điện thoại chưa đúng")
    .optional(),
  name: z.string().trim().min(2, "Nhập họ tên của bạn").max(160).optional(),
  terms: z.boolean().optional(),
  remember: z.boolean().optional(),
});
type Fields = z.infer<typeof dataSchema>;
export function AuthPage({ mode }: { mode: Mode }) {
  const login = mode === "login",
    reg = mode === "register",
    forgot = mode === "forgot-password",
    reset = mode === "reset-password",
    verify = mode === "verify-email";
  const [show, setShow] = useState(false),
    [done, setDone] = useState(""),
    [error, setError] = useState("");
  const qc = useQueryClient(),
    router = useRouter();
  const schema = dataSchema.superRefine((v, ctx) => {
    if (reg && !v.terms)
      ctx.addIssue({
        code: "custom",
        path: ["terms"],
        message: "Bạn cần đọc và đồng ý với điều khoản",
      });
    if (reg || reset) {
      if (
        !v.password ||
        v.password.length < 10 ||
        new TextEncoder().encode(v.password).length > 72
      )
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "Từ 10 ký tự, tối đa 72 byte",
        });
      if (v.password !== v.confirm)
        ctx.addIssue({
          code: "custom",
          path: ["confirm"],
          message: "Mật khẩu nhập lại chưa khớp",
        });
    }
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({ resolver: zodResolver(schema) });
  async function submit(v: Fields) {
    setError("");
    try {
      const { email, password, phone, name, remember, terms } = v;
      const next =
        new URLSearchParams(location.search).get("next") ?? "/discover";
      const target =
        next.startsWith("/") &&
        !next.startsWith("//") &&
        !next.includes("\\") &&
        new URL(next, location.origin).origin === location.origin
          ? next
          : "/discover";
      if (login) {
        const user = await api<User>("auth/login", "POST", {
          email,
          password,
          remember,
        });
        qc.clear();
        qc.setQueryData(["viewer"], user);
        router.replace(
          !user.onboarded
            ? "/onboarding?next=" + encodeURIComponent(target)
            : target,
        );
        return;
      }
      if (reg) {
        const r = await api<{ verificationSent: boolean }>(
          "auth/register",
          "POST",
          { email, password, name, phone, terms },
        );
        setDone(
          "Tài khoản đã được tạo. " +
            (r.verificationSent
              ? "Mở liên kết trong email để xác nhận."
              : "Máy chủ email hiện chưa được kết nối."),
        );
      } else if (forgot) {
        await api("auth/forgot-password", "POST", { email });
        setDone(
          "Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.",
        );
      } else {
        const token = location.hash.slice(1);
        if (!token)
          throw Error("Mở liên kết đầy đủ được gửi đến email của bạn.");
        await api("auth/" + mode, "POST", {
          token,
          ...(reset ? { password } : {}),
        });
        history.replaceState(null, "", location.pathname);
        setDone(
          reset ? "Mật khẩu mới đã được lưu." : "Email đã được xác nhận.",
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Thử lại sau");
    }
  }
  const field = (
    key: keyof Fields,
    title: string,
    type = "text",
    placeholder = "",
    auto = "",
  ) => (
    <label>
      {title}
      <div className="passwordField">
        <input
          type={type === "password" && show ? "text" : type}
          aria-label={title}
          {...register(key)}
          placeholder={placeholder}
          autoComplete={auto}
          required
          aria-invalid={!!errors[key]}
          aria-describedby={key + "-hint"}
        />
        {key === "password" && (
          <button
            type="button"
            className="icon"
            aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {errors[key] && (
        <span className="errorText" id={key + "-hint"}>
          {errors[key]?.message}
        </span>
      )}
    </label>
  );
  return (
    <div className="authGrid">
      <div className={"authCover " + (reg ? "registerCover" : "")}>
        <h2>Trọ Ơi</h2>
      </div>
      <div className="authBody">
        <div className="stack">
          <h1>{done ? "Hoàn tất" : authTitles[mode]}</h1>
          {done ? (
            <>
              <p role="status">{done}</p>
              <Link href="/login" className="btn primary">
                Đăng nhập <ArrowRight />
              </Link>
            </>
          ) : (
            <>
              <p>
                {login
                  ? "Chào bạn trở lại! Tiếp tục tìm căn phòng phù hợp nhé."
                  : reg
                    ? "Lưu phòng yêu thích, hẹn xem và trò chuyện với chủ trọ."
                    : forgot
                      ? "Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
                      : verify
                        ? "Xác nhận địa chỉ email của bạn để hoàn tất hồ sơ."
                        : "Chọn mật khẩu mới cho tài khoản của bạn."}
              </p>
              <form
                onSubmit={handleSubmit(submit)}
                noValidate
                className="stack"
              >
                {reg &&
                  field("name", "Họ và tên", "text", "Nhập họ tên", "name")}
                {(login || reg || forgot) &&
                  field("email", "Email", "email", "ban@example.com", "email")}
                {reg &&
                  field(
                    "phone",
                    "Số điện thoại",
                    "tel",
                    "Nhập số điện thoại",
                    "tel",
                  )}
                {(login || reg || reset) &&
                  field(
                    "password",
                    login ? "Mật khẩu" : "Mật khẩu mới",
                    "password",
                    login ? "Nhập mật khẩu" : "Tối thiểu 10 ký tự",
                    login ? "current-password" : "new-password",
                  )}
                {(reg || reset) &&
                  field(
                    "confirm",
                    "Nhập lại mật khẩu",
                    "password",
                    "Xác nhận mật khẩu",
                    "new-password",
                  )}
                {reg && (
                  <>
                    <label className="row">
                      <input type="checkbox" {...register("terms")} />
                      <span>
                        Tôi đồng ý với{" "}
                        <Link className="textLink" href="/terms">
                          điều khoản
                        </Link>{" "}
                        và{" "}
                        <Link className="textLink" href="/privacy">
                          chính sách riêng tư
                        </Link>
                      </span>
                    </label>
                    {errors.terms && (
                      <small role="alert" className="errorText">
                        {errors.terms.message}
                      </small>
                    )}
                  </>
                )}
                {login && (
                  <div className="row between wrapLine">
                    <label className="row">
                      <input type="checkbox" {...register("remember")} /> Ghi
                      nhớ tôi
                    </label>
                    <Link className="textLink" href="/forgot-password">
                      Quên mật khẩu?
                    </Link>
                  </div>
                )}
                {error && (
                  <p className="errorText" role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? <Spinner /> : <LockKeyhole />}
                  {forgot ? "Gửi liên kết" : authTitles[mode]}
                </Button>
              </form>
              <p className="center">
                {login ? "Chưa có tài khoản?" : "Đã có tài khoản?"}{" "}
                <Link
                  className="textLink"
                  href={login ? "/register" : "/login"}
                >
                  {login ? "Đăng ký" : "Đăng nhập"}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
