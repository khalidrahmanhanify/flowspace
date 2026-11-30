import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mt-8 mb-6 flex flex-col gap-4 sm:mt-12 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-4xl leading-tight font-medium tracking-[-0.03em] sm:text-5xl">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-subtle-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
