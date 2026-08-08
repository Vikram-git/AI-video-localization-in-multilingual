import { ReactNode } from "react";

interface Props {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  breadcrumb?: ReactNode;
  className?: string;
}

export function PageHeader({ title, description, action, breadcrumb, className = "" }: Props) {
  return (
    <div className={`mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between ${className}`}>
      <div className="min-w-0">
        {breadcrumb && <div className="mb-2 text-xs text-text-muted">{breadcrumb}</div>}
        <h1 className="text-2xl font-semibold tracking-tight text-text md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-text-muted md:text-base">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
