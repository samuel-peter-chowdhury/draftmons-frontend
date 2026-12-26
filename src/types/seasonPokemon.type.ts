import { BaseInput, BaseOutput } from './base.type';
import { GameStatInput } from './gameStat.type';
import { PokemonInput } from './pokemon.type';
import { SeasonInput } from './season.type';
import { SeasonPokemonTeamInput } from './seasonPokemonTeam.type';

export enum TeraEligibility {
  DEFAULT = 'DEFAULT',
  ALLOWED = 'ALLOWED',
  BANNED = 'BANNED',
}

export interface SeasonPokemonInput extends BaseInput {
  seasonId: number;
  pokemonId: number;
  condition: string;
  pointValue: number;
  teraEligibility?: TeraEligibility;
  teraPointValue?: number | null;
  season?: SeasonInput;
  pokemon?: PokemonInput;
  seasonPokemonTeams?: SeasonPokemonTeamInput[];
  gameStats?: GameStatInput[];
}

export interface SeasonPokemonOutput extends BaseOutput {
  seasonId: number;
  pokemonId: number;
  condition?: string;
  pointValue?: number;
  teraEligibility?: TeraEligibility;
  teraPointValue?: number | null;
}
