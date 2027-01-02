'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  ErrorAlert,
  Spinner,
} from '@/components';
import { addToast, useMutation } from '@/hooks';
import { AuthApi, type ApiError } from '@/lib/api';
import { formatUserDisplayName } from '@/lib/utils';
import type { AccountMergePreview, AccountMergeResult } from '@/types';

const EXPIRED_MESSAGE = 'Merge request expired, link again';
const PROVIDER_LABEL = { google: 'Google', discord: 'Discord' } as const;

interface MergeAccountsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful merge, to refresh the profile and the session user. */
  onMerged: () => void;
}

export function MergeAccountsDialog({ open, onOpenChange, onMerged }: MergeAccountsDialogProps) {
  const [preview, setPreview] = useState<AccountMergePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = useCallback(() => {
    setPreview(null);
    setError(null);
    onOpenChange(false);
  }, [onOpenChange]);

  /**
   * Loads the preview. A 404 means no pending merge: it expired, or (after a
   * stale-merge 409, `silent`) the server already cleared it.
   */
  const loadPreview = useCallback(
    async ({ silent404 = false }: { silent404?: boolean } = {}) => {
      setLoading(true);
      setError(null);
      try {
        setPreview(await AuthApi.getMergePreview());
      } catch (e) {
        const apiError = e as ApiError;
        if (apiError?.status === 404) {
          if (!silent404) addToast(EXPIRED_MESSAGE, 'error');
          close();
          return;
        }
        setError(
          apiError?.body?.message || apiError?.message || 'Could not load the merge preview',
        );
      } finally {
        setLoading(false);
      }
    },
    [close],
  );

  useEffect(() => {
    if (open) loadPreview();
  }, [open, loadPreview]);

  const mergeMutation = useMutation<AccountMergeResult, void>(() => AuthApi.confirmMerge(), {
    onSuccess: () => {
      addToast('Accounts merged', 'success');
      onMerged();
      close();
    },
  });

  const handleMerge = async () => {
    try {
      await mergeMutation.mutate();
    } catch (e) {
      const apiError = e as ApiError;
      if (apiError?.status === 404) {
        addToast(EXPIRED_MESSAGE, 'error');
        close();
      } else if (apiError?.status === 409) {
        addToast(apiError.body?.message || 'The merge is blocked', 'error');
        await loadPreview({ silent404: true });
      } else {
        addToast(apiError?.body?.message || 'Merge failed, try again', 'error');
      }
    }
  };

  const handleCancel = async () => {
    try {
      await AuthApi.cancelMerge();
    } catch {
      // Nothing to undo: the pending merge expires on its own.
    }
    close();
  };

  const providerLabel = preview ? PROVIDER_LABEL[preview.provider] : 'provider';
  const sourceName = preview
    ? [formatUserDisplayName(preview.source, ''), preview.source.email]
        .filter(Boolean)
        .filter((v, i, all) => all.indexOf(v) === i)
        .join(' / ') || `user #${preview.source.id}`
    : '';

  return (
    <AlertDialog
      open={open}
      // Escape must not cancel while the merge request is in flight: it would
      // report a cancel for a merge that still completes.
      onOpenChange={(next) => !next && !mergeMutation.loading && handleCancel()}
    >
      <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Merge accounts?</AlertDialogTitle>
          {preview && (
            <AlertDialogDescription>
              This {providerLabel} account
              {preview.providerUsername ? ` (${preview.providerUsername})` : ''} already belongs to
              another Draftmons account: {sourceName}. Merging moves everything below into{' '}
              <strong>your</strong> account and deletes the other one. This can&apos;t be undone.
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>

        {loading && !preview && (
          <div className="flex items-center justify-center py-6">
            <Spinner size={28} />
          </div>
        )}

        {error && (
          <div className="space-y-3">
            <ErrorAlert message={error} />
            <Button variant="outline" size="sm" onClick={() => loadPreview()} disabled={loading}>
              {loading ? <Spinner size={14} /> : 'Retry'}
            </Button>
          </div>
        )}

        {preview && (
          <div className="space-y-4 text-sm">
            <div>
              <div className="font-medium text-muted-foreground">Leagues</div>
              {preview.leagues.length === 0 ? (
                <div className="text-muted-foreground">None</div>
              ) : (
                <ul className="mt-1 space-y-1">
                  {preview.leagues.map((league) => (
                    <li key={league.leagueId} className="flex items-center gap-2">
                      <span>{league.leagueName}</span>
                      {league.isModerator && <Badge variant="secondary">moderator</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="font-medium text-muted-foreground">Teams</div>
              {preview.teams.length === 0 ? (
                <div className="text-muted-foreground">None</div>
              ) : (
                <ul className="mt-1 space-y-1">
                  {preview.teams.map((team) => (
                    <li key={team.teamId}>
                      {team.teamName} · {team.leagueName} · {team.seasonName}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="font-medium text-muted-foreground">Team builds</div>
              <div>
                {preview.teamBuildCount} team build{preview.teamBuildCount === 1 ? '' : 's'}
              </div>
              {preview.renamedBuilds.length > 0 && (
                <ul className="mt-1 space-y-1 text-muted-foreground">
                  {preview.renamedBuilds.map((rename) => (
                    <li key={`${rename.from}->${rename.to}`}>
                      {rename.from} → {rename.to}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {preview.blockers.length > 0 && (
              <div className="space-y-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-destructive">
                {preview.blockers.map((blocker, i) => (
                  <div key={`${blocker.code}-${i}`} className="flex gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{blocker.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <AlertDialogFooter>
          <Button variant="outline" onClick={handleCancel} disabled={mergeMutation.loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleMerge}
            disabled={!preview?.canMerge || mergeMutation.loading || loading}
          >
            {mergeMutation.loading ? <Spinner size={14} /> : 'Merge'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
