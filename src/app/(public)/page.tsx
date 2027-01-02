'use client';

import { useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DraftmonsLogo,
  Spinner,
} from '@/components';
import { addToast } from '@/hooks';
import { useAuthStore } from '@/stores';
import { AuthApi } from '@/lib/api';
import { CLIENT_URL } from '@/lib/constants';
import { LogIn, MessageSquare } from 'lucide-react';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  not_configured: "Discord sign-in isn't available right now",
};

export default function LandingPage() {
  const router = useRouter();
  const search = useSearchParams();
  const { isAuthenticated, loading, checkAuth } = useAuthStore();

  useEffect(() => {
    // Check session on first load
    checkAuth();
  }, [checkAuth]);

  // Guard against double-firing in React StrictMode
  const authErrorFiredRef = useRef(false);

  // A failed OAuth sign-in comes back as ?authError=<code>
  useEffect(() => {
    if (authErrorFiredRef.current) return;
    const authError = search.get('authError');
    if (authError === null) return;

    authErrorFiredRef.current = true;
    addToast(AUTH_ERROR_MESSAGES[authError] ?? 'Sign-in failed, try again', 'error');

    const params = new URLSearchParams(search.toString());
    params.delete('authError');
    const query = params.toString();
    router.replace((query ? `/?${query}` : '/') as any);
  }, [search, router]);

  useEffect(() => {
    if (isAuthenticated) {
      const raw = search.get('next') || '/home';
      const next = /^\/[a-zA-Z0-9/_-]*(\?[a-zA-Z0-9_=&.%-]*)?$/.test(raw) ? raw : '/home';
      router.replace(next as any);
    }
  }, [isAuthenticated, search, router]);

  const rawNext = search.get('next') || '/home';
  const next = /^\/[a-zA-Z0-9/_-]*(\?[a-zA-Z0-9_=&.%-]*)?$/.test(rawNext) ? rawNext : '/home';
  const redirectUrl = `${CLIENT_URL}${next}`;
  const googleUrl = AuthApi.getGoogleAuthUrl(redirectUrl);
  const discordUrl = AuthApi.getDiscordLoginUrl(redirectUrl);

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <Image
        src="/images/draftmons-background.jpg"
        alt="Background"
        fill
        priority
        className="object-cover"
        quality={100}
      />
      <div className="relative z-10">
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-3">
            <DraftmonsLogo className="mx-auto size-[72px]" />
            <CardTitle className="text-center">Welcome to Draftmons</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Spinner size={28} />
              </div>
            ) : (
              <div className="space-y-3">
                <a href={googleUrl} className="block">
                  <Button className="w-full">
                    <LogIn className="mr-2 h-4 w-4" />
                    Sign in with Google
                  </Button>
                </a>
                <a href={discordUrl} className="block">
                  <Button variant="secondary" className="w-full">
                    <MessageSquare className="mr-2 h-4 w-4 text-[#5865F2]" />
                    Sign in with Discord
                  </Button>
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
