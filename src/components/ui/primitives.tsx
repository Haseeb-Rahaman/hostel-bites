'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants = {
      primary:
        'bg-[#F1B84A] text-[#000000] border-[3px] border-[#000000] font-black uppercase tracking-wide shadow-[4px_4px_0px_#000000] hover:bg-[#f5c76b] hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[6px_6px_0px_#000000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
      secondary:
        'bg-[#FDF6EC] text-[#000000] border-[3px] border-[#000000] font-extrabold uppercase tracking-wide shadow-[4px_4px_0px_#000000] hover:bg-[#62CEB9] hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[6px_6px_0px_#000000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
      outline:
        'bg-[#F5DECD] text-[#000000] border-[3px] border-[#000000] font-bold uppercase tracking-wide shadow-[3px_3px_0px_#000000] hover:bg-[#F19A73] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
      danger:
        'bg-[#E6753E] text-[#000000] border-[3px] border-[#000000] font-black uppercase tracking-wide shadow-[4px_4px_0px_#000000] hover:bg-[#ef8552] hover:-translate-x-[2px] hover:-translate-y-[2px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
      ghost:
        'bg-transparent border-2 border-transparent text-[#111111] font-bold uppercase tracking-wide hover:bg-[#F1B84A] hover:border-[#000000]',
    };
    const sizes = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-xs',
      lg: 'px-6 py-3 text-sm',
    };
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-none transition-all duration-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full rounded-none border-[3px] border-[#000000] bg-[#FDF6EC] px-3.5 py-2 text-sm font-semibold text-[#000000] placeholder:text-[#5C5346] focus:bg-[#FFF9EB] focus:shadow-[4px_4px_0px_#000000] focus:outline-none transition-all',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-none border-[3px] border-[#000000] bg-[#FDF6EC] px-3.5 py-2 text-sm font-semibold text-[#000000] placeholder:text-[#5C5346] focus:bg-[#FFF9EB] focus:shadow-[4px_4px_0px_#000000] focus:outline-none transition-all',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'w-full rounded-none border-[3px] border-[#000000] bg-[#FDF6EC] px-3 py-2 text-sm font-bold text-[#000000] focus:bg-[#FFF9EB] focus:shadow-[4px_4px_0px_#000000] focus:outline-none transition-all',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'lime' | 'success' | 'warning' | 'error' | 'muted';
  className?: string;
}) {
  const styles = {
    default: 'bg-[#FDF6EC] text-[#000000] border-[#000000]',
    lime: 'bg-[#F1B84A] text-[#000000] border-[#000000] font-black shadow-[2px_2px_0px_#000000]',
    success: 'bg-[#62CEB9] text-[#000000] border-[#000000] font-black shadow-[2px_2px_0px_#000000]',
    warning: 'bg-[#F19A73] text-[#000000] border-[#000000] font-black shadow-[2px_2px_0px_#000000]',
    error: 'bg-[#E6753E] text-[#000000] border-[#000000] font-black shadow-[2px_2px_0px_#000000]',
    muted: 'bg-[#E8D5C4] text-[#000000] border-[#000000] font-bold',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-none border-2 px-2 py-0.5 text-[11px] uppercase tracking-wider font-extrabold',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
