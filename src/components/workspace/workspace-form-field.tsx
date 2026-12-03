import type {
  ChangeEventHandler,
  InputHTMLAttributes,
  SelectHTMLAttributes,
} from "react";
import styles from "@/components/workspace/workspace-form-field.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

export type NexusWorkspaceFormOption = {
  label: string;
  value: string;
};

type NexusWorkspaceFormFieldProps = {
  locale: Locale;
  /** Browser autofill hint, e.g. `current-password`. */
  autoComplete?: InputHTMLAttributes<HTMLInputElement>["autoComplete"];
  /** The field is shown as information but cannot be changed. */
  disabled?: boolean;
  error?: string;
  hint?: string;
  id: string;
  label: string;
  min?: InputHTMLAttributes<HTMLInputElement>["min"];
  name: string;
  onChange: ChangeEventHandler<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >;
  options?: readonly NexusWorkspaceFormOption[];
  placeholder?: string;
  required?: boolean;
  type:
    | "date"
    | "email"
    | "number"
    | "password"
    | "select"
    | "text"
    | "textarea"
    | "url";
  value: string;
  wide?: boolean;
};

function ChevronDownIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" />
    </svg>
  );
}

export function NexusWorkspaceFormField({
  autoComplete,
  disabled = false,
  error,
  hint,
  id,
  label,
  locale,
  min,
  name,
  onChange,
  options,
  placeholder,
  required = false,
  type,
  value,
  wide = false,
}: NexusWorkspaceFormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ");
  const controlProps = {
    "aria-describedby": describedBy || undefined,
    "aria-invalid": Boolean(error),
    disabled,
    id,
    name,
    onChange,
    required,
    value,
  };

  return (
    <label className={styles.field} data-wide={wide || undefined} htmlFor={id}>
      <span className={styles.label}>
        {label}
        {required ? <i aria-hidden="true">*</i> : null}
      </span>

      {type === "select" ? (
        <span className={styles.controlWrap}>
          <select
            {...(controlProps as SelectHTMLAttributes<HTMLSelectElement>)}
            className={styles.control}
          >
            {options?.some((option) => option.value === "") ? null : (
              <option disabled value="">
                {placeholder ??
                  fill(workspaceText(locale).selectPlaceholder, {
                    label: label.toLocaleLowerCase(locale),
                  })}
              </option>
            )}
            {options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span aria-hidden="true" className={styles.chevron}>
            <ChevronDownIcon />
          </span>
        </span>
      ) : type === "textarea" ? (
        <textarea
          {...controlProps}
          className={styles.control}
          placeholder={placeholder}
          rows={2}
        />
      ) : (
        <input
          {...controlProps}
          autoComplete={autoComplete}
          className={styles.control}
          min={min}
          placeholder={placeholder}
          type={type}
        />
      )}

      {hint ? <small id={hintId}>{hint}</small> : null}
      {error ? (
        <small className={styles.error} id={errorId}>
          {error}
        </small>
      ) : null}
    </label>
  );
}
