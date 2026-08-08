import { ButtonHTMLAttributes, ReactNode, forwardRef } from "react";

type Variant = "ghost" | "secondary";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

const variantClasses: Record<Variant, string> = {
  ghost: "bg-transparent text-text hover:bg-surface-muted",
  secondary: "bg-surface border border-border text-text hover:bg-surface-muted"
};

export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { className = "", variant = "ghost", children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});
