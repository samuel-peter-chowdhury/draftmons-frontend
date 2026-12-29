'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from 'next';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Card,
  CardContent,
  ErrorAlert,
  Select,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components';
import { PokemonModal } from '@/components/pokemon/PokemonModal';
import {
  useComparisonSide,
  useApiSWR,
  usePokemonModal,
  useSpeedCalculatorRequest,
  useTotalsSelection,
} from '@/hooks';
import { pointMapForSide, type ExportSide } from '@/lib/aiTeamBuilder/buildExport';
import { buildUrlWithQuery } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import { buildTeamSelectorGroups, findMyTeam, type TeamSelectorGroups } from '@/lib/teamSelector';
import { useAuthStore } from '@/stores';
import type { SeasonInput, PaginatedResponse, MoveInput, PokemonInput, WeekInput } from '@/types';
import {
  MOVES_PAGE_SIZE,
  CoverageMovesContent,
  ExportForAiButton,
  NoTeamSelected,
  SpecialMovesContent,
  SpeedCalculatorModal,
  SpeedTierColumn,
  StatTableColumn,
  TeamInfoColumn,
  TypeEffectivenessColumn,
  sortStatTablePokemon,
  teraCaptainsByPokemonId,
  type SpeedCalculatorSide,
  type StatSortColumn,
} from '@/components/comparison';

// localStorage keys
const LS_TAB_KEY = 'teamMatchup_tab';
const lsTeamKey = (leagueId: number, seasonId: number, side: 'teamAId' | 'teamBId') =>
  `teamMatchup_${leagueId}_${seasonId}_${side}`;

/**
 * The option list for both selects — identical on each side, since either team can go
 * on either side. `<optgroup>` rather than per-option CSS: `Select` is a bare native
 * `<select>`, where per-`<option>` styling is unreliable across platforms.
 *
 * With nothing to pin (not logged in yet, or no team of yours in this season) the list
 * stays flat — a lone "All Teams" header separates nothing from nothing.
 */
function TeamSelectorOptions({ groups }: { groups: TeamSelectorGroups }) {
  const { myTeam, opponent, rest } = groups;

  const restOptions = rest.map((team) => (
    <option key={team.id} value={team.id}>
      {team.name}
    </option>
  ));

  if (!myTeam) return <>{restOptions}</>;

  return (
    <>
      <optgroup label="Your Team">
        <option value={myTeam.id}>{myTeam.name}</option>
      </optgroup>
      {opponent && (
        <optgroup label="Your Opponent">
          <option value={opponent.id}>{opponent.name}</option>
        </optgroup>
      )}
      {rest.length > 0 && <optgroup label="All Teams">{restOptions}</optgroup>}
    </>
  );
}

