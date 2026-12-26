import { BaseInput, BaseOutput } from './base.type';
import { GenerationInput } from './generation.type';
import { PokemonTypeInput } from './pokemonType.type';
import { LeagueInput } from './league.type';
import { SeasonPokemonInput } from './seasonPokemon.type';
import { TeamInput } from './team.type';
import { WeekInput } from './week.type';

export enum SeasonStatus {
  PRE_DRAFT = 'PRE_DRAFT',
  DRAFT = 'DRAFT',
  PRE_SEASON = 'PRE_SEASON',
  REGULAR_SEASON = 'REGULAR_SEASON',
  POST_SEASON = 'POST_SEASON',
  PLAYOFFS = 'PLAYOFFS',
}

export enum TeraEligibilityMode {
  OPEN = 'OPEN',
  MAX_POINTS = 'MAX_POINTS',
  CUSTOM_LIST = 'CUSTOM_LIST',
}

export enum TeraCostMode {
  NONE = 'NONE',
  MULTIPLIER = 'MULTIPLIER',
  FLAT_ADD = 'FLAT_ADD',
}

export interface SeasonInput extends BaseInput {
  name: string;
  status: SeasonStatus;
  rules?: string;
  pointLimit: number;
  maxPointValue: number;
  numberOfGames: number;
  numberOfWeeks: number;
  minRosterSize: number;
  maxRosterSize: number;
  allowMultiTeamPokemon: boolean;
  teraEnabled: boolean;
  teraEligibilityMode: TeraEligibilityMode;
  teraMaxPointValue: number | null;
  teraMaxCaptains: number | null;
  teraMaxTypesPerCaptain: number | null;
  teraCostMode: TeraCostMode;
  teraCostValue: number | null;
  teraExtraTypeCost: number;
  teraBannedTypes: PokemonTypeInput[];
  leagueId: number;
  generationId: number;
  league?: LeagueInput;
  generation?: GenerationInput;
  teams?: TeamInput[];
  weeks?: WeekInput[];
  seasonPokemon?: SeasonPokemonInput[];
}

export interface SeasonOutput extends BaseOutput {
  name: string;
  status: SeasonStatus;
  rules?: string;
  pointLimit: number;
  maxPointValue: number;
  numberOfGames?: number;
  numberOfWeeks: number;
  minRosterSize: number;
  maxRosterSize: number;
  allowMultiTeamPokemon: boolean;
  teraEnabled?: boolean;
  teraEligibilityMode?: TeraEligibilityMode;
  teraMaxPointValue?: number | null;
  teraMaxCaptains?: number | null;
  teraMaxTypesPerCaptain?: number | null;
  teraCostMode?: TeraCostMode;
  teraCostValue?: number | null;
  teraExtraTypeCost?: number;
  teraBannedTypeIds?: number[];
  leagueId: number;
  generationId: number;
}
