import { POKEMON_TYPE_ORDER } from '@/lib/pokemon';

/**
 * Pure Terastallization (Tera Captain) rules for display and pricing. The
 * backend mirrors eligibility, forced types and assignment validation in
 * `draftmons-backend/src/utils/tera.utils.ts`.
 *
 * Every function takes minimal structural inputs (only the fields it reads),
 * so it works with each roster fetch shape (season-pokemon search, team full,
 * season-pokemon-team list).
 */

export const TERA_GENERATION_NAMES = ['SV', 'Nat Dex'];

export const isTeraGeneration = (name: string | null | undefined): boolean =>
  !!name && TERA_GENERATION_NAMES.includes(name);

/**
 * Pokemon whose tera type is fixed by the game, matched case-insensitively on
 * the exact base name or the base name followed by `-Tera` / `-Terastal` /
 * `-Stellar`. `Ogerpon-Teal` is listed so `Ogerpon-Teal-Tera` maps to Grass.
 */
export const FORCED_TERA_TYPES: { baseNames: string[]; type: string }[] = [
  { baseNames: ['Ogerpon', 'Ogerpon-Teal'], type: 'Grass' },
  { baseNames: ['Ogerpon-Wellspring'], type: 'Water' },
  { baseNames: ['Ogerpon-Hearthflame'], type: 'Fire' },
  { baseNames: ['Ogerpon-Cornerstone'], type: 'Rock' },
  { baseNames: ['Terapagos'], type: 'Stellar' },
];

const FORCED_SUFFIXES = ['', '-tera', '-terastal', '-stellar'];

export function getForcedTeraTypeName(pokemonName: string | null | undefined): string | null {
  if (!pokemonName) return null;
  const name = pokemonName.trim().toLowerCase();
  for (const entry of FORCED_TERA_TYPES) {
    for (const base of entry.baseNames) {
      if (FORCED_SUFFIXES.some((suffix) => name === base.toLowerCase() + suffix)) {
        return entry.type;
      }
    }
  }
  return null;
}

// String literals rather than the enums from '@/types', so this module stays
// importable from plain jest tests with no barrel side effects.
type EligibilityMode = 'OPEN' | 'MAX_POINTS' | 'CUSTOM_LIST';
type CostMode = 'NONE' | 'MULTIPLIER' | 'FLAT_ADD';
type EligibilityOverride = 'DEFAULT' | 'ALLOWED' | 'BANNED';

export interface TeraTypeLike {
  id?: number;
  name: string;
  color?: string;
}

export interface TeraSeasonLike {
  teraEnabled?: boolean;
  teraEligibilityMode?: EligibilityMode | `${EligibilityMode}`;
  teraMaxPointValue?: number | null;
  teraMaxCaptains?: number | null;
  teraMaxTypesPerCaptain?: number | null;
  teraCostMode?: CostMode | `${CostMode}`;
  teraCostValue?: number | null;
  teraExtraTypeCost?: number | null;
  teraBannedTypes?: TeraTypeLike[] | null;
}

export interface TeraSeasonPokemonLike {
  pointValue?: number | null;
  teraEligibility?: EligibilityOverride | `${EligibilityOverride}` | null;
  teraPointValue?: number | null;
  pokemon?: { name: string } | null;
}

export interface TeraRosterRowLike {
  id?: number;
  isActive?: boolean;
  isTeraCaptain?: boolean;
  teraTypes?: TeraTypeLike[] | null;
}

const isBannedTypeName = (season: TeraSeasonLike, typeName: string): boolean =>
  (season.teraBannedTypes ?? []).some((t) => t.name.toLowerCase() === typeName.toLowerCase());

export function resolveTeraEligibility(
  season: TeraSeasonLike,
  seasonPokemon: TeraSeasonPokemonLike,
): boolean {
  if (!season.teraEnabled) return false;

  const forced = getForcedTeraTypeName(seasonPokemon.pokemon?.name);
  if (forced && isBannedTypeName(season, forced)) return false;

  const override = seasonPokemon.teraEligibility ?? 'DEFAULT';
  if (override === 'ALLOWED') return true;
  if (override === 'BANNED') return false;

  switch (season.teraEligibilityMode) {
    case 'MAX_POINTS':
      return (seasonPokemon.pointValue ?? 0) <= (season.teraMaxPointValue ?? 0);
    case 'CUSTOM_LIST':
      return false;
    default:
      return true;
  }
}

