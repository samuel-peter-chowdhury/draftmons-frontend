import type { LearnedUsernameInput, PlayerPreviewDto } from '@/types';

/** Showdown's own name identity: case, spaces and punctuation don't count. */
function showdownId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export interface LearnedUsernamePlan {
  /** One entry per team whose games all agree on a single name — sent on submit. */
  learned: LearnedUsernameInput[];
  /** Teams whose games proposed different names — nothing is saved for these. */
  conflictingTeamIds: Set<number>;
}

/**
 * Decides which replay names a manual-entry submit saves as team Showdown
 * usernames. Each game row proposes names independently, so one team can be
 * offered two (e.g. the coach played game 2 on an alt). Guessing would pin the
 * wrong account as the team's identity for every later upload, so a team with
 * disagreeing names gets none — the moderator sets it on the team page instead.
 */
export function planLearnedUsernames(
  players: PlayerPreviewDto[],
  matchTeamIds: Set<number>,
): LearnedUsernamePlan {
  const byTeam = new Map<number, string[]>();
  for (const player of players) {
    if (!player.learnUsername || player.teamId === null) continue;
    if (!matchTeamIds.has(player.teamId)) continue;
    byTeam.set(player.teamId, [...(byTeam.get(player.teamId) ?? []), player.learnUsername]);
  }

  const learned: LearnedUsernameInput[] = [];
  const conflictingTeamIds = new Set<number>();
  byTeam.forEach((names, teamId) => {
    if (new Set(names.map(showdownId)).size > 1) conflictingTeamIds.add(teamId);
    else learned.push({ teamId, showdownUsername: names[0] });
  });
  return { learned, conflictingTeamIds };
}
