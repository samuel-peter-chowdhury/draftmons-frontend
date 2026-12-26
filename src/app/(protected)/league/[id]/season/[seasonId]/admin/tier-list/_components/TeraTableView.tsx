'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import {
  Card,
  CardContent,
  Checkbox,
  ErrorAlert,
  Input,
  Label,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TypeBadge,
} from '@/components';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { useMutation } from '@/hooks';
import { LeagueApi } from '@/lib/api';
import { getCaptainPrice, getForcedTeraTypeName, resolveTeraEligibility } from '@/lib/tera';
import {
  TeraEligibility,
  type PaginatedResponse,
  type SeasonInput,
  type SeasonPokemonInput,
  type SeasonPokemonOutput,
} from '@/types';

type TeraPatch = Pick<SeasonPokemonOutput, 'teraEligibility' | 'teraPointValue'>;

interface TeraTableViewProps {
  leagueId: number;
  season: SeasonInput;
  spData: PaginatedResponse<SeasonPokemonInput>;
  setSpData: (
    updater: (
      prev: PaginatedResponse<SeasonPokemonInput> | null,
    ) => PaginatedResponse<SeasonPokemonInput> | null,
  ) => void;
}

/**
 * Tera tab of the admin tier list: per-pokemon eligibility override and custom
 * captain price over the already-loaded season pokemon (incl. Unassigned).
 * Edits save immediately with an optimistic update that reverts on failure,
 * like the board's tier drag.
 */
export function TeraTableView({ leagueId, season, spData, setSpData }: TeraTableViewProps) {
  const [search, setSearch] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const teraMutation = useMutation(({ spId, data }: { spId: number; data: TeraPatch }) =>
    LeagueApi.updateSeasonPokemon(leagueId, spId, data),
  );

  const patchRow = useCallback(
    (spId: number, patch: TeraPatch) =>
      setSpData((prev) =>
        prev
          ? {
              ...prev,
              data: prev.data.map((item) => (item.id === spId ? { ...item, ...patch } : item)),
            }
          : prev,
      ),
    [setSpData],
  );

  const save = useCallback(
    async (sp: SeasonPokemonInput, patch: TeraPatch) => {
      const previous: TeraPatch = {
        teraEligibility: sp.teraEligibility,
        teraPointValue: sp.teraPointValue ?? null,
      };
      patchRow(sp.id, patch);
      try {
        await teraMutation.mutate({ spId: sp.id, data: patch });
      } catch {
        patchRow(sp.id, previous);
      }
    },
    [patchRow, teraMutation],
  );

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return spData.data
      .filter((sp) => !!sp.pokemon)
      .filter((sp) => !term || sp.pokemon!.name.toLowerCase().includes(term))
      .filter((sp) => !eligibleOnly || resolveTeraEligibility(season, sp))
      .sort(
        (a, b) =>
          (b.pointValue ?? 0) - (a.pointValue ?? 0) ||
          a.pokemon!.name.localeCompare(b.pokemon!.name),
      );
  }, [spData, search, eligibleOnly, season]);

  return (
    <div className="space-y-3">
      {teraMutation.error && <ErrorAlert message={teraMutation.error} />}

      <div className="flex flex-wrap items-center gap-4">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pokemon…"
          className="h-8 w-56"
          aria-label="Search pokemon"
        />
        <div className="flex items-center gap-2">
          <Checkbox
            id="tera-eligible-only"
            checked={eligibleOnly}
            onCheckedChange={(checked) => setEligibleOnly(checked === true)}
          />
          <Label htmlFor="tera-eligible-only" className="text-sm">
            Eligible only
          </Label>
        </div>
        <span className="text-xs text-muted-foreground">{rows.length} pokemon</span>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="max-h-[calc(100vh-260px)] overflow-auto">
            <Table className="[&_td]:p-2 [&_th]:h-8 [&_th]:px-2 [&_th]:py-1">
              <TableHeader>
                <TableRow>
                  <TableHead>Pokemon</TableHead>
                  <TableHead className="text-right">Base pts</TableHead>
                  <TableHead>Eligibility override</TableHead>
                  <TableHead className="text-center">Resolved</TableHead>
                  <TableHead>Custom tera price</TableHead>
                  <TableHead className="text-right">Captain price</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((sp) => (
                  <TeraRow key={sp.id} sp={sp} season={season} onSave={save} />
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface TeraRowProps {
  sp: SeasonPokemonInput;
  season: SeasonInput;
  onSave: (sp: SeasonPokemonInput, patch: TeraPatch) => void;
}

function TeraRow({ sp, season, onSave }: TeraRowProps) {
  const pokemon = sp.pokemon!;
  const eligible = resolveTeraEligibility(season, sp);
  const forcedTypeName = getForcedTeraTypeName(pokemon.name);
  const formulaPrice = getCaptainPrice(season, { ...sp, teraPointValue: null });
  const captainPrice = getCaptainPrice(season, sp);

  // Local draft so typing doesn't save on every keystroke; committed on blur / Enter.
  const stored = sp.teraPointValue == null ? '' : String(sp.teraPointValue);
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);

  const commitPrice = () => {
    const trimmed = draft.trim();
    if (trimmed === stored) return;
    if (trimmed === '') {
      onSave(sp, { teraPointValue: null });
      return;
    }
    const value = Number(trimmed);
    if (!Number.isInteger(value) || value < 0) {
      setDraft(stored);
      return;
    }
    onSave(sp, { teraPointValue: value });
  };

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <PokemonSprite
            pokemonId={pokemon.id}
            spriteUrl={pokemon.spritePngUrl}
            name={pokemon.name}
            className="h-8 w-8 shrink-0 object-contain"
            disableClick
          />
          <span className="text-sm capitalize">{pokemon.name}</span>
          {forcedTypeName && (
            <span title={`Always teras into ${forcedTypeName}`}>
              <TypeBadge type={forcedTeraTypeBadge(forcedTypeName)} size="sm" />
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{sp.pointValue ?? 0}</TableCell>
      <TableCell>
        <Select
          value={sp.teraEligibility ?? TeraEligibility.DEFAULT}
          onChange={(e) =>
            onSave(sp, { teraEligibility: e.target.value as TeraEligibility })
          }
          className="h-8 w-32 py-0 text-xs"
          aria-label={`Tera eligibility override for ${pokemon.name}`}
        >
          <option value={TeraEligibility.DEFAULT}>Default</option>
          <option value={TeraEligibility.ALLOWED}>Allowed</option>
          <option value={TeraEligibility.BANNED}>Banned</option>
        </Select>
      </TableCell>
      <TableCell className="text-center">
        {eligible ? (
          <Check className="mx-auto h-4 w-4 text-success" aria-label="Eligible" />
        ) : (
          <Minus className="mx-auto h-4 w-4 text-muted-foreground" aria-label="Not eligible" />
        )}
      </TableCell>
      <TableCell>
        <Input
          type="number"
          min="0"
          step="1"
          value={draft}
          placeholder={String(formulaPrice)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitPrice}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          className="h-8 w-24 text-xs"
          aria-label={`Custom tera price for ${pokemon.name}`}
        />
      </TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{captainPrice}</TableCell>
    </TableRow>
  );
}

/** Colours for the forced tera types shown in the Pokemon column. */
const FORCED_TYPE_COLORS: Record<string, string> = {
  Grass: '#7ac74c',
  Water: '#6390f0',
  Fire: '#ee8130',
  Rock: '#b6a136',
};

const forcedTeraTypeBadge = (name: string) => ({ name, color: FORCED_TYPE_COLORS[name] });
