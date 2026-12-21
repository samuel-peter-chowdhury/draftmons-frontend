import type { PlayerPreviewDto } from '@/types';
import { planLearnedUsernames } from './learned-usernames';

const player = (teamId: number | null, learnUsername: string | null): PlayerPreviewDto => ({
  rawShowdownName: learnUsername ?? 'someone',
  userId: null,
  userDisplayName: null,
  teamId,
  teamName: teamId !== null ? `Team ${teamId}` : null,
  resolvedBy: null,
  learnUsername,
  teamCandidates: null,
});

const MATCH = new Set([1, 2]);

describe('planLearnedUsernames', () => {
  it('saves one name per team when every game agrees', () => {
    const plan = planLearnedUsernames(
      [player(1, 'AshK'), player(1, 'AshK'), player(2, 'Misty')],
      MATCH,
    );

    expect(plan.learned).toEqual([
      { teamId: 1, showdownUsername: 'AshK' },
      { teamId: 2, showdownUsername: 'Misty' },
    ]);
    expect(plan.conflictingTeamIds.size).toBe(0);
  });

  it('treats names that differ only in case, spaces or punctuation as the same', () => {
    const plan = planLearnedUsernames([player(1, 'Ash K'), player(1, 'ash_k')], MATCH);

    expect(plan.learned).toEqual([{ teamId: 1, showdownUsername: 'Ash K' }]);
  });

  it('saves nothing for a team whose games disagree, but still saves the other team', () => {
    const plan = planLearnedUsernames(
      [player(1, 'AshK'), player(1, 'AshK_alt'), player(2, 'Misty')],
      MATCH,
    );

    expect(plan.learned).toEqual([{ teamId: 2, showdownUsername: 'Misty' }]);
    expect([...plan.conflictingTeamIds]).toEqual([1]);
  });

  it('ignores unresolved players, players with nothing to learn, and teams outside the match', () => {
    const plan = planLearnedUsernames(
      [player(null, 'Ghost'), player(1, null), player(9, 'Outsider')],
      MATCH,
    );

    expect(plan.learned).toEqual([]);
    expect(plan.conflictingTeamIds.size).toBe(0);
  });
});
