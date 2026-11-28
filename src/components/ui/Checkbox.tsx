import React, { forwardRef } from 'react';
import { SpringCheck, type SpringCheckProps } from './SpringCheck';

export interface CheckboxProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  fillColor?: string;
  checkColor?: string;
  radius?: number | string;
  strikethrough?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const Checkbox = forwardRef<HTMLDivElement, CheckboxProps>(
  ({ className = '', ...props }, ref) => {
    const springProps: SpringCheckProps = {
      ...props,
      className: `interactive-checkbox-group ${className}`.trim(),
    };
    return <SpringCheck ref={ref} {...springProps} />;
  }
);

Checkbox.displayName = 'Checkbox';
export default Checkbox;
