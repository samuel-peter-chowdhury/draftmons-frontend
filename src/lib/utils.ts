import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { SeasonStatus } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SEASON_STATUS_LABELS: Record<SeasonStatus, string> = {
  [SeasonStatus.PRE_DRAFT]: 'Pre-Draft',
  [SeasonStatus.DRAFT]: 'Draft',
  [SeasonStatus.PRE_SEASON]: 'Pre-Season',
  [SeasonStatus.REGULAR_SEASON]: 'Regular Season',
  [SeasonStatus.POST_SEASON]: 'Post-Season',
  [SeasonStatus.PLAYOFFS]: 'Playoffs',
};

export function formatSeasonStatus(status: SeasonStatus): string {
  return SEASON_STATUS_LABELS[status] ?? status;
}

/**
 * Formats a generation name for display in the UI.
 * - Names with 2 characters or less are converted to uppercase (e.g., "sv" → "SV")
 * - Longer names have underscores replaced with spaces and each word capitalized (e.g., "scarlet_violet" → "Scarlet Violet")
 *
 * @param name - The raw generation name to format
 * @returns The formatted generation name
 *
 * @example
 * formatGenerationName("sv") // Returns "SV"
 * formatGenerationName("scarlet_violet") // Returns "Scarlet Violet"
 * formatGenerationName("gen_9") // Returns "Gen 9"
 */
export function formatUserDisplayName(
  user:
    | { firstName?: string | null; lastName?: string | null; email?: string | null }
    | null
    | undefined,
  fallback = 'Unknown User',
): string {
  if (!user) return fallback;
  if (user.firstName && user.lastName) return `${user.firstName} ${user.lastName}`.trim();
  return user.firstName || user.lastName || user.email || fallback;
}

export function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function formatGenerationName(name: string): string {
  if (name.length <= 2) {
    return name.toUpperCase();
  }
  return name
    .replace(/_/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Converts a string into a URL/filename-safe slug: lowercases, trims,
 * replaces runs of non-alphanumeric characters with a single hyphen, and
 * strips leading/trailing hyphens.
 *
 * @param input - The raw string to slugify
 * @returns The slugified string, or '' for empty/whitespace input
 *
 * @example
 * slugify("Summer 2026") // Returns "summer-2026"
 * slugify("  ") // Returns ""
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
