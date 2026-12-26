'use client';

import { Gem } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sortTeraTypes } from '@/lib/tera';
import { TypeBadge } from './TypeBadge';

interface TeraCaptainBadgeProps {
  /** Optional number shown after the gem (e.g. a captain price). */
  value?: number;
  className?: string;
  title?: string;
}

/** Small "Tera" marker shown next to a tera captain (or a tera-eligible pokemon). */
export function TeraCaptainBadge({
  value,
  className,
  title = 'Tera Captain',
}: TeraCaptainBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-xs font-semibold text-sky-300',
        className,
      )}
      title={title}
      aria-label={value !== undefined ? `${title}: ${value}` : title}
    >
      <Gem className="size-3 shrink-0" aria-hidden />
      {value !== undefined && <span className="tabular-nums">{value}</span>}
    </span>
  );
}

interface TeraTypeChipsProps {
  types: { id?: number; name: string; color?: string | null }[] | null | undefined;
  size?: 'sm' | 'md';
  className?: string;
}

/** A captain's tera types as TypeBadges, in standard type order with Stellar last. */
export function TeraTypeChips({ types, size = 'sm', className }: TeraTypeChipsProps) {
  if (!types || types.length === 0) return null;
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      {sortTeraTypes(types).map((t) => (
        <TypeBadge key={t.id ?? t.name} type={t} size={size} />
      ))}
    </span>
  );
}
