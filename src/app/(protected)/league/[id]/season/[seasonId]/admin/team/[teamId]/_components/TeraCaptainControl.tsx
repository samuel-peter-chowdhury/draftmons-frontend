'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Button,
  Checkbox,
  ErrorAlert,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Spinner,
  TeraTypeChips,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TypeBadge,
} from '@/components';
import { useMutation } from '@/hooks';
import { LeagueApi } from '@/lib/api';
import { getCaptainViolations, getForcedTeraTypeName, resolveTeraEligibility } from '@/lib/tera';
import { cn } from '@/lib/utils';
import type {
  PokemonTypeInput,
  SeasonInput,
  SeasonPokemonInput,
  SeasonPokemonTeamInput,
  SeasonPokemonTeamOutput,
} from '@/types';

interface TeraCaptainControlProps {
  leagueId: number;
  season: SeasonInput;
  sp: SeasonPokemonInput;
  /** This team's roster row for `sp`. */
  row: SeasonPokemonTeamInput;
  /** Every active roster row on the team (for the captain cap and violations). */
  teamRows: SeasonPokemonTeamInput[];
  /** All 19 types, in display order (Stellar last). */
  types: PokemonTypeInput[];
  onChanged: () => void;
}

/**
 * Tera Captain toggle + type picker for one admin roster row. Saves go
 * straight to PUT season-pokemon-team/:id; the server re-validates every
 * tera-changing write and its 400 message is shown inline.
 */
