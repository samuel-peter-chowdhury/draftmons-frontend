'use client';

import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorAlert,
  Spinner,
  TooltipProvider,
} from '@/components';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { PokemonModal } from '@/components/pokemon/PokemonModal';
import { RemoveRosterEntryDialog } from './RemoveRosterEntryDialog';
import { TeraCaptainControl } from './TeraCaptainControl';
import { useApiSWR, useMutation, usePokemonModal } from '@/hooks';
import { LeagueApi } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import { getEntryPoints, sortTeraTypes } from '@/lib/tera';
import type {
  PaginatedResponse,
  PokemonTypeInput,
  SeasonInput,
  SeasonPokemonInput,
  SeasonPokemonTeamInput,
} from '@/types';

interface CurrentRosterSectionProps {
  leagueId: number;
  teamId: number;
  data: SeasonPokemonInput[];
  loading: boolean;
  error: string | null;
  minRosterSize: number;
  maxRosterSize: number;
  pointLimit: number;
  /** Drives the tera captain controls and tera-aware point totals. */
  season: SeasonInput;
  onChanged: () => void;
}

function rosterCountBadge(count: number, min: number, max: number) {
  if (count > max) {
    return <Badge variant="destructive">{count} / {min}-{max} roster (over max)</Badge>;
  }
  if (count < min) {
    return (
      <Badge variant="warning">{count} / {min}-{max} roster (under min)</Badge>
    );
  }
  return <Badge variant="secondary">{count} / {min}-{max} roster</Badge>;
}

function pointTotalBadge(total: number, pointLimit: number) {
  if (total > pointLimit) {
    return <Badge variant="destructive">{total} / {pointLimit} pts (over limit)</Badge>;
  }
  return <Badge variant="secondary">{total} / {pointLimit} pts</Badge>;
}

