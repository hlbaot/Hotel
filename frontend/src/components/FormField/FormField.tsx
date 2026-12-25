import React from "react";
import styles from "../../scss/components/FormField.module.scss";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  children,
}) => {
  return (
    <div className={styles.formGroup}>
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
        {required && <span className={styles.requiredMark} aria-hidden="true">*</span>}
      </label>

      <div className={styles.inputWrapper}>{children}</div>

      {hint && !error && <p className={styles.hintText}>{hint}</p>}

      {error && (
        <p
          id={`${htmlFor}-error`}
          className={styles.errorText}
          role="alert"
          aria-live="polite"
        >
          {error}
        </p>
      )}
    </div>
  );
};
