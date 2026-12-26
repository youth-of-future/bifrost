import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Optional leading icon (decorative; the visible text is the accessible name). */
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, className = "", type = "button", children, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={`ap-btn ap-btn--${variant} ap-btn--${size} ${className}`.trim()} {...rest}>
      {icon && (
        <span className="ap-btn__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
});

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Required accessible name - icon-only controls must always be labelled. */
  label: string;
  icon: ReactNode;
  size?: Size;
  variant?: "ghost" | "secondary";
}

/** Icon-only button. The label is the accessible name and is also shown as a native tooltip-free hint via
 * the shared Tooltip component where the caller needs one. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, size = "md", variant = "ghost", className = "", type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={`ap-iconbtn ap-iconbtn--${variant} ap-iconbtn--${size} ${className}`.trim()}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  );
});
