import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
  interactive?: boolean;
}

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={[
        'rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border)]',
        elevated ? 'shadow-[var(--shadow-md)]' : 'shadow-[var(--shadow-sm)]',
        interactive
          ? 'transition-all duration-200 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)]'
          : '',
        paddingClasses[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
};
