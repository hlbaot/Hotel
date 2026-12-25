"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mockRegister } from "../../data/mockData";
import { FormField } from "../../components/FormField/FormField";
import { Input } from "../../components/Input/Input";
import { PasswordInput } from "../../components/PasswordInput/PasswordInput";
import { Button } from "../../components/Button/Button";
import { Alert } from "../../components/Alert/Alert";
import { Logo } from "../../components/Logo/Logo";
import { ApiError } from "../../types";
import styles from "../../scss/views/RegisterForm.module.scss";

interface RegisterFormProps {
  onBack?: () => void;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({ onBack }) => {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== "undefined" && window.history.state?.idx > 0) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [idCard, setIdCard] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!fullName.trim()) errors.fullName = "Họ và tên không được để trống nhé";
    if (!username.trim()) errors.username = "Tên đăng nhập không được để trống nhé";
    else if (username.length < 3) errors.username = "Tên đăng nhập nên có ít nhất 3 ký tự nhé";
    if (!password) errors.password = "Mật khẩu không được để trống nhé";
    else if (password.length < 6) errors.password = "Mật khẩu cần ít nhất 6 ký tự nhé";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;

    setIsLoading(true);
    try {
      await mockRegister({
        fullName: fullName.trim(),
        username: username.trim(),
        password,
        phone: phone.trim() || undefined,
        idCard: idCard.trim() || undefined,
      });
      router.push("/login?registered=true");
    } catch (err: unknown) {
      const error = err as ApiError;
      setServerError(error.message || "Đăng ký không thành công, vui lòng thử lại!");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.formCol}>
      <div className={styles.formHeader}>
        <div className={styles.headerTop}>
          <button
            type="button"
            onClick={handleBack}
            className={styles.backBtn}
            aria-label="Quay lại"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span>Quay lại</span>
          </button>
          <Logo size="md" href="/" />
        </div>
        <h1 className={styles.formTitle}>Đăng ký tài khoản</h1>
        <p className={styles.formSubtitle}>Điền thông tin để bắt đầu trải nghiệm cùng Trọ Ơi</p>
      </div>

      {serverError && <Alert type="error" message={serverError} onClose={() => setServerError(null)} />}

      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Họ và tên" htmlFor="fullName" error={fieldErrors.fullName} required>
          <Input
            id="fullName"
            type="text"
            placeholder="Ví dụ: Nguyễn Văn An"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            hasError={!!fieldErrors.fullName}
            disabled={isLoading}
          />
        </FormField>

        <FormField label="Tên đăng nhập" htmlFor="username" error={fieldErrors.username} required>
          <Input
            id="username"
            type="text"
            placeholder="Tên tài khoản (viết liền không dấu)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            hasError={!!fieldErrors.username}
            disabled={isLoading}
          />
        </FormField>

        <FormField label="Mật khẩu" htmlFor="password" error={fieldErrors.password} hint="Tối thiểu 6 ký tự" required>
          <PasswordInput
            id="password"
            placeholder="Nhập mật khẩu an toàn"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hasError={!!fieldErrors.password}
            disabled={isLoading}
          />
        </FormField>

        <div className={styles.formRow}>
          <FormField label="Số điện thoại" htmlFor="phone" hint="Tùy chọn">
            <Input id="phone" type="tel" placeholder="09xx xxx xxx" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={isLoading} />
          </FormField>

          <FormField label="Số CCCD / CMND" htmlFor="idCard" hint="Tùy chọn">
            <Input id="idCard" type="text" placeholder="12 số căn cước" value={idCard} onChange={(e) => setIdCard(e.target.value)} disabled={isLoading} />
          </FormField>
        </div>

        <Button type="submit" variant="primary" fullWidth size="md" isLoading={isLoading}>
          Hoàn tất đăng ký
        </Button>
      </form>

      <div className={styles.formFooter}>
        Đã có tài khoản rồi?{" "}
        <Link href="/login" className={styles.linkLogin}>
          Đăng nhập tại đây &rarr;
        </Link>
      </div>
    </div>
  );
};
