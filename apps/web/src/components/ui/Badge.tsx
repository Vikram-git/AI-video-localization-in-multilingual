import { HTMLAttributes, ReactNode } from "react";

type Variant = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

const variantClasses: Record<Variant, string> = {
  neutral:
    "bg-surface-muted text-text-muted border-border",
  brand: "bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/30",
  success:
    "bg-success-50 text-success-700 border-success-500/30 dark:bg-success-500/10 dark:text-success-500 dark:border-success-500/30",
  warning:
    "bg-warning-50 text-warning-600 border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-500 dark:border-warning-500/30",
  danger:
    "bg-danger-50 text-danger-600 border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-500 dark:border-danger-500/30",
  info: "bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/30"
};

interface Props extends HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
  dot?: boolean;
  children: ReactNode;
}

export function Badge({ className = "", variant = "neutral", dot = false, children, ...props }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {dot && (
        <span
          aria-hidden
          className={`h-1.5 w-1.5 rounded-full ${
            variant === "success"
              ? "bg-success-500"
              : variant === "warning"
              ? "bg-warning-500"
              : variant === "danger"
              ? "bg-danger-500"
              : variant === "brand" || variant === "info"
              ? "bg-brand-500"
              : "bg-text-muted"
          }`}
        />
      )}
      {children}
    </span>
  );
}
