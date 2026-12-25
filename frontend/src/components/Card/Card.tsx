import React from "react";
import styles from "../../scss/components/Card.module.scss";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

export const Card: React.FC<CardProps> = ({
  children,
  className = "",
  hoverable = false,
  padding = "md",
}) => {
  return (
    <div
      className={`${styles.card} ${styles[`padding-${padding}`]} ${
        hoverable ? styles.hoverable : ""
      } ${className}`}
    >
      {children}
    </div>
  );
};
