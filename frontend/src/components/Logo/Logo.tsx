import React from "react";
import Link from "next/link";
import styles from "../../scss/components/Logo.module.scss";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  href?: string;
  showSlogan?: boolean;
}

const LOGO_HEIGHT = {
  sm: 32,
  md: 42,
  lg: 54,
} as const;

export const Logo: React.FC<LogoProps> = ({
  size = "md",
  href = "/",
  showSlogan = false,
}) => {
  const height = LOGO_HEIGHT[size];
  const content = (
    <div className={`${styles.logoContainer} ${styles[size]}`}>
      <div className={styles.textWrapper}>
        <img
          src="/images/logo.png"
          alt="Trọ Ơi"
          height={height}
          width={Math.round((height * 900) / 311)}
          style={{ height, width: "auto", objectFit: "contain", display: "block" }}
        />
        {showSlogan && <span className={styles.slogan}>Chốn về ấm êm</span>}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className={styles.logoLink} aria-label="Về trang chủ Trọ Ơi">
        {content}
      </Link>
    );
  }

  return content;
};