export function CurrentRosterSection({
  leagueId,
  teamId,
  data,
  loading,
  error,
  minRosterSize,
  maxRosterSize,
  pointLimit,
  season,
  onChanged,
}: CurrentRosterSectionProps) {
  const teraEnabled = !!season.teraEnabled;
  const [removeTarget, setRemoveTarget] = useState<SeasonPokemonInput | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { pokemonId: modalPokemonId, seasonPokemonId: modalSeasonPokemonId, open: modalOpen, openModal, onOpenChange } = usePokemonModal();

  const sortedRoster = useMemo(
    () => [...data].sort((a, b) => b.pointValue - a.pointValue),
    [data],
  );

  const getRow = (sp: SeasonPokemonInput): SeasonPokemonTeamInput | undefined =>
    sp.seasonPokemonTeams?.find((spt) => spt.teamId === teamId);

  const teamRows = useMemo(
    () =>
      data
        .map((sp) => sp.seasonPokemonTeams?.find((spt) => spt.teamId === teamId))
        .filter((r): r is SeasonPokemonTeamInput => !!r),
    [data, teamId],
  );

  // Entry points: a captain counts its captain price (+ extra-type cost).
  const totalPoints = useMemo(
    () =>
      data.reduce(
        (sum, sp) =>
          sum + getEntryPoints(season, sp, sp.seasonPokemonTeams?.find((spt) => spt.teamId === teamId)),
        0,
      ),
    [data, season, teamId],
  );

  const captainCount = teamRows.filter((r) => r.isTeraCaptain && r.isActive !== false).length;

  // All 19 types (incl. tera-only Stellar) for the captain type picker.
  const { data: typesResponse } = useApiSWR<PaginatedResponse<PokemonTypeInput>>(
    teraEnabled ? `${BASE_ENDPOINTS.POKEMON_TYPE_BASE}?includeTeraOnly=true&pageSize=100` : null,
  );
  const teraTypes = useMemo(() => sortTeraTypes(typesResponse?.data ?? []), [typesResponse]);

  const softUnassignMutation = useMutation(
    (seasonPokemonTeamId: number) =>
      LeagueApi.updateSeasonPokemonTeam(leagueId, seasonPokemonTeamId, { isActive: false }),
    {
      onSuccess: () => {
        setDialogOpen(false);
        onChanged();
      },
    },
  );

  const hardDeleteMutation = useMutation(
    (seasonPokemonTeamId: number) => LeagueApi.deleteSeasonPokemonTeam(leagueId, seasonPokemonTeamId),
    {
      onSuccess: () => {
        setDialogOpen(false);
        onChanged();
      },
    },
  );

  const getSptId = (sp: SeasonPokemonInput) => getRow(sp)?.id;

  const openRemoveDialog = (sp: SeasonPokemonInput) => {
    setRemoveTarget(sp);
    softUnassignMutation.reset();
    hardDeleteMutation.reset();
    setDialogOpen(true);
  };

  const mutating = softUnassignMutation.loading || hardDeleteMutation.loading;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
            <span>Current Roster</span>
            <div className="flex flex-wrap items-center gap-2">
              {loading && data.length === 0 ? (
                <Spinner size={16} />
              ) : (
                <>
                  {rosterCountBadge(data.length, minRosterSize, maxRosterSize)}
                  {pointTotalBadge(totalPoints, pointLimit)}
                  {teraEnabled && (
                    <Badge variant="secondary">
                      Captains: {captainCount}
                      {season.teraMaxCaptains != null && ` / ${season.teraMaxCaptains}`}
                    </Badge>
                  )}
                </>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {error && <ErrorAlert message={error} />}

          {loading && data.length === 0 && (
            <div className="flex items-center justify-center py-10">
              <Spinner size={32} />
            </div>
          )}

          {!loading && sortedRoster.length === 0 && (
            <p className="text-sm text-muted-foreground">No Pokémon on this roster yet.</p>
          )}

          {sortedRoster.length > 0 && (
            <TooltipProvider delayDuration={100}>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {sortedRoster.map((sp) => {
                if (!sp.pokemon) return null;
                const row = getRow(sp);
                const entryPoints = getEntryPoints(season, sp, row);
                return (
                  <div
                    key={sp.id}
                    className="flex flex-col items-center gap-1 rounded-md border border-border p-2"
                  >
                    <PokemonSprite
                      pokemonId={sp.pokemon.id}
                      spriteUrl={sp.pokemon.spritePngUrl}
                      name={sp.pokemon.name}
                      className="h-14 w-14 object-contain"
                      onClick={(id) => openModal(id, sp.id)}
                    />
                    <span className="text-center text-xs font-medium capitalize leading-tight">
                      {sp.pokemon.name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {entryPoints} pts
                      {entryPoints !== (sp.pointValue ?? 0) && (
                        <span className="ml-1 text-muted-foreground/60 line-through">
                          {sp.pointValue ?? 0}
                        </span>
                      )}
                    </span>
                    {teraEnabled && row && (
                      <TeraCaptainControl
                        leagueId={leagueId}
                        season={season}
                        sp={sp}
                        row={row}
                        teamRows={teamRows}
                        types={teraTypes}
                        onChanged={onChanged}
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => openRemoveDialog(sp)}
                    >
                      Remove
                    </Button>
                  </div>
                );
              })}
            </div>
            </TooltipProvider>
          )}
        </CardContent>
      </Card>

      <PokemonModal
        pokemonId={modalPokemonId}
        open={modalOpen}
        onOpenChange={onOpenChange}
        seasonPokemonId={modalSeasonPokemonId}
        leagueId={leagueId}
      />

      <RemoveRosterEntryDialog
        sp={removeTarget}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        loading={mutating}
        error={softUnassignMutation.error || hardDeleteMutation.error}
        onSoftUnassign={() => {
          const sptId = removeTarget && getSptId(removeTarget);
          if (sptId) softUnassignMutation.mutate(sptId);
        }}
        onHardDelete={() => {
          const sptId = removeTarget && getSptId(removeTarget);
          if (sptId) hardDeleteMutation.mutate(sptId);
        }}
      />
    </>
  );
}