export function TeraCaptainControl({
  leagueId,
  season,
  sp,
  row,
  teamRows,
  types,
  onChanged,
}: TeraCaptainControlProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const mutation = useMutation(
    (data: Partial<SeasonPokemonTeamOutput>) =>
      LeagueApi.updateSeasonPokemonTeam(leagueId, row.id, data),
    {
      onSuccess: () => {
        setPickerOpen(false);
        onChanged();
      },
    },
  );

  const pokemonName = sp.pokemon?.name ?? '';
  const isCaptain = !!row.isTeraCaptain;
  const eligible = resolveTeraEligibility(season, sp);
  const captainCount = teamRows.filter((r) => r.isTeraCaptain && r.isActive !== false).length;
  const atCap = season.teraMaxCaptains != null && captainCount >= season.teraMaxCaptains;
  const forcedName = getForcedTeraTypeName(pokemonName);
  const forcedType = forcedName
    ? types.find((t) => t.name.toLowerCase() === forcedName.toLowerCase())
    : undefined;
  const bannedIds = new Set((season.teraBannedTypes ?? []).map((t) => t.id));
  const maxTypes = season.teraMaxTypesPerCaptain;
  const violations = getCaptainViolations(season, sp, row, teamRows);

  // A captain can always be switched off ("allow, flag"); a non-captain only
  // when it's eligible and the team is under the cap.
  const disabledReason = isCaptain
    ? null
    : !eligible
      ? 'Not tera-eligible'
      : atCap
        ? 'Captain limit reached'
        : null;

  const openPicker = () => {
    setSelected(isCaptain ? (row.teraTypes ?? []).map((t) => t.id) : []);
    mutation.reset();
    setPickerOpen(true);
  };

  const handleToggle = (checked: boolean) => {
    if (checked) {
      if (forcedType) {
        // Forced-type pokemon skip the picker.
        mutation.mutate({ isTeraCaptain: true, teraTypeIds: [forcedType.id] }).catch(() => {});
      } else {
        openPicker();
      }
      return;
    }
    if (!isCaptain) {
      // Unticking a pending (unsaved) captain just discards the picker.
      setPickerOpen(false);
      return;
    }
    mutation.mutate({ isTeraCaptain: false }).catch(() => {});
  };

  const toggleType = (typeId: number) => {
    setSelected((current) => {
      if (current.includes(typeId)) return current.filter((id) => id !== typeId);
      if (maxTypes === 1) return [typeId];
      if (maxTypes != null && current.length >= maxTypes) return current;
      return [...current, typeId];
    });
  };

  const handlePickerOpenChange = (open: boolean) => {
    if (open) {
      openPicker();
    } else {
      // Closing without saving discards the selection (and, for a row that
      // wasn't a captain yet, leaves the switch off with no request).
      setPickerOpen(false);
    }
  };

  const checkboxId = `tera-captain-${row.id}`;
  const checkbox = (
    <Checkbox
      id={checkboxId}
      checked={isCaptain || pickerOpen}
      onCheckedChange={(checked) => handleToggle(checked === true)}
      // A forced-type pokemon waits for the type list, so it never opens the free picker.
      disabled={!!disabledReason || mutation.loading || (!isCaptain && !!forcedName && !forcedType)}
      aria-label={`Tera Captain: ${pokemonName}`}
    />
  );

  return (
    <div className="flex w-full flex-col items-center gap-1">
      <div className="flex items-center gap-1.5">
        {disabledReason ? (
          <Tooltip>
            <TooltipTrigger asChild>
              {/* Disabled controls swallow pointer events; the span carries the tooltip. */}
              <span className="inline-flex">{checkbox}</span>
            </TooltipTrigger>
            <TooltipContent>{disabledReason}</TooltipContent>
          </Tooltip>
        ) : (
          checkbox
        )}
        <label htmlFor={checkboxId} className="text-[11px] text-muted-foreground">
          Tera Captain
        </label>
        {mutation.loading && <Spinner size={12} />}
        {violations.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className="inline-flex text-amber-400"
                aria-label={`Tera rule issues: ${violations.join(' ')}`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-60">
              <ul className="list-disc space-y-0.5 pl-4 text-xs">
                {violations.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <Popover open={pickerOpen} onOpenChange={handlePickerOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'min-h-4 rounded-md',
              !isCaptain && 'pointer-events-none',
              isCaptain && 'hover:opacity-80',
            )}
            aria-label={isCaptain ? `Edit tera types for ${pokemonName}` : undefined}
            tabIndex={isCaptain ? 0 : -1}
          >
            {isCaptain && <TeraTypeChips types={row.teraTypes} className="justify-center" />}
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="w-72 space-y-3 p-3"
          // The checkbox sits outside the popover: without this, pressing it
          // dismisses the picker first and the click then re-ticks and reopens it.
          onInteractOutside={(e) => {
            if (e.target instanceof Element && e.target.closest(`#${checkboxId}`)) {
              e.preventDefault();
            }
          }}
        >
          <div className="text-sm font-semibold capitalize">Tera types — {pokemonName}</div>
          {forcedType ? (
            <p className="text-xs text-muted-foreground">
              {pokemonName} always teras into {forcedType.name}.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {maxTypes == null
                ? 'Pick any number of types.'
                : `Pick up to ${maxTypes} type${maxTypes === 1 ? '' : 's'}.`}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {types.map((type) => {
              const isSelected = forcedType
                ? type.id === forcedType.id
                : selected.includes(type.id);
              const isBanned = bannedIds.has(type.id);
              // Banned types can't be newly picked, but a held one can be deselected.
              const locked =
                !!forcedType ||
                (isBanned && !isSelected) ||
                (!isSelected && maxTypes != null && maxTypes > 1 && selected.length >= maxTypes);
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => toggleType(type.id)}
                  disabled={locked}
                  aria-pressed={isSelected}
                  title={isBanned ? `${type.name} is banned this season` : type.name}
                  className={cn(
                    'rounded-full ring-offset-background transition-all duration-200',
                    isSelected ? 'ring-2 ring-primary ring-offset-1' : 'opacity-60',
                    locked && !isSelected && 'cursor-not-allowed opacity-25',
                  )}
                >
                  <TypeBadge
                    type={type}
                    size="sm"
                    className={isBanned ? 'line-through' : undefined}
                  />
                </button>
              );
            })}
          </div>
          {mutation.error && <ErrorAlert title="Tera Captain not saved" message={mutation.error} />}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPickerOpen(false)}
              disabled={mutation.loading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={mutation.loading || (!forcedType && selected.length === 0)}
              onClick={() =>
                mutation
                  .mutate({
                    isTeraCaptain: true,
                    teraTypeIds: forcedType ? [forcedType.id] : selected,
                  })
                  .catch(() => {})
              }
            >
              {mutation.loading ? <Spinner size={14} /> : 'Save'}
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {mutation.error && !pickerOpen && (
        <div className="w-full text-xs">
          <ErrorAlert title="Tera Captain not saved" message={mutation.error} />
        </div>
      )}
    </div>
  );
}
