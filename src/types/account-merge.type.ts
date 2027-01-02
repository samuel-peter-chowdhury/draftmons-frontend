import type { UserInput } from './user.type';

export type AuthProvider = 'google' | 'discord';

export type AccountMergeBlockerCode =
  | 'same_season_team'
  | 'duplicate_provider'
  | 'showdown_username_conflict';

/** GET /api/auth/merge — what merging the other account into yours would move. */
export interface AccountMergePreview {
  provider: AuthProvider;
  /** The Discord name, or the Google email. */
  providerUsername: string | null;
  source: {
    id: number;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    discordUsername: string | null;
    showdownUsername: string | null;
    avatarUrl: string | null;
  };
  leagues: { leagueId: number; leagueName: string; isModerator: boolean }[];
  teams: {
    teamId: number;
    teamName: string;
    seasonId: number;
    seasonName: string;
    leagueName: string;
  }[];
  teamBuildCount: number;
  renamedBuilds: { from: string; to: string }[];
  blockers: { code: AccountMergeBlockerCode; message: string }[];
  canMerge: boolean;
  expiresAt: string;
}

/** POST /api/auth/merge */
export interface AccountMergeResult {
  message: string;
  user: UserInput;
}
