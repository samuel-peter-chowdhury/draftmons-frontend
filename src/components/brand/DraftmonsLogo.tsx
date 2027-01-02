// Same path data as public/brand/draftmons-logo.svg (the canonical source); keep them in sync.
const HALF_PATH =
  'M150.669441634289 93.5 H398.628874721127 A226.5 226.5 0 0 1 624.330558365711 301 L495.27901698693 301 A98.5 98.5 0 0 0 324.153069809252 255.53602182049 A10 10 0 0 1 317.349888969411 258.96270001685 L188.669441634289 268.742414014319 V173.5 C188.669441634289 139.5 174.669441634289 119.5 150.669441634289 93.5 Z';
const SPIKE_PATH =
  'M15.669441634289 320 L320.22958438361 296.853429151052 A48 48 0 0 0 352.884852414848 280.405373808524 A60.5 60.5 0 1 1 352.884852414848 359.594626191476 A48 48 0 0 0 320.22958438361 343.146570848948 Z';

export interface DraftmonsLogoProps {
  className?: string;
  /** Accessible name. Without one the logo is decorative (`aria-hidden`). */
  title?: string;
}

/**
 * The Draftmons emblem as inline SVG, so it paints with no extra request. The half-path is
 * inlined twice rather than shared through `<defs>`/`<use>`, so several instances on one page
 * never produce duplicate ids.
 */
export function DraftmonsLogo({ className, title }: DraftmonsLogoProps) {
  const a11y = title ? { role: 'img' } : { 'aria-hidden': true as const };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 640"
      className={className}
      focusable="false"
      {...a11y}
    >
      {title && <title>{title}</title>}
      <path d={HALF_PATH} fill="#F59E0B" />
      <path d={HALF_PATH} fill="#FAFAFA" transform="translate(0 640) scale(1 -1)" />
      <path d={SPIKE_PATH} fill="#FAFAFA" />
    </svg>
  );
}