/** What the pokemon costs as a captain with exactly one tera type. */
export function getCaptainPrice(
  season: TeraSeasonLike,
  seasonPokemon: TeraSeasonPokemonLike,
): number {
  if (seasonPokemon.teraPointValue != null) return seasonPokemon.teraPointValue;

  const base = seasonPokemon.pointValue ?? 0;
  const value = season.teraCostValue ?? 0;
  switch (season.teraCostMode) {
    case 'MULTIPLIER':
      // toFixed guards float error (10 × 1.1 = 11.000000000000002 → 11, not 12).
      return Math.ceil(Number((base * value).toFixed(6)));
    case 'FLAT_ADD':
      return base + value;
    default:
      return base;
  }
}

/** What one roster row counts toward its team's total. */
export function getEntryPoints(
  season: TeraSeasonLike | null | undefined,
  seasonPokemon: TeraSeasonPokemonLike,
  rosterRow: TeraRosterRowLike | null | undefined,
): number {
  const base = seasonPokemon.pointValue ?? 0;
  if (!season?.teraEnabled || !rosterRow?.isTeraCaptain) return base;
  const extraTypes = Math.max(0, (rosterRow.teraTypes?.length ?? 0) - 1);
  return getCaptainPrice(season, seasonPokemon) + extraTypes * (season.teraExtraTypeCost ?? 0);
}

/** True when the row should render as a captain (tera on and flagged). */
export function isActiveTeraCaptain(
  season: TeraSeasonLike | null | undefined,
  rosterRow: TeraRosterRowLike | null | undefined,
): boolean {
  return !!season?.teraEnabled && !!rosterRow?.isTeraCaptain;
}

/**
 * Rule breaks on an existing captain row after a season/tier-list rule change
 * ("allow, flag"). `teamRows` are the team's roster rows (any subset that
 * includes every active captain); over-cap flags the rows beyond the cap,
 * ordered by id.
 */
export function getCaptainViolations(
  season: TeraSeasonLike,
  seasonPokemon: TeraSeasonPokemonLike,
  rosterRow: TeraRosterRowLike,
  teamRows: TeraRosterRowLike[],
): string[] {
  if (!season.teraEnabled || !rosterRow.isTeraCaptain) return [];

  const violations: string[] = [];
  const types = rosterRow.teraTypes ?? [];

  if (!resolveTeraEligibility(season, seasonPokemon)) {
    violations.push('No longer tera-eligible this season.');
  }

  if (season.teraMaxCaptains != null) {
    const captainIds = teamRows
      .filter((r) => r.isTeraCaptain && r.isActive !== false)
      .map((r) => r.id ?? 0)
      .sort((a, b) => a - b);
    const index = captainIds.indexOf(rosterRow.id ?? 0);
    if (index >= season.teraMaxCaptains) {
      violations.push(`Over the team's captain limit (${season.teraMaxCaptains}).`);
    }
  }

  if (season.teraMaxTypesPerCaptain != null && types.length > season.teraMaxTypesPerCaptain) {
    violations.push(
      `Has ${types.length} tera types; the limit is ${season.teraMaxTypesPerCaptain}.`,
    );
  }

  const banned = types.filter((t) => isBannedTypeName(season, t.name));
  if (banned.length > 0) {
    violations.push(`Uses banned tera type ${banned.map((t) => t.name).join(', ')}.`);
  }

  const forced = getForcedTeraTypeName(seasonPokemon.pokemon?.name);
  if (forced && (types.length !== 1 || types[0].name.toLowerCase() !== forced.toLowerCase())) {
    violations.push(`Must tera into ${forced} only.`);
  }

  return violations;
}

/** Sorts types in the standard type order, with Stellar (tera-only) last. */
export function sortTeraTypes<T extends { name: string }>(types: T[]): T[] {
  const rank = (t: T) => {
    const index = (POKEMON_TYPE_ORDER as readonly string[]).indexOf(t.name.toLowerCase());
    return index === -1 ? POKEMON_TYPE_ORDER.length : index;
  };
  return [...types].sort((a, b) => rank(a) - rank(b));
}
