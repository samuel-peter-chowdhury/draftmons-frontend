'use client';

import { useId } from 'react';

import { TERA_ICON_PATHS, TERA_ICON_VIEWBOX } from '@/lib/teraIcons';

import { STELLAR_GRADIENT } from './TypeBadge';

/** STELLAR_GRADIENT's colour stops, so the SVG gradient can never drift from the CSS one. */
const STELLAR_STOPS = STELLAR_GRADIENT.match(/#[0-9a-f]{3,8}/gi) ?? [];

interface TeraTypeIconProps {
  type: { name: string; color?: string | null };
  /** Rendered width and height in px. */
  size?: number;
  className?: string;
  title?: string;
}

/**
 * A tera-type medallion: the type's white tera glyph on a circle of the type colour (Stellar uses
 * the rainbow gradient). Stateless and effect-free — safe to render hundreds per page. An unknown
 * type name renders just the coloured circle.
 */
export function TeraTypeIcon({ type, size = 16, className, title }: TeraTypeIconProps) {
  const rawId = useId();
  const key = type.name.toLowerCase();
  const isStellar = key === 'stellar';
  const gradientId = `tera-stellar-${rawId.replace(/:/g, '')}`;
  const glyph = TERA_ICON_PATHS[key];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={TERA_ICON_VIEWBOX}
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={type.name}
    >
      {title ? <title>{title}</title> : null}
      {isStellar ? (
        <defs>
          <linearGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="100"
            y2="0"
          >
            {STELLAR_STOPS.map((color, i) => (
              <stop
                key={`${i}-${color}`}
                offset={i / Math.max(STELLAR_STOPS.length - 1, 1)}
                stopColor={color}
              />
            ))}
          </linearGradient>
        </defs>
      ) : null}
      <circle
        cx="50"
        cy="50"
        r="50"
        fill={isStellar ? `url(#${gradientId})` : (type.color ?? '#888')}
      />
      {glyph ? <path d={glyph} fill="#fff" fillRule="evenodd" /> : null}
    </svg>
  );
}
