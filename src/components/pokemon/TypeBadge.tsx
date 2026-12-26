'use client';

import { Badge } from '@/components';
import { cn } from '@/lib/utils';

/** Stellar (tera-only) has no single colour; it renders as a rainbow gradient. */
export const STELLAR_GRADIENT =
  'linear-gradient(90deg, #ee8130, #f7d02c, #7ac74c, #6390f0, #a33ea1)';

interface TypeBadgeProps {
  type: { name: string; color?: string | null };
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * A pokemon type pill. Same look as the inline type badges elsewhere, plus the
 * Stellar gradient. Existing inline usages are intentionally left as they are.
 */
export function TypeBadge({ type, size = 'md', className }: TypeBadgeProps) {
  const isStellar = type.name.toLowerCase() === 'stellar';
  return (
    <Badge
      className={cn('capitalize', size === 'sm' && 'px-1.5 py-0 text-[10px] leading-4', className)}
      style={{
        background: isStellar ? STELLAR_GRADIENT : (type.color ?? undefined),
        color: '#fff',
        border: 'none',
      }}
    >
      {type.name}
    </Badge>
  );
}
