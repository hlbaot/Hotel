import React, { forwardRef } from "react";
import styles from "../../scss/components/Input.module.scss";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className = "", ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`${styles.input} ${hasError ? styles.error : ""} ${className}`}
        aria-invalid={hasError ? "true" : undefined}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";
