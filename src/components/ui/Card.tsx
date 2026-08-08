import type { FunctionComponent, ReactNode } from 'react';

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}

export interface CardBodyProps {
  children: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-vault-border px-5 py-4">
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ children, className = '' }: CardBodyProps) {
  return <div className={`px-5 py-4 ${className}`}>{children}</div>;
}

/**
 * Card with attached Header and Body, so pages can write `Card.Header` and
 * `Card.Body` while keeping the named exports available for tree-shaking.
 */
export const Card = (({ children, className = '' }: CardBodyProps) => (
  <div className={`card ${className}`}>{children}</div>
)) as FunctionComponent<CardBodyProps> & {
  Header: typeof CardHeader;
  Body: typeof CardBody;
};

Card.Header = CardHeader;
Card.Body = CardBody;
