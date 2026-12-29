'use client';

import { memo, useEffect } from 'react';
import {
  ErrorAlert,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { TeraSpriteOverlay } from '@/components/pokemon/TeraSpriteOverlay';
import {
  calculateCustomSpeed,
  describeCustomSpeedInput,
  getStatColor,
  isDefaultCustomSpeedInput,
} from '@/lib/pokemon';
import { cn } from '@/lib/utils';
import { useCustomSpeedStore } from '@/stores';
import type { SpeedTierPokemon } from './constants';
import type { TeraCaptainInfo } from './derive';

/**
 * Sprite · Name · Base · the three fixed tiers · the adjustable tier.
 *
 * The name column needs an explicit floor: `truncate` zeroes its min-content
 * width, so a bare `1fr` collapses to nothing when the row outgrows the space
 * available (as it does at narrow widths, where the container scrolls).
 *
 * Below `sm` the name column is dropped (its cells are `hidden sm:block`, and a
 * `display: none` grid item takes no track): the sprite already identifies the
 * Pokemon, and two columns share a phone's width. Both templates are complete
 * class literals so Tailwind's JIT sees them.
 */
const GRID_COLS =
  'grid-cols-[32px_60px_60px_60px_60px_60px] sm:grid-cols-[48px_minmax(100px,1fr)_60px_60px_60px_60px_60px]';

/**
 * Header for the one adjustable tier column. Opens the shared speed settings,
 * and shows the spread currently in effect on hover. Reads `252+/+1` while the
 * spread is untouched, since that is the tier the default reproduces; amber
 * `Custom` once it is changed, because the spread persists across sessions and
 * would otherwise silently skew the column.
 */
function AdjustableTierHeader({ onOpen }: { onOpen: () => void }) {
  const input = useCustomSpeedStore((s) => s.input);
  const isDefault = isDefaultCustomSpeedInput(input);

  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onOpen}
            className={cn(
              'ml-auto underline decoration-dotted underline-offset-4 transition-colors hover:text-foreground',
              !isDefault && 'text-primary hover:text-primary',
            )}
          >
            {isDefault ? '252+/+1' : 'Custom'}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">{describeCustomSpeedInput(input)}</p>
          <p className="text-xs text-muted-foreground">Click to change</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export const SpeedTierColumn = memo(function SpeedTierColumn({
  teamName,
  pokemon,
  loading,
  error,
  onSpriteClick,
  onOpenCalculator,
  teraCaptains,
  bannedTeraTypes,
}: {
  teamName: string;
  pokemon: SpeedTierPokemon[];
  loading: boolean;
  error: string | null;
  onSpriteClick: (pokemonId: number) => void;
  /**
   * Opens the shared speed calculator. `null` means the column header was used
   * (no specific Pokemon in mind); an id means that row's custom speed was
   * clicked. The owning page holds the modal, since it's the only level that
   * can see both sides.
   */
  onOpenCalculator: (pokemonId: number | null) => void;
  teraCaptains?: Map<number, TeraCaptainInfo>;
  bannedTeraTypes?: { name: string }[] | null;
}) {
  const customInput = useCustomSpeedStore((s) => s.input);
  const hydrate = useCustomSpeedStore((s) => s.hydrate);

  // Reading localStorage during render would desync the server markup; the
  // store no-ops on every call after the first, so both sides can ask.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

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
      {/* Below `sm` both sides' headings are always two lines (20px each), so a
          wrapped team name can't push one side's rows below the other's. The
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
              'grid items-center gap-x-2 px-2 pb-1 text-[11px] font-medium text-muted-foreground',
              GRID_COLS,
            )}
          >
            <span className="sticky left-0 z-10 -ml-2 self-stretch bg-card pl-2" />
            <span className="hidden sm:block">Name</span>
            <span className="text-right">Base</span>
            <span className="text-right">0</span>
            <span className="text-right">252</span>
            <span className="text-right">252+</span>
            <AdjustableTierHeader onOpen={() => onOpenCalculator(null)} />
          </div>
          <div className="space-y-0">
            {pokemon.map(({ pokemon: pkmn, speedTiers }) => {
              const customSpeed = calculateCustomSpeed(
                pkmn.speed,
                customInput.ev,
                customInput.iv,
                customInput.nature,
                customInput.stage,
              );
              return (
                <div
                  key={pkmn.id}
                  className={cn(
                    'grid items-center gap-x-2 rounded-md px-2 py-1 transition-colors hover:bg-secondary/50',
                    GRID_COLS,
                  )}
                >
                  <span className="sticky left-0 z-10 -my-1 -ml-2 flex items-center self-stretch rounded-l-md bg-card py-1 pl-2">
                    <TeraSpriteOverlay
                      teraTypes={teraCaptains?.get(pkmn.id)?.teraTypes ?? null}
                      bannedTypes={bannedTeraTypes}
                    >
                      <PokemonSprite
                        pokemonId={pkmn.id}
                        spriteUrl={pkmn.spritePngUrl}
                        name={pkmn.name}
                        className="h-8 w-8 object-contain sm:h-10 sm:w-10"
                        onClick={onSpriteClick}
                      />
                    </TeraSpriteOverlay>
                  </span>
                  <span className="hidden truncate text-sm capitalize sm:block">{pkmn.name}</span>
                  <span
                    className="text-right text-sm font-semibold"
                    style={{ color: getStatColor(pkmn.speed) }}
                  >
                    {pkmn.speed}
                  </span>
                  <span className="text-right text-sm text-muted-foreground">
                    {speedTiers.noInvestment}
                  </span>
                  <span className="text-right text-sm text-muted-foreground">
                    {speedTiers.maxNeutral}
                  </span>
                  <span className="text-right text-sm text-muted-foreground">
                    {speedTiers.maxPositive}
                  </span>
                  <button
                    onClick={() => onOpenCalculator(pkmn.id)}
                    aria-label={`Open speed calculator for ${pkmn.name}`}
                    className="text-right text-sm font-semibold underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current"
                    style={{ color: getStatColor(customSpeed) }}
                  >
                    {customSpeed}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
