'use client';

import { Gem } from 'lucide-react';
import { getTeraDisplay, sortTeraTypes } from '@/lib/tera';
import { cn } from '@/lib/utils';
import { TeraTypeIcon } from './TeraTypeIcon';

/** Corner slots in fill order: top-right, bottom-right, top-left, bottom-left. */
const CORNERS = ['right-0 top-0', 'bottom-0 right-0', 'left-0 top-0', 'bottom-0 left-0'];

/** Each corner badge is about a third of the sprite box. */
const BADGE = 'pointer-events-none absolute w-[34%] aspect-square';

interface TeraSpriteOverlayProps {
  /** The captain's tera types; `null` means not a captain (no overlay). */
  teraTypes: { id?: number; name: string; color?: string | null }[] | null | undefined;
  /** Season bans, for the "every allowed type" rule. */
  bannedTypes?: { name: string }[] | null;
  children: React.ReactNode;
  className?: string;
}

/**
 * Wraps a sprite and overlays a tera captain's types in its corners (or the
 * Gem when the captain can tera into anything). Purely decorative: badges
 * ignore pointer events so the sprite's click-to-open-modal still works, and
 * the full list is in the native `title` (and, for screen readers, in a
 * visually hidden label; the corner badges themselves are `aria-hidden`).
 */
export function TeraSpriteOverlay({
  teraTypes,
  bannedTypes,
  children,
  className,
}: TeraSpriteOverlayProps) {
  if (teraTypes == null) return <>{children}</>;

  const display = getTeraDisplay(teraTypes, bannedTypes);
  const title =
    teraTypes.length === 0
      ? 'Tera Captain — no types set'
      : display.kind === 'any'
        ? 'Tera: any type'
        : `Tera: ${sortTeraTypes(teraTypes)
            .map((t) => t.name)
            .join(', ')}`;

  return (
    <span className={cn('relative inline-flex shrink-0', className)} title={title}>
      {children}
      <span className="sr-only">{title}</span>
      {display.kind === 'any' ? (
        <span
          aria-hidden
          className={cn(
            BADGE,
            CORNERS[0],
            'flex items-center justify-center rounded-full bg-slate-900/90 ring-1 ring-sky-300/40',
          )}
        >
          <Gem className="h-[70%] w-[70%] text-sky-300" aria-hidden />
        </span>
      ) : (
        <>
          {display.icons.map((t, i) => (
            <span key={t.id ?? t.name} aria-hidden className={cn(BADGE, CORNERS[i])}>
              <TeraTypeIcon
                type={t}
                className="h-full w-full drop-shadow-[0_0_1px_rgba(0,0,0,0.9)]"
              />
            </span>
          ))}
          {display.overflow > 0 && (
            <svg viewBox="0 0 100 100" className={cn(BADGE, CORNERS[3])} aria-hidden>
              <circle cx="50" cy="50" r="50" fill="rgb(15 23 42 / 0.92)" />
              <text
                x="50"
                y="53"
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="54"
                fontWeight="700"
                fill="#e2e8f0"
              >
                +{display.overflow}
              </text>
            </svg>
          )}
        </>
      )}
    </span>
  );
}
