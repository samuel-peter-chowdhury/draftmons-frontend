'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorAlert,
  Spinner,
  TeamLogo,
  TeraCaptainBadge,
} from '@/components';
import { CreateTeamModal } from '@/components/modals/CreateTeamModal';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { useApiSWR } from '@/hooks';
import { buildUrlWithQuery } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import { getEntryPoints, isActiveTeraCaptain, sortTeraTypes } from '@/lib/tera';
import { formatUserDisplayName } from '@/lib/utils';
import { useAuthStore } from '@/stores';
import { useLeagueStore, useIsModerator } from '@/stores/useLeagueStore';
import type {
  PaginatedResponse,
  PokemonInput,
  PokemonTypeInput,
  SeasonPokemonInput,
} from '@/types';

interface RosterSprite {
  pokemon: PokemonInput;
  /** Set when the row is an active tera captain (and tera is on). */
  teraTypes: PokemonTypeInput[] | null;
}

function rosterCountBadge(count: number, min: number, max: number) {
  if (count > max) {
    return <Badge variant="destructive">{count} / {min}-{max} (over max)</Badge>;
  }
  if (count < min) {
    return (
      <Badge variant="warning">{count} / {min}-{max} (under min)</Badge>
    );
  }
  return <Badge variant="secondary">{count} / {min}-{max}</Badge>;
}

function pointTotalBadge(total: number, pointLimit: number) {
  if (total > pointLimit) {
    return <Badge variant="destructive">{total} / {pointLimit} pts (over limit)</Badge>;
  }
  return <Badge variant="secondary">{total} / {pointLimit} pts</Badge>;
}

export default function AdminTeamListPage() {
  const params = useParams<{ id: string; seasonId: string }>();
  const router = useRouter();
  const leagueId = Number(params.id);
  const seasonId = Number(params.seasonId);

  const { user } = useAuthStore();
  const isModerator = useIsModerator(user?.id);
  const league = useLeagueStore((s) => s.league);
  const season = useLeagueStore((s) => s.season);
  const seasonLoading = useLeagueStore((s) => s.seasonLoading);
  const seasonError = useLeagueStore((s) => s.seasonError);
  const refetchSeason = useLeagueStore((s) => s.refetchSeason);

  useEffect(() => {
    if (!seasonLoading && !isModerator && user) {
      router.replace(`/league/${leagueId}/season/${seasonId}`);
    }
  }, [isModerator, seasonLoading, user, leagueId, seasonId, router]);

  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);

  const rosterUrl = buildUrlWithQuery(BASE_ENDPOINTS.SEASON_POKEMON_BASE, [], {
    seasonId,
    full: true,
    activeRelationsOnly: true,
    pageSize: 9999,
  });
  const { data: rosterData, loading: rosterLoading, error: rosterError, refetch: refetchRoster } =
    useApiSWR<PaginatedResponse<SeasonPokemonInput>>(rosterUrl);

  const rosterByTeamId = useMemo(() => {
    const map = new Map<number, { count: number; points: number; pokemons: RosterSprite[] }>();
    for (const sp of rosterData?.data ?? []) {
      if (!sp.pokemon) continue;
      for (const spt of sp.seasonPokemonTeams ?? []) {
        const entry = map.get(spt.teamId) ?? { count: 0, points: 0, pokemons: [] };
        entry.count += 1;
        entry.points += getEntryPoints(season, sp, spt);
        entry.pokemons.push({
          pokemon: sp.pokemon,
          teraTypes: isActiveTeraCaptain(season, spt) ? (spt.teraTypes ?? []) : null,
        });
        map.set(spt.teamId, entry);
      }
    }
    return map;
  }, [rosterData, season]);

  const handleCreateSuccess = () => {
    refetchSeason(leagueId, seasonId);
    refetchRoster();
  };

  const loading = seasonLoading;
  const error = seasonError || rosterError;

  return (
    <div className="mx-auto max-w-5xl p-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{season?.name ?? 'Season'} Teams</h1>
        {isModerator && <Button onClick={() => setIsCreateTeamModalOpen(true)}>Add Team</Button>}
      </div>

      {error && <ErrorAlert message={error} />}

      {loading && !season && (
        <div className="flex items-center justify-center py-10">
          <Spinner size={32} />
        </div>
      )}

      {season && (!season.teams || season.teams.length === 0) && (
        <p className="text-sm text-muted-foreground">No teams in this season yet.</p>
      )}

      {season && season.teams && season.teams.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {season.teams.map((team) => {
            const stats = rosterByTeamId.get(team.id) ?? { count: 0, points: 0, pokemons: [] };
            return (
              <Card
                key={team.id}
                className="cursor-pointer transition-colors hover:border-primary/50"
                onClick={() => router.push(`/league/${leagueId}/season/${seasonId}/admin/team/${team.id}`)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <TeamLogo
                      logoUrl={team.logoUrl}
                      name={team.name}
                      className="h-16 w-16 rounded-lg sm:h-20 sm:w-20"
                    />
                    <div className="flex min-w-0 flex-col">
                      <CardTitle className="text-base">{team.name}</CardTitle>
                      <div className="text-sm font-normal text-muted-foreground">
                        {formatUserDisplayName(team.user, 'Unclaimed')}
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {rosterLoading && !rosterData ? (
                    <Spinner size={16} />
                  ) : (
                    <>
                      {stats.pokemons.length > 0 && (
                        <div className="flex flex-wrap gap-0.5">
                          {stats.pokemons.map(({ pokemon: pkmn, teraTypes }) => (
                            <span
                              key={pkmn.id}
                              className="relative inline-flex"
                              title={
                                teraTypes
                                  ? `${pkmn.name} — Tera Captain (${sortTeraTypes(teraTypes)
                                      .map((t) => t.name)
                                      .join(', ')})`
                                  : undefined
                              }
                            >
                              <PokemonSprite
                                pokemonId={pkmn.id}
                                spriteUrl={pkmn.spritePngUrl}
                                name={pkmn.name}
                                className="h-6 w-6 object-contain"
                                disableClick
                              />
                              {teraTypes && (
                                <TeraCaptainBadge className="absolute -right-1 -top-1 [&_svg]:size-2.5" />
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {rosterCountBadge(stats.count, season.minRosterSize, season.maxRosterSize)}
                        {pointTotalBadge(stats.points, season.pointLimit)}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {isModerator && league?.leagueUsers && (
        <CreateTeamModal
          open={isCreateTeamModalOpen}
          onOpenChange={setIsCreateTeamModalOpen}
          leagueId={leagueId}
          seasonId={seasonId}
          leagueUsers={league.leagueUsers}
          onSuccess={handleCreateSuccess}
        />
      )}
    </div>
  );
}
