'use client';

import { useState, useMemo } from 'react';
import { Badge, Button } from '@/components';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type {
  MatchPreviewDto,
  SeasonPokemonInput,
  PreviewErrorDto,
  PlayerPreviewDto,
  TeamCandidate,
} from '@/types';
import { PlayerResolution, PreviewErrorCode } from '@/types';
import { GamePreviewCard } from './GamePreviewCard';
import { LearnUsernameNote, PlayerResolutionBadge } from './PlayerResolutionInfo';

interface Team {
  teamId: number;
  teamName: string;
}

interface MatchPreviewPanelProps {
  preview: MatchPreviewDto;
  seasonPool: SeasonPokemonInput[];
  teams: Team[];
  disabled?: boolean;
  onOverrideTeam: (playerIndex: number, teamId: number) => void;
  onOverrideMatch: (matchId: number) => void;
  onOverrideGame: (
    gameIndex: number,
    field: 'winnerTeamId' | 'loserTeamId' | 'differential',
    value: number,
  ) => void;
  onOverridePokemon: (
    gameIndex: number,
    statIndex: number,
    seasonPokemonId: number,
  ) => void;
  onOverrideStat: (
    gameIndex: number,
    statIndex: number,
    field: 'directKills' | 'indirectKills' | 'deaths',
    value: number,
  ) => void;
}

// Inline combobox for match/player candidate selection
function CandidateCombobox({
  placeholder,
  emptyText,
  items,
  disabled,
  onSelect,
}: {
  placeholder: string;
  emptyText: string;
  items: { value: number; label: string }[];
  disabled?: boolean;
  onSelect: (value: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = search
    ? items.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()))
    : items;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5" disabled={disabled}>
          {placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start" sideOffset={4}>
        <Command shouldFilter={false} loop>
          <CommandInput
            placeholder={placeholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {filtered.map((item) => (
                <CommandItem
                  key={item.value}
                  value={String(item.value)}
                  onSelect={() => {
                    onSelect(item.value);
                    setOpen(false);
                    setSearch('');
                  }}
                >
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// PlayerSlot: a named sub-component to avoid hook-in-loop
function PlayerSlot({
  player,
  playerIndex,
  unresolvedError,
  disabled,
  onOverrideTeam,
}: {
  player: PlayerPreviewDto;
  playerIndex: number;
  unresolvedError: PreviewErrorDto | undefined;
  disabled?: boolean;
  onOverrideTeam: (playerIndex: number, teamId: number) => void;
}) {
  const displayName = player.userDisplayName ?? player.rawShowdownName;

  const toItems = (candidates: TeamCandidate[]) =>
    candidates.map((c) => ({
      value: c.teamId,
      label: c.userDisplayName
        ? `${c.teamName} — ${c.userDisplayName}`
        : `${c.teamName} — Unclaimed`,
    }));

  const teamCandidates = unresolvedError?.candidates
    ? toItems(unresolvedError.candidates as TeamCandidate[])
    : [];

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{displayName}</span>
        <PlayerResolutionBadge player={player} />
      </div>
      <LearnUsernameNote player={player} />
      {player.resolvedBy === PlayerResolution.ROSTER && (
        <div>
          <CandidateCombobox
            placeholder="Change team…"
            emptyText="No candidate teams."
            items={toItems(player.teamCandidates ?? [])}
            disabled={disabled}
            onSelect={(teamId) => onOverrideTeam(playerIndex, teamId)}
          />
        </div>
      )}
      {player.teamId === null && (
        <div className="flex items-center gap-2">
          <Badge variant="destructive">Team unresolved</Badge>
          <CandidateCombobox
            placeholder="Select team…"
            emptyText="No candidate teams."
            items={teamCandidates}
            disabled={disabled}
            onSelect={(teamId) => onOverrideTeam(playerIndex, teamId)}
          />
        </div>
      )}
    </div>
  );
}

export function MatchPreviewPanel({
  preview,
  seasonPool,
  teams,
  disabled,
  onOverrideTeam,
  onOverrideMatch,
  onOverrideGame,
  onOverridePokemon,
  onOverrideStat,
}: MatchPreviewPanelProps) {
  // Find error with MATCH_AMBIGUOUS code for candidate list
  const matchAmbiguousError = preview.errors.find(
    (e) => e.code === PreviewErrorCode.MATCH_AMBIGUOUS,
  );

  const matchCandidates = useMemo(() => {
    if (!matchAmbiguousError?.candidates) return [];
    return (
      matchAmbiguousError.candidates as {
        matchId: number;
        weekName: string | null;
        hasGames: boolean;
      }[]
    ).map((c) => ({
      value: c.matchId,
      label: c.weekName
        ? `${c.weekName}${c.hasGames ? ' (has games)' : ''}`
        : `Match #${c.matchId}${c.hasGames ? ' (has games)' : ''}`,
    }));
  }, [matchAmbiguousError]);

  // Build a map of player index → PLAYER_UNRESOLVED error
  const unresolvedPlayerErrors = useMemo(() => {
    const map: Record<number, PreviewErrorDto> = {};
    preview.errors.forEach((e) => {
      if (e.code === PreviewErrorCode.PLAYER_UNRESOLVED) {
        const match = e.field.match(/players\[(\d+)\]/);
        if (match) {
          map[Number(match[1])] = e;
        }
      }
    });
    return map;
  }, [preview.errors]);

  return (
    <div className="flex flex-col gap-6">
      {/* Match header */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">
          {preview.weekName ?? 'Week unknown'}
        </span>
        {preview.matchId === null && (
          <div className="flex items-center gap-2">
            <Badge variant="destructive">Match unresolved</Badge>
            <CandidateCombobox
              placeholder="Select match…"
              emptyText="No candidate matches."
              items={matchCandidates}
              disabled={disabled}
              onSelect={onOverrideMatch}
            />
          </div>
        )}
      </div>

      {/* Player row */}
      <div className="grid grid-cols-2 gap-4">
        {preview.players.map((player, i) => (
          <PlayerSlot
            key={i}
            player={player}
            playerIndex={i}
            unresolvedError={unresolvedPlayerErrors[i]}
            disabled={disabled}
            onOverrideTeam={onOverrideTeam}
          />
        ))}
      </div>

      {/* Game preview cards. While a team re-analysis is in flight its result will
          replace this preview wholesale, so lock every field (a native disabled
          fieldset reaches every input, select and button inside) — otherwise an
          edit made mid-request would be silently overwritten. */}
      <fieldset
        disabled={disabled}
        aria-busy={disabled}
        className={cn('flex min-w-0 flex-col gap-6', disabled && 'opacity-60')}
      >
        {preview.games.map((game, gameIndex) => (
          <GamePreviewCard
            key={game.gameNumber}
            game={game}
            teams={teams}
            seasonPool={seasonPool}
            onOverrideGame={(field, value) => onOverrideGame(gameIndex, field, value)}
            onOverridePokemon={(statIndex, seasonPokemonId) =>
              onOverridePokemon(gameIndex, statIndex, seasonPokemonId)
            }
            onOverrideStat={(statIndex, field, value) =>
              onOverrideStat(gameIndex, statIndex, field, value)
            }
          />
        ))}
      </fieldset>
    </div>
  );
}
