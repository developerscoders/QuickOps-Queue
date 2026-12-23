import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      tone: {
        neutral: 'border-line bg-raised text-soft',
        accent: 'border-accent/30 bg-accent/10 text-accent',
        positive: 'border-positive/30 bg-positive/10 text-positive',
        warning: 'border-warning/30 bg-warning/10 text-warning',
        critical: 'border-critical/30 bg-critical/10 text-critical',
        muted: 'border-line bg-transparent text-muted',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
