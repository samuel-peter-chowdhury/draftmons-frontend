'use client';

import React, { useCallback } from 'react';
import {
  Badge,
  Card,
  CardContent,
  ErrorAlert,
  Spinner,
  Pagination,
  SortableHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components';
import { PokemonSprite } from './PokemonSprite';
import { PokemonModal } from './PokemonModal';
import { TeraCaptainBadge, TeraTypeChips } from './TeraCaptainBadge';
import { getEntryPoints, isActiveTeraCaptain, type TeraSeasonLike } from '@/lib/tera';
import { usePokemonModal } from '@/hooks';
import type { PaginatedResponse, PokemonInput, SeasonPokemonInput, SortableColumn } from '@/types';

interface PokemonRow {
  pokemon: PokemonInput;
  pointValue?: number;
  seasonPokemonId?: number;
}

export type PokemonVariant = 'pokemon' | 'seasonPokemon';

export interface PokemonTableProps {
  data: PaginatedResponse<PokemonInput> | PaginatedResponse<SeasonPokemonInput> | null;
  variant: PokemonVariant;
  loading: boolean;
  error: string | null;
  sortBy: SortableColumn;
  sortOrder: 'ASC' | 'DESC';
  page: number;
  pageSize: number;
  onSort: (column: SortableColumn) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  leagueId?: number;
  /** Renders an extra per-row actions cell (seasonPokemon variant only). */
  rowActions?: (item: SeasonPokemonInput) => React.ReactNode;
  /**
   * Season tera rules + the team whose roster this is (seasonPokemon variant
   * only). With both set, the Pts column shows tera-captain entry points, the
   * captain marker and tera type chips; without them it shows base points.
   */
  season?: TeraSeasonLike | null;
  teamId?: number;
}

function getRowData(
  item: PokemonInput | SeasonPokemonInput,
  variant: PokemonVariant,
): PokemonRow | null {
  if (variant === 'pokemon') {
    return { pokemon: item as PokemonInput };
  }
  const seasonPokemon = item as SeasonPokemonInput;
  if (!seasonPokemon.pokemon) return null;
  return {
    pokemon: seasonPokemon.pokemon,
    pointValue: seasonPokemon.pointValue,
    seasonPokemonId: seasonPokemon.id,
  };
}

export function PokemonTable({
  data,
  variant,
  loading,
  error,
  sortBy,
  sortOrder,
  pageSize,
  onSort,
  onPageChange,
  onPageSizeChange,
  leagueId,
  rowActions,
  season,
  teamId,
}: PokemonTableProps) {
  const { pokemonId: modalPokemonId, seasonPokemonId: modalSeasonPokemonId, open: modalOpen, openModal, onOpenChange } = usePokemonModal();

  const handleSpriteClick = useCallback(
    (pokemonId: number, seasonPokemonId?: number) => {
      openModal(pokemonId, seasonPokemonId);
    },
    [openModal],
  );

  return (
    <>
      {error && <ErrorAlert message={error} />}

      {loading && !data && (
        <div className="flex items-center justify-center py-10">
          <Spinner size={32} />
        </div>
      )}

      {data && (
        <>
          <Card>
            <CardContent className="p-0">
              <div className={loading ? 'pointer-events-none opacity-50' : ''}>
                <Table className="[&_td]:p-2 [&_th]:h-8 [&_th]:px-2 [&_th]:py-1">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-20 w-20"></TableHead>
                      <TableHead>
                        <SortableHeader column="name" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Name</SortableHeader>
                      </TableHead>
                      <TableHead>Types</TableHead>
                      <TableHead>Abilities</TableHead>
                      <TableHead>
                        <SortableHeader column="hp" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>HP</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="attack" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Atk</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="defense" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Def</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="specialAttack" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Sp.Atk</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="specialDefense" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Sp.Def</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="speed" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Spd</SortableHeader>
                      </TableHead>
                      <TableHead>
                        <SortableHeader column="baseStatTotal" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>BST</SortableHeader>
                      </TableHead>
                      {variant === 'seasonPokemon' && (
                          <TableHead>
                            <SortableHeader column="pointValue" sortBy={sortBy} sortOrder={sortOrder} onSort={onSort}>Pts</SortableHeader>
                          </TableHead>
                        )
                      }
                      {variant === 'seasonPokemon' && rowActions && <TableHead></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={
                            (variant === 'seasonPokemon' ? 12 : 11) +
                            (variant === 'seasonPokemon' && rowActions ? 1 : 0)
                          }
                          className="text-center text-muted-foreground"
                        >
                          No pokemon found matching your filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.data.map((item) => {
                        const rowData = getRowData(item, variant);
                        if (!rowData) return null;
                        return (
                        <TableRow key={rowData.pokemon.id}>
                          <TableCell className="min-w-20 w-20">
                            <PokemonSprite
                              pokemonId={rowData.pokemon.id}
                              spriteUrl={rowData.pokemon.spritePngUrl}
                              name={rowData.pokemon.name}
                              onClick={(id) =>
                                handleSpriteClick(id, rowData.seasonPokemonId)
                              }
                            />
                          </TableCell>
                          <TableCell className="font-medium capitalize">{rowData.pokemon.name}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {rowData.pokemon.pokemonTypes.map((type) => (
                                <Badge
                                  key={type.id}
                                  className="capitalize"
                                  style={{
                                    backgroundColor: type.color,
                                    color: '#fff',
                                    border: 'none',
                                  }}
                                >
                                  {type.name}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              <TooltipProvider delayDuration={100}>
                                {rowData.pokemon.abilities.map((ability) => (
                                  <Tooltip key={ability.id}>
                                    <TooltipTrigger asChild>
                                      <div>
                                        <Badge
                                          variant="secondary"
                                          className="cursor-help capitalize"
                                        >
                                          {ability.name}
                                        </Badge>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-xs">
                                      <p className="first-letter:capitalize">{ability.description}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                ))}
                              </TooltipProvider>
                            </div>
                          </TableCell>
                          <TableCell>{rowData.pokemon.hp}</TableCell>
                          <TableCell>{rowData.pokemon.attack}</TableCell>
                          <TableCell>{rowData.pokemon.defense}</TableCell>
                          <TableCell>{rowData.pokemon.specialAttack}</TableCell>
                          <TableCell>{rowData.pokemon.specialDefense}</TableCell>
                          <TableCell>{rowData.pokemon.speed}</TableCell>
                          <TableCell className="font-medium">{rowData.pokemon.baseStatTotal}</TableCell>
                          {variant === 'seasonPokemon' && (
                            <TableCell>
                              <PointsCell
                                item={item as SeasonPokemonInput}
                                season={season}
                                teamId={teamId}
                              />
                            </TableCell>
                          )}
                          {variant === 'seasonPokemon' && rowActions && (
                            <TableCell>{rowActions(item as SeasonPokemonInput)}</TableCell>
                          )}
                        </TableRow>
                      )})
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Pagination
            page={data.page}
            pageSize={pageSize}
            totalPages={data.totalPages}
            total={data.total}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            disabled={loading}
            className="mt-4"
          />
        </>
      )}

      <PokemonModal
        pokemonId={modalPokemonId}
        open={modalOpen}
        onOpenChange={onOpenChange}
        seasonPokemonId={modalSeasonPokemonId}
        leagueId={leagueId}
      />
    </>
  );
}

function PointsCell({
  item,
  season,
  teamId,
}: {
  item: SeasonPokemonInput;
  season?: TeraSeasonLike | null;
  teamId?: number;
}) {
  const rosterRow =
    teamId !== undefined ? item.seasonPokemonTeams?.find((spt) => spt.teamId === teamId) : undefined;
  if (!isActiveTeraCaptain(season, rosterRow)) {
    return <>{item.pointValue}</>;
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="inline-flex items-center gap-1">
        <TeraCaptainBadge />
        {getEntryPoints(season, item, rosterRow)}
      </span>
      <TeraTypeChips types={rosterRow?.teraTypes} />
    </div>
  );
}
