import { getEntryPoints, isActiveTeraCaptain, type TeraSeasonLike } from '@/lib/tera';
import type { PokemonInput, PokemonTypeInput, SeasonPokemonTeamInput } from '@/types';
import type { StatTablePokemon, TypeEffPokemon } from './constants';

/**
 * Normalizes Pokemon into the shape `TypeEffectivenessColumn` consumes: each
 * Pokemon paired with a lowercase-type-name → effectiveness-value lookup.
 * Shared by `useComparisonSide` (persisted team/build sides) and the team-build
 * Draft Prep coverage panel (in-memory roster).
 */
export function toTypeEffPokemon(pokemon: PokemonInput[]): TypeEffPokemon[] {
  return pokemon.map((pkmn) => {
    const effectivenessMap = new Map<string, number>();
    if (pkmn.typeEffectiveness) {
      for (const te of pkmn.typeEffectiveness) {
        if (te.pokemonType?.name) {
          effectivenessMap.set(te.pokemonType.name.toLowerCase(), te.value);
        }
      }
    }
    return { pokemon: pkmn, effectivenessMap };
  });
}

/** A Pokemon league match is played with six, so that's what the totals rows default to. */
export const DEFAULT_TOTALS_SELECTION_SIZE = 6;

/**
 * Picks the default set of Pokemon that count toward a column's totals row:
 * the `size` highest-value Pokemon on the side.
 *
 * Ranking is points descending, with every unpriced Pokemon sorted below every
 * priced one (mirroring how `sortStatTablePokemon` treats a null `pointValue`
 * as a tier beneath all real values). Unpriced Pokemon are ordered among
 * themselves by base stat total, and ties at any level break on BST descending
 * then name ascending so the default is deterministic.
 *
 * A roster of `size` or fewer is fully selected.
 */
export function deriveDefaultTotalsSelection(
  pokemon: PokemonInput[],
  pointByPokemonId: Map<number, number>,
  size: number = DEFAULT_TOTALS_SELECTION_SIZE,
): Set<number> {
  const ranked = [...pokemon].sort((a, b) => {
    const aPoints = pointByPokemonId.get(a.id) ?? null;
    const bPoints = pointByPokemonId.get(b.id) ?? null;
    if (aPoints === null && bPoints !== null) return 1;
    if (aPoints !== null && bPoints === null) return -1;
    if (aPoints !== null && bPoints !== null && aPoints !== bPoints) return bPoints - aPoints;
    const byBst = b.baseStatTotal - a.baseStatTotal;
    if (byBst !== 0) return byBst;
    return a.name.localeCompare(b.name);
  });

  return new Set(ranked.slice(0, size).map((pkmn) => pkmn.id));
}

export type StatSortColumn =
  | 'name'
  | 'hp'
  | 'attack'
  | 'defense'
  | 'specialAttack'
  | 'specialDefense'
  | 'speed'
  | 'baseStatTotal'
  | 'pointValue';

/**
 * Normalizes Pokemon into the shape `StatTableColumn` consumes (each Pokemon
 * paired with its point value, if any) and sorts them by the requested column.
 *
 * `pointValue` is the only nullable column — a missing value is treated as a
 * fallback tier below every real value, so it sorts to the bottom in *both*
 * directions rather than flipping to the top on ASC. Ties always break on name
 * ascending so the order stays stable across every sort column.
 */
export function sortStatTablePokemon(
  pokemon: PokemonInput[],
  pointByPokemonId: Map<number, number>,
  sortBy: StatSortColumn,
  sortOrder: 'ASC' | 'DESC',
): StatTablePokemon[] {
  const rows: StatTablePokemon[] = pokemon.map((pkmn) => ({
    pokemon: pkmn,
    pointValue: pointByPokemonId.get(pkmn.id) ?? null,
  }));

  const direction = sortOrder === 'ASC' ? 1 : -1;

  return rows.sort((a, b) => {
    if (sortBy === 'pointValue') {
      if (a.pointValue === null && b.pointValue !== null) return 1;
      if (a.pointValue !== null && b.pointValue === null) return -1;
      if (a.pointValue !== null && b.pointValue !== null && a.pointValue !== b.pointValue) {
        return (a.pointValue - b.pointValue) * direction;
      }
    } else if (sortBy === 'name') {
      const byName = a.pokemon.name.localeCompare(b.pokemon.name);
      if (byName !== 0) return byName * direction;
    } else {
      const diff = a.pokemon[sortBy] - b.pokemon[sortBy];
      if (diff !== 0) return diff * direction;
    }
    return a.pokemon.name.localeCompare(b.pokemon.name);
  });
}

/** A drafted roster row that is an active tera captain: what it costs and its tera types. */
export interface TeraCaptainInfo {
  entryPoints: number;
  teraTypes: PokemonTypeInput[];
}

/**
 * pokemonId → tera captain info for a drafted team's roster rows. Empty when
 * no season is given (e.g. /team-build/compare) or the season has tera off,
 * so callers fall back to base points with no tera UI.
 */
export function teraCaptainsByPokemonId(
  rosterRows: SeasonPokemonTeamInput[] | null | undefined,
  season: TeraSeasonLike | null | undefined,
): Map<number, TeraCaptainInfo> {
  const map = new Map<number, TeraCaptainInfo>();
  if (!rosterRows || !season?.teraEnabled) return map;
  for (const row of rosterRows) {
    const sp = row.seasonPokemon;
    if (!sp?.pokemon || !isActiveTeraCaptain(season, row)) continue;
    map.set(sp.pokemon.id, {
      entryPoints: getEntryPoints(season, sp, row),
      teraTypes: row.teraTypes ?? [],
    });
  }
  return map;
}
