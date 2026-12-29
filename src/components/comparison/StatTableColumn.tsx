import { memo, useMemo } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ErrorAlert, Spinner, TeraCaptainBadge } from '@/components';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { TeraSpriteOverlay } from '@/components/pokemon/TeraSpriteOverlay';
import { getStatColor } from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import type { StatTablePokemon } from './constants';
import type { StatSortColumn, TeraCaptainInfo } from './derive';

/** The base-stat columns — always-populated numeric fields on `PokemonInput`. */
type StatFieldColumn =
  | 'hp'
  | 'attack'
  | 'defense'
  | 'specialAttack'
  | 'specialDefense'
  | 'speed'
  | 'baseStatTotal';

/** The seven colored base-stat columns, in display order. */
const STAT_COLUMNS: { column: StatFieldColumn; label: string }[] = [
  { column: 'hp', label: 'HP' },
  { column: 'attack', label: 'Atk' },
  { column: 'defense', label: 'Def' },
  { column: 'specialAttack', label: 'Sp.Atk' },
  { column: 'specialDefense', label: 'Sp.Def' },
  { column: 'speed', label: 'Spd' },
  { column: 'baseStatTotal', label: 'BST' },
];

/**
 * Sprite · Name · seven base stats · Pts. Kept narrow (and narrower than
 * `SpeedTierColumn`'s equivalent) so all eight numeric columns fit inside one
 * side of the two-column comparison layout without horizontal scrolling.
 *
 * Below `sm` the name column is dropped (its cells are hidden, and a
 * `display: none` grid item takes no track) and the sprite track narrows to
 * 32px. Both templates are complete class literals so Tailwind's JIT sees them.
 */
const GRID_COLS =
  'grid-cols-[32px_48px_48px_48px_48px_48px_48px_48px_48px] sm:grid-cols-[40px_minmax(72px,1fr)_48px_48px_48px_48px_48px_48px_48px_48px]';
/**
 * The sprite column is frozen (`sticky`) inside the team's scroller, so the
 * stats scroll beneath it. Sticky cells are solid and stretch back over the
 * row's `px-1` padding, or the scrolled content shows through beside them.
 */
const STICKY = 'sticky left-0 z-10 -ml-1 self-stretch bg-card pl-1';
/**
 * A selected row's inset ring would be painted over by its solid sticky cell,
 * so the cell redraws the ring's left, top and bottom edges (`--primary` at 30%).
 */
const SELECTED_STICKY =
  'bg-accent shadow-[inset_1px_0_0_rgb(245_158_11/0.3),inset_0_1px_0_rgb(245_158_11/0.3),inset_0_-1px_0_rgb(245_158_11/0.3)]';

/**
 * `getStatColor`'s gradient is calibrated to a single stat's 0–255 range, so a
 * `baseStatTotal` fed in raw would peg every Pokemon at the top of the scale.
 * Dividing by the six contributing stats maps a BST back onto that same range
 * (i.e. it colors by average stat) — the *displayed* number stays undivided.
 */
function statColorFor(column: StatFieldColumn, value: number): string {
  return getStatColor(column === 'baseStatTotal' ? value / 6 : value);
}

function SortableHeader({
  column,
  sortBy,
  sortOrder,
  onSort,
  align = 'right',
  className,
  children,
}: {
  column: StatSortColumn;
  sortBy: StatSortColumn;
  sortOrder: 'ASC' | 'DESC';
  onSort: (column: StatSortColumn) => void;
  /** Match the alignment of the cells below: numbers are right-aligned, names left. */
  align?: 'left' | 'right';
  className?: string;
  children: React.ReactNode;
}) {
  const isActive = sortBy === column;
  return (
    <button
      onClick={() => onSort(column)}
      className={cn(
        'inline-flex items-center gap-0.5 font-medium transition-colors hover:text-foreground',
        align === 'right' ? 'ml-auto' : 'mr-auto',
        className,
      )}
    >
      {children}
      {isActive && sortOrder === 'ASC' && <ChevronUp className="h-3 w-3 shrink-0" />}
      {isActive && sortOrder === 'DESC' && <ChevronDown className="h-3 w-3 shrink-0" />}
    </button>
  );
}

