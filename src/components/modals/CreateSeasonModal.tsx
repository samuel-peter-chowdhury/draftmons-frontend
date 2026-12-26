import { useState, useEffect } from 'react';
import { TypeBadge } from '@/components/pokemon/TypeBadge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Button,
  Checkbox,
  Input,
  Label,
  ErrorAlert,
  Spinner,
  Select,
} from '@/components';
import { useApiSWR, useMutation } from '@/hooks';
import { LeagueApi } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import { cn, formatGenerationName } from '@/lib/utils';
import { isTeraGeneration, sortTeraTypes } from '@/lib/tera';
import {
  TeraCostMode,
  TeraEligibilityMode,
  type SeasonInput,
  type SeasonOutput,
  type SeasonStatus,
  type GenerationOutput,
  type PaginatedResponse,
  type PokemonTypeInput,
} from '@/types';

type SeasonForm = Omit<SeasonOutput, 'rules'>;

/** Parses a number input where blank means "no value" (null). */
const parseNullableNumber = (raw: string): number | null => (raw.trim() === '' ? null : Number(raw));

interface CreateSeasonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leagueId: number;
  /** When provided, the modal operates in edit mode */
  season?: SeasonInput;
  onSuccess?: () => void;
}

export function CreateSeasonModal({
  open,
  onOpenChange,
  leagueId,
  season,
  onSuccess,
}: CreateSeasonModalProps) {
  const isEditMode = !!season;

  const { data: generationsResponse, loading: generationsLoading, error: generationsError } =
    useApiSWR<PaginatedResponse<GenerationOutput>>(open ? BASE_ENDPOINTS.GENERATION_BASE : null);

  const generations = generationsResponse?.data;

  // All 19 types (incl. tera-only Stellar) for the banned tera types grid.
  const { data: typesResponse } = useApiSWR<PaginatedResponse<PokemonTypeInput>>(
    open ? `${BASE_ENDPOINTS.POKEMON_TYPE_BASE}?includeTeraOnly=true&pageSize=100` : null,
  );
  const teraTypes = sortTeraTypes(typesResponse?.data ?? []);

  const getDefaultForm = (): SeasonForm => ({
    name: season?.name || '',
    status: season?.status || ('PRE_DRAFT' as SeasonStatus),
    pointLimit: season?.pointLimit ?? 100,
    maxPointValue: season?.maxPointValue ?? 20,
    numberOfGames: season?.numberOfGames ?? 3,
    numberOfWeeks: season?.numberOfWeeks ?? 10,
    minRosterSize: season?.minRosterSize ?? 10,
    maxRosterSize: season?.maxRosterSize ?? 12,
    allowMultiTeamPokemon: season?.allowMultiTeamPokemon ?? false,
    teraEnabled: season?.teraEnabled ?? false,
    teraEligibilityMode: season?.teraEligibilityMode ?? TeraEligibilityMode.OPEN,
    teraMaxPointValue: season?.teraMaxPointValue ?? null,
    teraMaxCaptains: season?.teraMaxCaptains ?? null,
    teraMaxTypesPerCaptain: season ? season.teraMaxTypesPerCaptain ?? null : 1,
    teraCostMode: season?.teraCostMode ?? TeraCostMode.NONE,
    teraCostValue: season?.teraCostValue ?? null,
    teraExtraTypeCost: season?.teraExtraTypeCost ?? 0,
    teraBannedTypeIds: season?.teraBannedTypes?.map((t) => t.id) ?? [],
    generationId: season?.generationId ?? 0,
    leagueId,
  });

  const [form, setForm] = useState<SeasonForm>(getDefaultForm());

  const selectedGeneration = generations?.find((g) => g.id === form.generationId);
  const showTera = isTeraGeneration(selectedGeneration?.name);
  const [numberOfGamesError, setNumberOfGamesError] = useState<string | null>(null);

  // Reset form when modal opens or season changes
  useEffect(() => {
    if (open) {
      setForm(getDefaultForm());
    }
  }, [open, season]);

  const createSeasonMutation = useMutation(
    (data: SeasonForm) => LeagueApi.createSeason(leagueId, data as SeasonOutput),
    {
      onSuccess: () => {
        setForm(getDefaultForm());
        onOpenChange(false);
        onSuccess?.();
      },
    },
  );

  const updateSeasonMutation = useMutation(
    (data: Partial<SeasonOutput>) => LeagueApi.updateSeason(leagueId, season!.id, data),
    {
      onSuccess: () => {
        onOpenChange(false);
        onSuccess?.();
      },
    },
  );

  const mutation = isEditMode ? updateSeasonMutation : createSeasonMutation;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditMode) {
      await updateSeasonMutation.mutate({
        name: form.name,
        status: form.status,
        pointLimit: form.pointLimit,
        maxPointValue: form.maxPointValue,
        numberOfGames: form.numberOfGames,
        numberOfWeeks: form.numberOfWeeks,
        minRosterSize: form.minRosterSize,
        maxRosterSize: form.maxRosterSize,
        allowMultiTeamPokemon: form.allowMultiTeamPokemon,
        teraEnabled: form.teraEnabled,
        teraEligibilityMode: form.teraEligibilityMode,
        teraMaxPointValue: form.teraMaxPointValue,
        teraMaxCaptains: form.teraMaxCaptains,
        teraMaxTypesPerCaptain: form.teraMaxTypesPerCaptain,
        teraCostMode: form.teraCostMode,
        teraCostValue: form.teraCostValue,
        teraExtraTypeCost: form.teraExtraTypeCost,
        teraBannedTypeIds: form.teraBannedTypeIds,
        generationId: form.generationId,
      });
    } else {
      await createSeasonMutation.mutate({ ...form, leagueId });
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!mutation.loading) {
      if (!newOpen) {
        setForm(getDefaultForm());
        mutation.reset();
      }
      onOpenChange(newOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Season' : 'Create Season'}</DialogTitle>
        </DialogHeader>

        {mutation.error && <ErrorAlert message={mutation.error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="season-name">Name</Label>
            <Input
              id="season-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              disabled={mutation.loading}
              placeholder="e.g., Season 1"
            />
          </div>

          <div>
            <Label htmlFor="season-generation">Generation</Label>
            {generationsLoading ? (
              <div className="flex h-10 items-center justify-center rounded-md border border-input bg-background">
                <Spinner size={16} />
              </div>
            ) : generationsError ? (
              <ErrorAlert message="Failed to load generations" />
            ) : (
              <Select
                id="season-generation"
                value={form.generationId}
                onChange={(e) => {
                  const generationId = Number(e.target.value);
                  const generation = generations?.find((g) => g.id === generationId);
                  // Tera is SV / Nat Dex only: switching away turns it off.
                  setForm((f) => ({
                    ...f,
                    generationId,
                    teraEnabled: isTeraGeneration(generation?.name) ? f.teraEnabled : false,
                  }));
                }}
                required
                disabled={mutation.loading || !generations || generations.length === 0}
              >
                <option value={0} disabled>
                  Select a generation
                </option>
                {generations?.map((generation) => (
                  <option key={generation.id} value={generation.id}>
                    {formatGenerationName(generation.name)}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div>
            <Label htmlFor="season-status">Status</Label>
            <Select
              id="season-status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as SeasonStatus }))}
              required
              disabled={mutation.loading || !isEditMode}
            >
              <option value="PRE_DRAFT">Pre-Draft</option>
              <option value="DRAFT">Draft</option>
              <option value="PRE_SEASON">Pre-Season</option>
              <option value="REGULAR_SEASON">Regular Season</option>
              <option value="POST_SEASON">Post-Season</option>
              <option value="PLAYOFFS">Playoffs</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="season-point-limit">Point Limit</Label>
            <Input
              id="season-point-limit"
              type="number"
              value={form.pointLimit}
              onChange={(e) => setForm((f) => ({ ...f, pointLimit: Number(e.target.value) }))}
              required
              disabled={mutation.loading}
              min="0"
            />
          </div>

          <div>
            <Label htmlFor="season-max-point">Max Point Value</Label>
            <Input
              id="season-max-point"
              type="number"
              value={form.maxPointValue}
              onChange={(e) => setForm((f) => ({ ...f, maxPointValue: Number(e.target.value) }))}
              required
              disabled={mutation.loading}
              min="0"
            />
          </div>

          <div>
            <Label htmlFor="season-number-of-games">Best-of-X (Number of Games)</Label>
            <Input
              id="season-number-of-games"
              type="number"
              min="1"
              step="2"
              value={form.numberOfGames ?? 3}
              onChange={(e) => {
                const val = Number(e.target.value);
                setForm((f) => ({ ...f, numberOfGames: val }));
                setNumberOfGamesError(
                  val > 0 && val % 2 === 0
                    ? 'Must be a positive odd number (e.g. 1, 3, 5)'
                    : null,
                );
              }}
              required
              disabled={mutation.loading}
            />
            {numberOfGamesError && (
              <p className="mt-1 text-xs text-destructive">{numberOfGamesError}</p>
            )}
          </div>

          <div>
            <Label htmlFor="season-number-of-weeks">Number of Weeks</Label>
            <Input
              id="season-number-of-weeks"
              type="number"
              min="1"
              value={form.numberOfWeeks}
              onChange={(e) => setForm((f) => ({ ...f, numberOfWeeks: Number(e.target.value) }))}
              required
              disabled={mutation.loading}
            />
          </div>

          <div>
            <Label htmlFor="season-min-roster-size">Min Roster Size</Label>
            <Input
              id="season-min-roster-size"
              type="number"
              value={form.minRosterSize}
              onChange={(e) => setForm((f) => ({ ...f, minRosterSize: Number(e.target.value) }))}
              required
              disabled={mutation.loading}
              min="1"
            />
          </div>

          <div>
            <Label htmlFor="season-max-roster-size">Max Roster Size</Label>
            <Input
              id="season-max-roster-size"
              type="number"
              value={form.maxRosterSize}
              onChange={(e) => setForm((f) => ({ ...f, maxRosterSize: Number(e.target.value) }))}
              required
              disabled={mutation.loading}
              min="1"
            />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="season-allow-multi-team-pokemon"
              checked={form.allowMultiTeamPokemon}
              onCheckedChange={(checked) =>
                setForm((f) => ({ ...f, allowMultiTeamPokemon: checked === true }))
              }
              disabled={mutation.loading}
            />
            <Label htmlFor="season-allow-multi-team-pokemon" className="text-sm font-medium">
              Allow Multi-Team Pokémon
            </Label>
          </div>

          {showTera && (
            <TeraSettingsSection
              form={form}
              setForm={setForm}
              types={teraTypes}
              disabled={mutation.loading}
            />
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={mutation.loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.loading || !!numberOfGamesError}>
              {mutation.loading ? <Spinner size={18} /> : isEditMode ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface TeraSettingsSectionProps {
  form: SeasonForm;
  setForm: React.Dispatch<React.SetStateAction<SeasonForm>>;
  types: PokemonTypeInput[];
  disabled: boolean;
}

/** Terastallization (Tera Captain) rules, shown only for SV / Nat Dex seasons. */
function TeraSettingsSection({ form, setForm, types, disabled }: TeraSettingsSectionProps) {
  const banned = new Set(form.teraBannedTypeIds ?? []);

  const toggleBanned = (typeId: number) =>
    setForm((f) => {
      const current = new Set(f.teraBannedTypeIds ?? []);
      if (current.has(typeId)) current.delete(typeId);
      else current.add(typeId);
      return { ...f, teraBannedTypeIds: Array.from(current) };
    });

  return (
    <fieldset className="space-y-3 rounded-lg border border-border/[0.08] p-3">
      <legend className="px-1 text-sm font-semibold">Terastallization</legend>

      <div className="flex items-center gap-2">
        <Checkbox
          id="season-tera-enabled"
          checked={!!form.teraEnabled}
          onCheckedChange={(checked) => setForm((f) => ({ ...f, teraEnabled: checked === true }))}
          disabled={disabled}
        />
        <Label htmlFor="season-tera-enabled" className="text-sm font-medium">
          Enable Tera Captains
        </Label>
      </div>

      {form.teraEnabled && (
        <>
          <div>
            <Label htmlFor="season-tera-eligibility-mode">Eligibility</Label>
            <Select
              id="season-tera-eligibility-mode"
              value={form.teraEligibilityMode}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  teraEligibilityMode: e.target.value as TeraEligibilityMode,
                }))
              }
              disabled={disabled}
            >
              <option value={TeraEligibilityMode.OPEN}>Open (any pokemon)</option>
              <option value={TeraEligibilityMode.MAX_POINTS}>Max points</option>
              <option value={TeraEligibilityMode.CUSTOM_LIST}>Custom list</option>
            </Select>
          </div>

          {form.teraEligibilityMode === TeraEligibilityMode.MAX_POINTS && (
            <div>
              <Label htmlFor="season-tera-max-point-value">Max tier that may tera</Label>
              <Input
                id="season-tera-max-point-value"
                type="number"
                min="1"
                value={form.teraMaxPointValue ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, teraMaxPointValue: parseNullableNumber(e.target.value) }))
                }
                required
                disabled={disabled}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="season-tera-max-captains">Max captains per team</Label>
              <Input
                id="season-tera-max-captains"
                type="number"
                min="1"
                value={form.teraMaxCaptains ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, teraMaxCaptains: parseNullableNumber(e.target.value) }))
                }
                placeholder="Unlimited"
                disabled={disabled}
              />
            </div>
            <div>
              <Label htmlFor="season-tera-max-types">Max tera types per captain</Label>
              <Input
                id="season-tera-max-types"
                type="number"
                min="1"
                value={form.teraMaxTypesPerCaptain ?? ''}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    teraMaxTypesPerCaptain: parseNullableNumber(e.target.value),
                  }))
                }
                placeholder="Any"
                disabled={disabled}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="season-tera-cost-mode">Captain price</Label>
              <Select
                id="season-tera-cost-mode"
                value={form.teraCostMode}
                onChange={(e) =>
                  setForm((f) => ({ ...f, teraCostMode: e.target.value as TeraCostMode }))
                }
                disabled={disabled}
              >
                <option value={TeraCostMode.NONE}>Same as base</option>
                <option value={TeraCostMode.MULTIPLIER}>Multiplier</option>
                <option value={TeraCostMode.FLAT_ADD}>Flat add</option>
              </Select>
            </div>
            {form.teraCostMode !== TeraCostMode.NONE && (
              <div>
                <Label htmlFor="season-tera-cost-value">
                  {form.teraCostMode === TeraCostMode.MULTIPLIER ? 'Multiplier' : 'Points added'}
                </Label>
                <Input
                  id="season-tera-cost-value"
                  type="number"
                  min="0"
                  step={form.teraCostMode === TeraCostMode.MULTIPLIER ? '0.05' : '1'}
                  value={form.teraCostValue ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, teraCostValue: parseNullableNumber(e.target.value) }))
                  }
                  required
                  disabled={disabled}
                />
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="season-tera-extra-type-cost">Extra cost per additional tera type</Label>
            <Input
              id="season-tera-extra-type-cost"
              type="number"
              min="0"
              value={form.teraExtraTypeCost ?? 0}
              onChange={(e) =>
                setForm((f) => ({ ...f, teraExtraTypeCost: Number(e.target.value) || 0 }))
              }
              disabled={disabled}
            />
          </div>

          <div>
            <Label>Banned tera types</Label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {types.map((type) => {
                const isBanned = banned.has(type.id);
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => toggleBanned(type.id)}
                    disabled={disabled}
                    aria-pressed={isBanned}
                    title={isBanned ? `${type.name}: banned (click to allow)` : `${type.name}: allowed (click to ban)`}
                    className={cn(
                      'rounded-full transition-all duration-200',
                      isBanned && 'opacity-35',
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
          </div>
        </>
      )}
    </fieldset>
  );
}
