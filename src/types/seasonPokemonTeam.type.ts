import { BaseInput, BaseOutput } from './base.type';
import { PokemonTypeInput } from './pokemonType.type';
import { SeasonPokemonInput } from './seasonPokemon.type';
import { TeamInput } from './team.type';

export interface SeasonPokemonTeamInput extends BaseInput {
  seasonPokemonId: number;
  teamId: number;
  isTeraCaptain?: boolean;
  teraTypes?: PokemonTypeInput[];
  seasonPokemon?: SeasonPokemonInput;
  team?: TeamInput;
}

export interface SeasonPokemonTeamOutput extends BaseOutput {
  seasonPokemonId: number;
  teamId: number;
  isActive?: boolean;
  isTeraCaptain?: boolean;
  teraTypeIds?: number[];
}
