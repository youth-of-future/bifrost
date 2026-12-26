import { useId } from "react";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Choice } from "./choices";

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  children: (ids: { id: string; describedBy: string | undefined }) => ReactNode;
  /** Span both columns of a form grid. */
  wide?: boolean;
}

/** Label + control + optional hint/error, wired with ids so assistive technology reads them together. */
export function Field({ label, hint, error, children, wide }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`ap-field${wide ? " ap-field--wide" : ""}`}>
      <label className="ap-field__label" htmlFor={id}>
        {label}
      </label>
      {children({ id, describedBy })}
      {hint && (
        <span id={hintId} className="ap-field__hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errId} className="ap-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** Empty input <-> null: an empty field is "unknown", never "". */
const toNull = (v: string) => (v.trim() === "" ? null : v);

export function TextField(props: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  hint?: string;
  type?: "text" | "date" | "month" | "url" | "number";
  placeholder?: string;
  wide?: boolean;
  required?: boolean;
  error?: string | null;
  inputMode?: "decimal" | "numeric" | "text";
  autoComplete?: string;
}) {
  return (
    <Field label={props.required ? `${props.label} (required)` : props.label} hint={props.hint} wide={props.wide} error={props.error}>
      {({ id, describedBy }) => (
        <input
          id={id}
          className="ap-input"
          type={props.type ?? "text"}
          value={props.value ?? ""}
          placeholder={props.placeholder}
          aria-describedby={describedBy}
          aria-invalid={props.error ? true : undefined}
          required={props.required}
          inputMode={props.inputMode}
          autoComplete={props.autoComplete ?? "off"}
          onChange={(e) => props.onChange(toNull(e.target.value))}
        />
      )}
    </Field>
  );
}

export function TextArea(props: { label: string; value: string | null; onChange: (v: string | null) => void; hint?: string; rows?: number; wide?: boolean }) {
  return (
    <Field label={props.label} hint={props.hint} wide={props.wide ?? true}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          className="ap-input ap-textarea"
          rows={props.rows ?? 3}
          value={props.value ?? ""}
          aria-describedby={describedBy}
          onChange={(e) => props.onChange(toNull(e.target.value))}
        />
      )}
    </Field>
  );
}


export function SelectField(props: {
  label: string;
  value: string | null;
  options: Choice[];
  onChange: (v: string) => void;
  hint?: string;
  wide?: boolean;
  /** Adds an empty "Not set" option mapped to "". */
  allowEmpty?: string;
}) {
  return (
    <Field label={props.label} hint={props.hint} wide={props.wide}>
      {({ id, describedBy }) => (
        <span className="ap-select-wrap ap-select-wrap--field">
          <select id={id} className="ap-select" value={props.value ?? ""} aria-describedby={describedBy} onChange={(e) => props.onChange(e.target.value)}>
            {props.allowEmpty !== undefined && <option value="">{props.allowEmpty}</option>}
            {props.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown className="ap-select-wrap__chevron" size={16} aria-hidden="true" />
        </span>
      )}
    </Field>
  );
}

export function CheckboxField(props: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="ap-field ap-field--check">
      <label className="ap-checkline" htmlFor={id}>
        <input id={id} type="checkbox" className="ap-checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
        <span>{props.label}</span>
      </label>
      {props.hint && <span className="ap-field__hint">{props.hint}</span>}
    </div>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="ap-formgrid">{children}</div>;
}
