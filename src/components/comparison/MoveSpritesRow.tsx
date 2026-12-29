import { memo } from 'react';
import { PokemonSprite } from '@/components/pokemon/PokemonSprite';
import { TeraSpriteOverlay } from '@/components/pokemon/TeraSpriteOverlay';
import type { PokemonInput } from '@/types';
import type { TeraCaptainInfo } from './derive';

/** Both sides' tera captains plus season bans, for the sprite overlay. */
export interface MoveTeraOverlay {
  a?: Map<number, TeraCaptainInfo>;
  b?: Map<number, TeraCaptainInfo>;
  bannedTypes?: { name: string }[] | null;
}

export const MoveSpritesRow = memo(function MoveSpritesRow({
  teamAPokemon,
  teamBPokemon,
  teamASelected,
  teamBSelected,
  onSpriteClick,
  badge,
  tera,
}: {
  teamAPokemon: PokemonInput[];
  teamBPokemon: PokemonInput[];
  teamASelected: boolean;
  teamBSelected: boolean;
  onSpriteClick: (pokemonId: number) => void;
  badge: React.ReactNode;
  tera?: MoveTeraOverlay;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 rounded-md px-2 py-1 transition-colors hover:bg-secondary/30">
      {/* Team A sprites — right-aligned */}
      <div className="flex flex-wrap items-center justify-end gap-0.5">
        {teamASelected ? (
          teamAPokemon.length > 0 ? (
            teamAPokemon.map((pkmn) => (
              <TeraSpriteOverlay
                key={pkmn.id}
                teraTypes={tera?.a?.get(pkmn.id)?.teraTypes ?? null}
                bannedTypes={tera?.bannedTypes}
              >
                <PokemonSprite
                  pokemonId={pkmn.id}
                  spriteUrl={pkmn.spritePngUrl}
                  name={pkmn.name}
                  className="h-7 w-7 object-contain"
                  onClick={onSpriteClick}
                />
              </TeraSpriteOverlay>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">&mdash;</span>
          )
        ) : (
          <span />
        )}
      </div>

      {/* Center badge */}
      <div className="flex w-40 justify-center">{badge}</div>

      {/* Team B sprites — left-aligned */}
      <div className="flex flex-wrap items-center justify-start gap-0.5">
        {teamBSelected ? (
          teamBPokemon.length > 0 ? (
            teamBPokemon.map((pkmn) => (
              <TeraSpriteOverlay
                key={pkmn.id}
                teraTypes={tera?.b?.get(pkmn.id)?.teraTypes ?? null}
                bannedTypes={tera?.bannedTypes}
              >
                <PokemonSprite
                  pokemonId={pkmn.id}
                  spriteUrl={pkmn.spritePngUrl}
                  name={pkmn.name}
                  className="h-7 w-7 object-contain"
                  onClick={onSpriteClick}
                />
              </TeraSpriteOverlay>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">&mdash;</span>
          )
        ) : (
          <span />
        )}
      </div>
    </div>
  );
});
