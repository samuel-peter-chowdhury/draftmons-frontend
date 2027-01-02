import { BaseInput, BaseOutput } from './base.type';
import { LeagueUserInput } from './leagueUser.type';
import { TeamInput } from './team.type';

export interface UserInput extends BaseInput {
  firstName: string;
  lastName: string;
  email: string | null;
  isAdmin: boolean;
  googleId: string;
  discordId: string | null;
  hasDiscordLinked: boolean;
  hasGoogleLinked: boolean;
  showdownUsername: string;
  discordUsername: string;
  timezone: string;
  avatarUrl?: string | null;
  leagueUsers?: LeagueUserInput[];
  teams?: TeamInput[];
}

export interface UserOutput extends BaseOutput {
  firstName?: string;
  lastName?: string;
  email?: string | null;
  isAdmin: boolean;
  googleId?: string;
  discordId?: string | null;
  hasDiscordLinked?: boolean;
  hasGoogleLinked?: boolean;
  showdownUsername?: string;
  discordUsername?: string;
  timezone?: string;
  avatarUrl?: string | null;
}