export const StatTableColumn = memo(function StatTableColumn({
  teamName,
  pokemon,
  sortBy,
  sortOrder,
  onSort,
  loading,
  error,
  onSpriteClick,
  selectedIds,
  onToggleSelected,
  onResetSelection,
  isDefaultSelection,
  teraCaptains,
  bannedTeraTypes,
}: {
  teamName: string;
  pokemon: StatTablePokemon[];
  sortBy: StatSortColumn;
  sortOrder: 'ASC' | 'DESC';
  onSort: (column: StatSortColumn) => void;
  loading: boolean;
  error: string | null;
  onSpriteClick: (pokemonId: number) => void;
  /** Ids counting toward the summary row. Omit to disable selection entirely. */
  selectedIds?: Set<number>;
  onToggleSelected?: (pokemonId: number) => void;
  onResetSelection?: () => void;
  /** Disables the Reset control when the selection already matches the default. */
  isDefaultSelection?: boolean;
  /**
   * pokemonId → tera captain info. Captains show their entry points and a
   * marker in Pts, their tera types on the sprite, and count entry points in
   * the total. Omit for base prices.
   */
  teraCaptains?: Map<number, TeraCaptainInfo>;
  /** Season tera bans, for the overlay's "every allowed type" rule. */
  bannedTeraTypes?: { name: string }[] | null;
}) {
  const selectionEnabled = selectedIds !== undefined && onToggleSelected !== undefined;

  /**
   * Computed from the selected subset (the whole roster when selection is
   * disabled), so the summary row is unaffected by sorting. Base stats are
   * averaged; points are summed instead, since a roster's point total is the
   * number that matters (and matches the Team Info tab's badge).
   */
  const summary = useMemo(() => {
    const source = selectionEnabled
      ? pokemon.filter(({ pokemon: p }) => selectedIds!.has(p.id))
      : pokemon;
    if (source.length === 0) return null;
    const means = new Map<StatFieldColumn, number>();
    for (const { column } of STAT_COLUMNS) {
      const sum = source.reduce((total, { pokemon: pkmn }) => total + pkmn[column], 0);
      means.set(column, Math.round(sum / source.length));
    }
    const scored = source.filter(({ pointValue }) => pointValue !== null);
    return {
      means,
      // null when nothing in the summary source has a point value, so we show
      // "—" rather than a misleading 0. Tera captains count their entry points.
      pointTotal:
        scored.length > 0
          ? scored.reduce(
              (t, { pokemon: p, pointValue }) =>
                t + (teraCaptains?.get(p.id)?.entryPoints ?? pointValue!),
              0,
            )
          : null,
    };
  }, [pokemon, selectionEnabled, selectedIds, teraCaptains]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-10">
        <Spinner size={24} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1">
        <ErrorAlert message={error} />
      </div>
    );
  }

  if (pokemon.length === 0) {
    return (
      <div className="flex-1">
        <p className="py-6 text-center text-sm text-muted-foreground">No Pokemon found.</p>
      </div>
    );
  }

  return (
    <div className="min-w-0 flex-1">
      {/* Below `sm` both headings reserve two lines so the rows line up; the
          heading sits outside the scroller so it stays put when the table
          scrolls sideways. */}
      <h3 className="mb-3 line-clamp-2 min-h-10 text-sm font-semibold sm:line-clamp-none sm:min-h-0">
        {teamName}
      </h3>
      <div className="overflow-x-auto">
        <div className="min-w-fit">
          {/* Column headers */}
          <div
            className={cn(
              'grid items-center gap-x-1 px-1 pb-1 text-[11px] font-medium text-muted-foreground',
              GRID_COLS,
            )}
          >
            <span className={STICKY} />
            <SortableHeader
              className="hidden sm:flex"
              column="name"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={onSort}
              align="left"
            >
              Name
            </SortableHeader>
            {STAT_COLUMNS.map(({ column, label }) => (
              <SortableHeader
                key={column}
                column={column}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              >
                {label}
              </SortableHeader>
            ))}
            <SortableHeader
              column="pointValue"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={onSort}
            >
              Pts
            </SortableHeader>
          </div>

          {/* Pokemon rows */}
          <div className="space-y-0">
            {pokemon.map(({ pokemon: pkmn, pointValue }) => {
              const isSelected = selectionEnabled && selectedIds!.has(pkmn.id);
              return (
                <div
                  key={pkmn.id}
                  className={cn(
                    'grid items-center gap-x-1 rounded-md p-1 transition-colors',
                    GRID_COLS,
                    // Unselected rows keep today's look at full opacity — they're the
                    // candidates being evaluated and must stay just as readable.
                    isSelected ? 'bg-accent ring-1 ring-primary/30' : 'hover:bg-secondary/50',
                    // `ring-inset` is load-bearing: a row spans the full width of the
                    // `overflow-x-auto` wrapper, so an outward ring's left/right strokes
                    // land outside the scroll container and get clipped.
                    selectionEnabled &&
                      'cursor-pointer ring-inset focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  )}
                  {...(selectionEnabled
                    ? {
                        role: 'button',
                        tabIndex: 0,
                        'aria-pressed': isSelected,
                        'aria-label': `Toggle ${pkmn.name} in totals`,
                        onClick: () => onToggleSelected!(pkmn.id),
                        onKeyDown: (e: React.KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onToggleSelected!(pkmn.id);
                          }
                        },
                      }
                    : {})}
                >
                  {/* The sprite opens the Pokemon modal; it must never toggle the row. */}
                  <span
                    className={cn(
                      'sticky left-0 z-10 -my-1 -ml-1 flex items-center self-stretch rounded-l-md py-1 pl-1',
                      isSelected ? SELECTED_STICKY : 'bg-card',
                    )}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
                    }}
                  >
                    <TeraSpriteOverlay
                      teraTypes={teraCaptains?.get(pkmn.id)?.teraTypes ?? null}
                      bannedTypes={bannedTeraTypes}
                    >
                      <PokemonSprite
                        pokemonId={pkmn.id}
                        spriteUrl={pkmn.spritePngUrl}
                        name={pkmn.name}
                        className="h-8 w-8 object-contain sm:h-9 sm:w-9"
                        onClick={onSpriteClick}
                      />
                    </TeraSpriteOverlay>
                  </span>
                  <span className="hidden min-w-0 truncate text-sm capitalize sm:block">
                    {pkmn.name}
                  </span>
                  {STAT_COLUMNS.map(({ column }) => (
                    <span
                      key={column}
                      className="text-right text-sm font-semibold"
                      style={{ color: statColorFor(column, pkmn[column]) }}
                    >
                      {pkmn[column]}
                    </span>
                  ))}
                  <span className="inline-flex items-center justify-end gap-0.5 text-right text-sm text-muted-foreground">
                    {teraCaptains?.has(pkmn.id) ? (
                      <>
                        <TeraCaptainBadge />
                        {teraCaptains.get(pkmn.id)!.entryPoints}
                      </>
                    ) : (
                      (pointValue ?? '—')
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Summary row: base stats averaged, points totalled */}
          <div
            className={cn(
              'mt-1 grid items-center gap-x-1 border-t border-border/[0.08] px-1 pt-1',
              GRID_COLS,
            )}
          >
            <span
              className={cn(
                STICKY,
                'flex items-center text-[11px] font-semibold text-muted-foreground',
              )}
            >
              <span className="sm:hidden">Avg</span>
            </span>
            <span className="hidden whitespace-nowrap text-[11px] font-semibold text-muted-foreground sm:block">
              {selectionEnabled ? `Avg / Total (${selectedIds!.size})` : 'Avg / Total'}
            </span>
            {STAT_COLUMNS.map(({ column }) => {
              // No summary source at all (nothing selected) — print "—" rather than
              // numbers the user didn't ask for.
              if (!summary) {
                return (
                  <span
                    key={column}
                    className="text-right text-sm font-semibold text-muted-foreground"
                  >
                    —
                  </span>
                );
              }
              const avg = summary.means.get(column) ?? 0;
              return (
                <span
                  key={column}
                  className="text-right text-sm font-semibold"
                  style={{ color: statColorFor(column, avg) }}
                >
                  {avg}
                </span>
              );
            })}
            <span className="text-right text-sm font-semibold text-muted-foreground">
              {summary?.pointTotal ?? '—'}
            </span>
          </div>

          {/* Reset sits on its own line, aligned under the summary label. */}
          {selectionEnabled && onResetSelection && (
            <div className={cn('grid items-center gap-x-1 px-1 pt-1', GRID_COLS)}>
              <span className={cn(STICKY, 'flex items-center')}>
                <button
                  onClick={onResetSelection}
                  disabled={isDefaultSelection}
                  className="text-[11px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-40 sm:hidden"
                >
                  Reset
                </button>
              </span>
              <button
                onClick={onResetSelection}
                disabled={isDefaultSelection}
                className="mr-auto hidden text-[11px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default disabled:opacity-40 sm:block"
              >
                Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
