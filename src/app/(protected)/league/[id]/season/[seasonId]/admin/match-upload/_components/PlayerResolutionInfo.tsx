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

/** The replay name that will be saved onto the team when the result is submitted. */
export function LearnUsernameNote({ player }: { player: PlayerPreviewDto }) {
  if (!player.learnUsername || !player.teamName) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Will save &quot;{player.learnUsername}&quot; as {player.teamName}&apos;s Showdown username.
    </p>
  );
}