function TeamMatchupContent() {
  const params = useParams<{ id: string; seasonId: string }>();
  const leagueId = Number(params.id);
  const seasonId = Number(params.seasonId);

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  // Null until AuthProvider's effect resolves, which just means nothing is pinned yet.
  const user = useAuthStore((s) => s.user);

  // Hydrate from localStorage on first render when query params are absent
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    const hasTeamA = searchParams.has('teamAId');
    const hasTeamB = searchParams.has('teamBId');
    const hasTab = searchParams.has('tab');

    // Persist any query params that arrived in the URL
    if (hasTeamA) {
      localStorage.setItem(lsTeamKey(leagueId, seasonId, 'teamAId'), searchParams.get('teamAId')!);
    }
    if (hasTeamB) {
      localStorage.setItem(lsTeamKey(leagueId, seasonId, 'teamBId'), searchParams.get('teamBId')!);
    }
    if (hasTab) {
      localStorage.setItem(LS_TAB_KEY, searchParams.get('tab')!);
    }

    if (hasTeamA && hasTeamB && hasTab) return;

    const updates = new URLSearchParams(searchParams.toString());
    let changed = false;

    if (!hasTeamA) {
      const stored = localStorage.getItem(lsTeamKey(leagueId, seasonId, 'teamAId'));
      if (stored) {
        updates.set('teamAId', stored);
        changed = true;
      }
    }
    if (!hasTeamB) {
      const stored = localStorage.getItem(lsTeamKey(leagueId, seasonId, 'teamBId'));
      if (stored) {
        updates.set('teamBId', stored);
        changed = true;
      }
    }
    if (!hasTab) {
      const stored = localStorage.getItem(LS_TAB_KEY);
      if (stored) {
        updates.set('tab', stored);
        changed = true;
      }
    }

    if (changed) {
      const query = updates.toString();
      router.replace(`${pathname}${query ? `?${query}` : ''}` as Route, { scroll: false });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Derive state from URL (source of truth)
  const teamAId = searchParams.get('teamAId') ? Number(searchParams.get('teamAId')) : null;
  const teamBId = searchParams.get('teamBId') ? Number(searchParams.get('teamBId')) : null;
  const activeTab = searchParams.get('tab') ?? 'speed-tiers';

  const updateSearchParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value !== null) params.set(key, value);
        else params.delete(key);
      }
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ''}` as Route, { scroll: false });

      // Persist selections to localStorage
      if ('teamAId' in updates) {
        const k = lsTeamKey(leagueId, seasonId, 'teamAId');
        if (updates.teamAId) localStorage.setItem(k, updates.teamAId);
        else localStorage.removeItem(k);
      }
      if ('teamBId' in updates) {
        const k = lsTeamKey(leagueId, seasonId, 'teamBId');
        if (updates.teamBId) localStorage.setItem(k, updates.teamBId);
        else localStorage.removeItem(k);
      }
      if ('tab' in updates) {
        if (updates.tab) localStorage.setItem(LS_TAB_KEY, updates.tab);
        else localStorage.removeItem(LS_TAB_KEY);
      }
    },
    [searchParams, pathname, router, leagueId, seasonId],
  );

  const {
    pokemonId: modalPokemonId,
    seasonPokemonId: modalSeasonPokemonId,
    open: modalOpen,
    openModal,
    onOpenChange,
  } = usePokemonModal();

  // Fetch season with teams
  const {
    data: season,
    loading: seasonLoading,
    error: seasonError,
  } = useApiSWR<SeasonInput>(
    buildUrlWithQuery(BASE_ENDPOINTS.LEAGUE_BASE, [leagueId, 'season', seasonId], { full: true }),
  );

  const teams = useMemo(() => season?.teams ?? [], [season]);

  // Weeks exist only to resolve "who do I play next", so skip the request entirely for
  // anyone without a team in this season — spectators, admins, other leagues' users.
  // `season.teams` already carries `userId`, so finding my team costs no extra fetch.
  const myTeam = useMemo(() => findMyTeam(teams, user?.id), [teams, user?.id]);
  // Same query shape as the schedule and match-upload pages, so all four share one
  // SWR cache entry instead of re-downloading an identical `full=true` weeks tree.
  const weeksUrl = myTeam
    ? buildUrlWithQuery(BASE_ENDPOINTS.LEAGUE_BASE, [leagueId, 'week'], {
        seasonId,
        full: true,
        pageSize: 100,
        sortBy: 'weekNumber',
        sortOrder: 'ASC',
      })
    : null;
  // A weeks failure is swallowed on purpose: the grouping is a convenience, and the
  // page is fully usable with a flat list.
  const { data: weeksData } = useApiSWR<PaginatedResponse<WeekInput>>(weeksUrl);

  const teamGroups = useMemo(
    () => buildTeamSelectorGroups(teams, user?.id, weeksData?.data ?? []),
    [teams, user?.id, weeksData],
  );

  // Per-team data via shared hook
  // The season drives tera-captain entry points; /team-build/compare passes none.
  const teamA = useComparisonSide(
    teamAId ? { type: 'team', leagueId, teamId: teamAId } : null,
    season,
  );
  const teamB = useComparisonSide(
    teamBId ? { type: 'team', leagueId, teamId: teamBId } : null,
    season,
  );
  const teraCaptainsA = useMemo(
    () => teraCaptainsByPokemonId(teamA.rosterData?.data, season),
    [teamA.rosterData, season],
  );
  const teraCaptainsB = useMemo(
    () => teraCaptainsByPokemonId(teamB.rosterData?.data, season),
    [teamB.rosterData, season],
  );

  const bannedTeraTypes = season?.teraBannedTypes ?? null;
  const moveTera = useMemo(
    () => ({ a: teraCaptainsA, b: teraCaptainsB, bannedTypes: bannedTeraTypes }),
    [teraCaptainsA, teraCaptainsB, bannedTeraTypes],
  );

  // Fetch moves for all selected team Pokemon
  const allPokemonIds = useMemo(() => {
    const ids = [...teamA.rawPokemon, ...teamB.rawPokemon].map((p) => p.id);
    return ids.length > 0 ? ids : null;
  }, [teamA.rawPokemon, teamB.rawPokemon]);

  const movesUrl = allPokemonIds
    ? buildUrlWithQuery(BASE_ENDPOINTS.MOVE_BASE, [], {
        pokemonIds: allPokemonIds,
        full: true,
        pageSize: MOVES_PAGE_SIZE,
      })
    : null;
  const {
    data: movesData,
    loading: movesLoading,
    error: movesError,
  } = useApiSWR<PaginatedResponse<MoveInput>>(movesUrl);

  // Build pokemonId → MoveInput[] map from the moves response
  const pokemonMovesMap = useMemo(() => {
    const map = new Map<number, MoveInput[]>();
    if (!movesData) return map;
    const allIds = new Set(allPokemonIds ?? []);
    for (const move of movesData.data) {
      if (move.pokemon) {
        for (const pkmn of move.pokemon) {
          if (!allIds.has(pkmn.id)) continue;
          if (!map.has(pkmn.id)) {
            map.set(pkmn.id, []);
          }
          map.get(pkmn.id)!.push(move);
        }
      }
    }
    return map;
  }, [movesData, allPokemonIds]);

  // Enrich raw Pokemon with their moves
  const teamAWithMoves = useMemo<PokemonInput[]>(
    () =>
      teamA.rawPokemon.map((pkmn) => ({
        ...pkmn,
        moves: pokemonMovesMap.get(pkmn.id) ?? [],
      })),
    [teamA.rawPokemon, pokemonMovesMap],
  );

  const teamBWithMoves = useMemo<PokemonInput[]>(
    () =>
      teamB.rawPokemon.map((pkmn) => ({
        ...pkmn,
        moves: pokemonMovesMap.get(pkmn.id) ?? [],
      })),
    [teamB.rawPokemon, pokemonMovesMap],
  );

  const teamAName = useMemo(
    () => teams.find((t) => t.id === teamAId)?.name ?? 'Team A',
    [teams, teamAId],
  );
  const teamBName = useMemo(
    () => teams.find((t) => t.id === teamBId)?.name ?? 'Team B',
    [teams, teamBId],
  );

  // pokemonId → point value per side, shared by the Export action and Stat Table tab.
  const pointsByPokemonIdA = useMemo(
    () => pointMapForSide({ rosterData: teamA.rosterData, teamBuild: teamA.teamBuild }),
    [teamA.rosterData, teamA.teamBuild],
  );
  const pointsByPokemonIdB = useMemo(
    () => pointMapForSide({ rosterData: teamB.rosterData, teamBuild: teamB.teamBuild }),
    [teamB.rosterData, teamB.teamBuild],
  );

  // Which Pokemon count toward the Stat Table / Type Effectiveness totals rows.
  // Owned here so a selection survives tab switches (TabsContent unmounts).
  const selectionA = useTotalsSelection(teamA.rawPokemon, pointsByPokemonIdA);
  const selectionB = useTotalsSelection(teamB.rawPokemon, pointsByPokemonIdB);

  // Export sides for the "Export for AI" action (null until selected & non-empty).
  const exportSideA = useMemo<ExportSide | null>(() => {
    if (!teamAId || teamAWithMoves.length === 0) return null;
    return {
      label: teamAName,
      pointTotal: teamA.pointTotal,
      pokemon: teamAWithMoves,
      pointByPokemonId: pointsByPokemonIdA,
    };
  }, [teamAId, teamAName, teamA.pointTotal, pointsByPokemonIdA, teamAWithMoves]);

  const exportSideB = useMemo<ExportSide | null>(() => {
    if (!teamBId || teamBWithMoves.length === 0) return null;
    return {
      label: teamBName,
      pointTotal: teamB.pointTotal,
      pokemon: teamBWithMoves,
      pointByPokemonId: pointsByPokemonIdB,
    };
  }, [teamBId, teamBName, teamB.pointTotal, pointsByPokemonIdB, teamBWithMoves]);

  // Stat Table sort state — shared across both side columns.
  const [statSortBy, setStatSortBy] = useState<StatSortColumn>('pointValue');
  const [statSortOrder, setStatSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const handleStatSort = useCallback(
    (column: StatSortColumn) => {
      if (column === statSortBy) {
        setStatSortOrder((o) => (o === 'ASC' ? 'DESC' : 'ASC'));
      } else {
        setStatSortBy(column);
        setStatSortOrder('DESC');
      }
    },
    [statSortBy],
  );

  const statTableA = useMemo(
    () => sortStatTablePokemon(teamA.rawPokemon, pointsByPokemonIdA, statSortBy, statSortOrder),
    [teamA.rawPokemon, pointsByPokemonIdA, statSortBy, statSortOrder],
  );
  const statTableB = useMemo(
    () => sortStatTablePokemon(teamB.rawPokemon, pointsByPokemonIdB, statSortBy, statSortOrder),
    [teamB.rawPokemon, pointsByPokemonIdB, statSortBy, statSortOrder],
  );

  // Map pokemonId → seasonPokemonId from both teams' rosters
  const pokemonToSeasonPokemonMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const roster of [teamA.rosterData, teamB.rosterData]) {
      if (!roster) continue;
      for (const spt of roster.data) {
        const pkmn = spt.seasonPokemon?.pokemon;
        const spId = spt.seasonPokemon?.id;
        if (pkmn && spId) map.set(pkmn.id, spId);
      }
    }
    return map;
  }, [teamA.rosterData, teamB.rosterData]);

  const handleSpriteClick = useCallback(
    (pokemonId: number) => {
      const seasonPokemonId = pokemonToSeasonPokemonMap.get(pokemonId);
      openModal(pokemonId, seasonPokemonId);
    },
    [pokemonToSeasonPokemonMap, openModal],
  );

  // Speed calculator lives at page level: it needs both rosters, and keeping it
  // outside the Tabs preserves a comparison setup across tab switches.
  const speedCalc = useSpeedCalculatorRequest();
  const calcSideA = useMemo<SpeedCalculatorSide | null>(
    () =>
      teamAId
        ? {
            label: teamAName,
            pokemon: teamA.speedTierPokemon,
            pointByPokemonId: pointsByPokemonIdA,
          }
        : null,
    [teamAId, teamAName, teamA.speedTierPokemon, pointsByPokemonIdA],
  );
  const calcSideB = useMemo<SpeedCalculatorSide | null>(
    () =>
      teamBId
        ? {
            label: teamBName,
            pokemon: teamB.speedTierPokemon,
            pointByPokemonId: pointsByPokemonIdB,
          }
        : null,
    [teamBId, teamBName, teamB.speedTierPokemon, pointsByPokemonIdB],
  );

  return (
    <div className="mx-auto max-w-7xl p-4">
      <h1 className="mb-4 text-2xl font-semibold">Team Matchup</h1>

      {seasonError && <ErrorAlert message={seasonError} />}

      {seasonLoading && (
        <div className="flex items-center justify-center py-10">
          <Spinner size={32} />
        </div>
      )}

      {season && (
        <div className="space-y-4">
          {/* Team selectors */}
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-64">
              <label className="mb-1 block text-sm font-medium text-muted-foreground">Team A</label>
              <Select
                value={teamAId?.toString() ?? ''}
                onChange={(e) => {
                  const newId = e.target.value || null;
                  updateSearchParams({ teamAId: newId });
                }}
              >
                <option value="">Select a team...</option>
                <TeamSelectorOptions groups={teamGroups} />
              </Select>
            </div>
            <div className="w-64">
              <label className="mb-1 block text-sm font-medium text-muted-foreground">Team B</label>
              <Select
                value={teamBId?.toString() ?? ''}
                onChange={(e) => {
                  const newId = e.target.value || null;
                  updateSearchParams({ teamBId: newId });
                }}
              >
                <option value="">Select a team...</option>
                <TeamSelectorOptions groups={teamGroups} />
              </Select>
            </div>
            <div className="ml-auto flex items-end">
              <ExportForAiButton
                sideA={exportSideA}
                sideB={exportSideB}
                context="matchup"
                generationName={season?.generation?.name}
              />
            </div>
          </div>

          {/* Tabs */}
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              updateSearchParams({
                tab: value !== 'speed-tiers' ? value : null,
              });
            }}
          >
            <TabsList>
              <TabsTrigger value="speed-tiers">Speed Tiers</TabsTrigger>
              <TabsTrigger value="stat-table">Stat Table</TabsTrigger>
              <TabsTrigger value="team-info">Team Info</TabsTrigger>
              <TabsTrigger value="type-effectiveness">Type Effectiveness</TabsTrigger>
              <TabsTrigger value="special-moves">Special Moves</TabsTrigger>
              <TabsTrigger value="coverage-moves">Coverage Moves</TabsTrigger>
            </TabsList>

            {/* Speed Tiers tab */}
            <TabsContent value="speed-tiers">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view speed tiers." />
                  ) : (
                    <div className="flex gap-8">
                      {teamAId && (
                        <SpeedTierColumn
                          teamName={teamAName}
                          pokemon={teamA.speedTierPokemon}
                          loading={teamA.rosterLoading}
                          error={teamA.rosterError}
                          onSpriteClick={handleSpriteClick}
                          onOpenCalculator={(pokemonId) => speedCalc.open('a', pokemonId)}
                          teraCaptains={teraCaptainsA}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                      {teamBId && (
                        <SpeedTierColumn
                          teamName={teamBName}
                          pokemon={teamB.speedTierPokemon}
                          loading={teamB.rosterLoading}
                          error={teamB.rosterError}
                          onSpriteClick={handleSpriteClick}
                          onOpenCalculator={(pokemonId) => speedCalc.open('b', pokemonId)}
                          teraCaptains={teraCaptainsB}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Stat Table tab */}
            <TabsContent value="stat-table">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view base stats." />
                  ) : (
                    <div className="flex gap-8">
                      {teamAId && (
                        <StatTableColumn
                          teamName={teamAName}
                          pokemon={statTableA}
                          sortBy={statSortBy}
                          sortOrder={statSortOrder}
                          onSort={handleStatSort}
                          loading={teamA.rosterLoading}
                          error={teamA.rosterError}
                          onSpriteClick={handleSpriteClick}
                          selectedIds={selectionA.selectedIds}
                          onToggleSelected={selectionA.toggleSelected}
                          onResetSelection={selectionA.resetSelection}
                          isDefaultSelection={selectionA.isDefaultSelection}
                          teraCaptains={teraCaptainsA}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                      {teamBId && (
                        <StatTableColumn
                          teamName={teamBName}
                          pokemon={statTableB}
                          sortBy={statSortBy}
                          sortOrder={statSortOrder}
                          onSort={handleStatSort}
                          loading={teamB.rosterLoading}
                          error={teamB.rosterError}
                          onSpriteClick={handleSpriteClick}
                          selectedIds={selectionB.selectedIds}
                          onToggleSelected={selectionB.toggleSelected}
                          onResetSelection={selectionB.resetSelection}
                          isDefaultSelection={selectionB.isDefaultSelection}
                          teraCaptains={teraCaptainsB}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Team Info tab */}
            <TabsContent value="team-info">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view team info." />
                  ) : (
                    <div className="flex gap-8">
                      {teamAId && (
                        <TeamInfoColumn
                          mode="team"
                          team={teamA.teamFull}
                          teamPokemon={teamA.rosterData?.data ?? []}
                          gameStats={teamA.gameStats}
                          seasonTeams={teams}
                          loading={teamA.fullLoading || teamA.statsLoading}
                          error={teamA.fullError || teamA.statsError}
                          onSpriteClick={handleSpriteClick}
                          teraCaptains={teraCaptainsA}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                      {teamBId && (
                        <TeamInfoColumn
                          mode="team"
                          team={teamB.teamFull}
                          teamPokemon={teamB.rosterData?.data ?? []}
                          gameStats={teamB.gameStats}
                          seasonTeams={teams}
                          loading={teamB.fullLoading || teamB.statsLoading}
                          error={teamB.fullError || teamB.statsError}
                          onSpriteClick={handleSpriteClick}
                          teraCaptains={teraCaptainsB}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Type Effectiveness tab */}
            <TabsContent value="type-effectiveness">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view type effectiveness." />
                  ) : (
                    <div className="flex gap-8">
                      {teamAId && (
                        <TypeEffectivenessColumn
                          teamName={teamAName}
                          pokemon={teamA.typeEffPokemon}
                          loading={teamA.rosterLoading}
                          error={teamA.rosterError}
                          onSpriteClick={handleSpriteClick}
                          selectedIds={selectionA.selectedIds}
                          onToggleSelected={selectionA.toggleSelected}
                          onResetSelection={selectionA.resetSelection}
                          isDefaultSelection={selectionA.isDefaultSelection}
                          teraCaptains={teraCaptainsA}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                      {teamBId && (
                        <TypeEffectivenessColumn
                          teamName={teamBName}
                          pokemon={teamB.typeEffPokemon}
                          loading={teamB.rosterLoading}
                          error={teamB.rosterError}
                          onSpriteClick={handleSpriteClick}
                          selectedIds={selectionB.selectedIds}
                          onToggleSelected={selectionB.toggleSelected}
                          onResetSelection={selectionB.resetSelection}
                          isDefaultSelection={selectionB.isDefaultSelection}
                          teraCaptains={teraCaptainsB}
                          bannedTeraTypes={bannedTeraTypes}
                        />
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Special Moves tab */}
            <TabsContent value="special-moves">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view special moves." />
                  ) : (
                    <SpecialMovesContent
                      teamAName={teamAName}
                      teamBName={teamBName}
                      teamAPokemon={teamAWithMoves}
                      teamBPokemon={teamBWithMoves}
                      teamASelected={teamAId !== null}
                      teamBSelected={teamBId !== null}
                      loading={teamA.rosterLoading || teamB.rosterLoading || movesLoading}
                      error={teamA.rosterError || teamB.rosterError || movesError}
                      onSpriteClick={handleSpriteClick}
                      tera={moveTera}
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Coverage Moves tab */}
            <TabsContent value="coverage-moves">
              <Card className="bg-card">
                <CardContent className="pt-6">
                  {!teamAId && !teamBId ? (
                    <NoTeamSelected message="Select at least one team to view coverage moves." />
                  ) : (
                    <CoverageMovesContent
                      teamAName={teamAName}
                      teamBName={teamBName}
                      teamAPokemon={teamAWithMoves}
                      teamBPokemon={teamBWithMoves}
                      teamASelected={teamAId !== null}
                      teamBSelected={teamBId !== null}
                      loading={teamA.rosterLoading || teamB.rosterLoading || movesLoading}
                      error={teamA.rosterError || teamB.rosterError || movesError}
                      onSpriteClick={handleSpriteClick}
                      tera={moveTera}
                    />
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}

      <SpeedCalculatorModal
        request={speedCalc.request}
        onOpenChange={speedCalc.setOpen}
        sideA={calcSideA}
        sideB={calcSideB}
      />

      <PokemonModal
        pokemonId={modalPokemonId}
        open={modalOpen}
        onOpenChange={onOpenChange}
        seasonPokemonId={modalSeasonPokemonId}
        leagueId={leagueId}
      />
    </div>
  );
}

export default function TeamMatchupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-10">
          <Spinner size={32} />
        </div>
      }
    >
      <TeamMatchupContent />
    </Suspense>
  );
}
