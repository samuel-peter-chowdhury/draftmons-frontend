'use client';

import { useEffect } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DraftmonsLogo,
} from '@/components';
import { AlertCircle } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col items-center">
        <div className="mb-4 flex items-center justify-center gap-2">
          <DraftmonsLogo className="size-6" />
          <span className="font-display font-semibold">Draftmons</span>
        </div>
        <Card className="w-full">
          <CardHeader>
            <div className="mb-2 flex justify-center">
              <AlertCircle className="h-12 w-12 text-destructive" />
            </div>
            <CardTitle className="text-center">Something went wrong!</CardTitle>
            <CardDescription className="text-center">
              An unexpected error occurred. Please try again.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {error.digest && (
              <p className="text-center text-xs text-muted-foreground">Error ID: {error.digest}</p>
            )}
            <Button onClick={reset} className="w-full">
              Try again
            </Button>
            <Button
              variant="outline"
              onClick={() => (window.location.href = '/')}
              className="w-full"
            >
              Go to home
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
