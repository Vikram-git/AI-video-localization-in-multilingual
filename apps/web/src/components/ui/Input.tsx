import { InputHTMLAttributes, forwardRef } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  error?: boolean;
};

export const Input = forwardRef<HTMLInputElement, Props>(function Input(
  { className = "", error = false, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={`block w-full rounded-xl border bg-surface px-3 py-2.5 text-sm text-text placeholder:text-text-muted focus-ring transition disabled:cursor-not-allowed disabled:opacity-60 ${
        error ? "border-danger-500" : "border-border hover:border-text-muted/40"
      } ${className}`}
      {...props}
    />
  );
});
