import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-[#04121f] shadow-[0_0_0_1px_rgba(56,189,248,0.45),0_10px_28px_-12px_rgba(56,189,248,0.8)] hover:bg-[#7dd3fc]',
        secondary: 'border border-line-strong bg-raised text-ink hover:border-accent/60 hover:bg-[#16233c]',
        ghost: 'text-soft hover:bg-raised hover:text-ink',
        danger: 'border border-critical/40 bg-critical/10 text-critical hover:bg-critical/20',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4',
        lg: 'h-11 px-5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
