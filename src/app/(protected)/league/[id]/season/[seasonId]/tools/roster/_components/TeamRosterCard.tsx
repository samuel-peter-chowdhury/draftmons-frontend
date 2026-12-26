'use client';

import { useMemo } from 'react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  TeamLogo,
  TeraCaptainBadge,
  TeraTypeChips,
} from '@/components';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { getEntryPoints, isActiveTeraCaptain } from '@/lib/tera';
import { cn } from '@/lib/utils';
import type { SeasonInput, SeasonPokemonInput, SeasonPokemonTeamInput, TeamInput } from '@/types';

/** One roster slot: the season pokemon plus this team's roster row (tera captain state). */
export interface RosterEntry {
  seasonPokemon: SeasonPokemonInput;
  rosterRow: SeasonPokemonTeamInput;
}

interface TeamRosterCardProps {
  team: TeamInput;
  rosterRows: RosterEntry[];
  season: SeasonInput;
  onSpriteClick: (pokemonId: number, seasonPokemonId?: number) => void;
}

export function TeamRosterCard({ team, rosterRows, season, onSpriteClick }: TeamRosterCardProps) {
  const sortedRoster = useMemo(
    () => [...rosterRows].sort((a, b) => b.seasonPokemon.pointValue - a.seasonPokemon.pointValue),
    [rosterRows],
  );

  // Entry points: a tera captain counts its captain price (+ extra-type cost).
  const pointsRemaining =
    season.pointLimit -
    sortedRoster.reduce(
      (sum, entry) => sum + getEntryPoints(season, entry.seasonPokemon, entry.rosterRow),
      0,
    );

  const slotCount = Math.max(season.maxRosterSize, sortedRoster.length);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <TeamLogo
            logoUrl={team.logoUrl}
            name={team.name}
            className="h-16 w-16 rounded-lg sm:h-20 sm:w-20"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle className="text-base">{team.name}</CardTitle>
            <span
              className={cn(
                'text-sm font-medium',
                pointsRemaining < 0 ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {pointsRemaining} pts remaining
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: slotCount }, (_, index) => {
            const entry = sortedRoster[index];

            if (entry) {
              const row = entry.seasonPokemon;
              const isCaptain = isActiveTeraCaptain(season, entry.rosterRow);
              const overCap = index >= season.maxRosterSize;
              return (
                <div
                  key={row.id}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-md border border-border p-2',
                    overCap && 'border-destructive ring-1 ring-destructive',
                  )}
                >
                  <PokemonSprite
                    pokemonId={row.pokemon!.id}
                    spriteUrl={row.pokemon!.spritePngUrl}
                    name={row.pokemon!.name}
                    className="h-14 w-14 object-contain"
                    onClick={(id) => onSpriteClick(id, row.id)}
                  />
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {isCaptain && <TeraCaptainBadge />}
                    {getEntryPoints(season, row, entry.rosterRow)} pts
                  </span>
                  {isCaptain && (
                    <TeraTypeChips types={entry.rosterRow.teraTypes} className="justify-center" />
                  )}
                </div>
              );
            }

            const required = index < season.minRosterSize;
            return (
              <div
                key={`empty-${index}`}
                className={cn(
                  'flex min-h-[74px] flex-col items-center justify-center rounded-md border border-dashed p-2',
                  required ? 'border-warning/50 bg-warning/5' : 'border-border',
                )}
              >
                <span className="text-[10px] text-muted-foreground">
                  {required ? 'Required' : 'Open'}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
