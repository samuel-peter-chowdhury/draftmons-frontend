'use client';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { buttonVariants } from '@/components/ui/button';

interface DiscardEditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

/**
 * Shown before a player team change re-runs /analyze over a preview the
 * moderator has already edited. Re-analysis rebuilds the preview from scratch
 * (the team decides which draft pool the Pokémon resolve against), so local
 * Pokémon, stat, game and match edits cannot be carried across safely.
 */
export function DiscardEditsDialog({ open, onOpenChange, onConfirm }: DiscardEditsDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard your edits?</AlertDialogTitle>
          <AlertDialogDescription>
            Changing a player&apos;s team re-analyzes the replays against that team&apos;s draft
            pool. Any Pokémon, stat, game or match edits you have made in this preview will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my edits</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            onClick={onConfirm}
          >
            Change team and re-analyze
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
