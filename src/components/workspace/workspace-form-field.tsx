import { ChevronDownIcon } from "lucide-react";
import type {
  ChangeEventHandler,
  InputHTMLAttributes,
  SelectHTMLAttributes,
} from "react";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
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
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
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

export function NexusWorkspaceFormField({
  autoComplete,
  disabled = false,
  error,
  hint,
  id,
  inputMode,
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
    <Field data-wide={wide || undefined} invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>
        {label}
        {required ? (
          <i
            aria-hidden="true"
            className="ml-[0.18rem] text-[#cf3349] not-italic"
          >
            *
          </i>
        ) : null}
      </FieldLabel>

      {type === "select" ? (
        <span className="relative block min-w-0">
          <FieldControl
            className="cursor-pointer appearance-none pr-[2.65rem]"
            render={
              <select
                {...(controlProps as SelectHTMLAttributes<HTMLSelectElement>)}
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
            }
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-[0.82rem] grid size-4 -translate-y-1/2 place-items-center text-slate-500"
          >
            <ChevronDownIcon className="size-4 stroke-[1.7]" />
          </span>
        </span>
      ) : type === "textarea" ? (
        <FieldControl
          className="min-h-[2.55rem] resize-y"
          render={
            <textarea {...controlProps} placeholder={placeholder} rows={2} />
          }
        />
      ) : (
        <FieldControl
          {...controlProps}
          autoComplete={autoComplete}
          inputMode={inputMode}
          min={min}
          placeholder={placeholder}
          type={type}
        />
      )}

      {hint ? <FieldDescription id={hintId}>{hint}</FieldDescription> : null}
      {error ? (
        <FieldError id={errorId} match>
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}
