import { Badge } from '@/components';
import type { PlayerPreviewDto } from '@/types';
import { PlayerResolution } from '@/types';

// One label map for every place a resolved player is shown (full-set preview and
// the manual-entry mapping rows).
const RESOLUTION_LABELS: Record<PlayerResolution, string> = {
  [PlayerResolution.OWNER_USERNAME]: 'Owner username',
  [PlayerResolution.TEAM_USERNAME]: 'Team username',
  [PlayerResolution.ROSTER]: 'Matched by roster',
  [PlayerResolution.OVERRIDE]: 'Manual pick',
};

/** How the backend tied this player to a team; renders nothing while unresolved. */
export function PlayerResolutionBadge({ player }: { player: PlayerPreviewDto }) {
  if (!player.resolvedBy) return null;
  return <Badge variant="secondary">{RESOLUTION_LABELS[player.resolvedBy]}</Badge>;
}

/**
 * What submit will do with a manual-entry row's proposed username:
 * - 'save': it will be saved (every parsed game agrees on it).
 * - 'conflicting': other games proposed a different name for this team, so none is saved.
 * - 'stale': the row's link changed after parsing, so this row is ignored until re-parsed.
 */
export type LearnUsernameStatus = 'save' | 'conflicting' | 'stale';

/** The replay name that will be saved onto the team when the result is submitted. */
export function LearnUsernameNote({
  player,
  status = 'save',
}: {
  player: PlayerPreviewDto;
  status?: LearnUsernameStatus;
}) {
  if (!player.learnUsername || !player.teamName) return null;
  if (status === 'stale') {
    return (
      <p className="text-xs text-warning">
        Replay link changed — Fetch &amp; Parse again to save &quot;{player.learnUsername}&quot; as{' '}
        {player.teamName}&apos;s Showdown username.
      </p>
    );
  }
  if (status === 'conflicting') {
    return (
      <p className="text-xs text-warning">
        Different Showdown names across games for {player.teamName} — not saving any. Set it on the
        team page.
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground">
      Will save &quot;{player.learnUsername}&quot; as {player.teamName}&apos;s Showdown username.
    </p>
  );
}
