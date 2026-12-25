"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../hooks/useAuth";
import { mockLogin } from "../../data/mockData";
import { FormField } from "../../components/FormField/FormField";
import { Input } from "../../components/Input/Input";
import { PasswordInput } from "../../components/PasswordInput/PasswordInput";
import { Button } from "../../components/Button/Button";
import { Alert } from "../../components/Alert/Alert";
import { Logo } from "../../components/Logo/Logo";
import { ApiError } from "../../types";
import styles from "../../scss/views/LoginForm.module.scss";

interface LoginFormProps {
  onBack?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onBack }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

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

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [dismissedSuccess, setDismissedSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isRegistered = searchParams.get("registered") === "true";
  const showSuccess = isRegistered && !dismissedSuccess;

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!username.trim()) errors.username = "Vui lòng nhập tên đăng nhập nhé";
    if (!password) errors.password = "Vui lòng nhập mật khẩu nhé";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!validate()) return;

    setIsLoading(true);
    try {
      const user = await mockLogin({ username: username.trim(), password });
      login(user);
      const redirectUrl = searchParams.get("redirect");
      if (redirectUrl && (user.role === "ADMIN" || !redirectUrl.startsWith("/admin"))) {
        router.push(redirectUrl);
      } else {
        router.push(user.role === "ADMIN" ? "/admin" : "/me");
      }
    } catch (err: unknown) {
      const error = err as ApiError;
      setServerError(error.message || "Đã xảy ra lỗi đăng nhập, vui lòng thử lại!");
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
        <h1 className={styles.formTitle}>Chào bạn quay lại!</h1>
        <p className={styles.formSubtitle}>Đăng nhập để vào không gian phòng trọ của bạn</p>
      </div>

      {showSuccess && (
        <Alert
          type="success"
          message="Đăng ký thành công! Bạn hãy đăng nhập vào tài khoản nhé."
          onClose={() => setDismissedSuccess(true)}
        />
      )}

      {serverError && <Alert type="error" message={serverError} onClose={() => setServerError(null)} />}

      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Tên đăng nhập" htmlFor="username" error={fieldErrors.username} required>
          <Input
            id="username"
            type="text"
            autoComplete="username"
            placeholder="Ví dụ: nguyenvana"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: "" }));
            }}
            hasError={!!fieldErrors.username}
            disabled={isLoading}
          />
        </FormField>

        <FormField label="Mật khẩu" htmlFor="password" error={fieldErrors.password} required>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu của bạn"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
            }}
            hasError={!!fieldErrors.password}
            disabled={isLoading}
          />
        </FormField>

        <Button type="submit" variant="primary" fullWidth size="md" isLoading={isLoading}>
          Đăng nhập
        </Button>
      </form>

      <div className={styles.formFooter}>
        Chưa có tài khoản?{" "}
        <Link href="/register" className={styles.linkRegister}>
          Đăng ký ngay nè &rarr;
        </Link>
      </div>
    </div>
  );
};
