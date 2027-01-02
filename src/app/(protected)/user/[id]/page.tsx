'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { LogIn, MessageSquare, Pencil } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorAlert,
  Spinner,
  UserAvatar,
} from '@/components';
import { EditUserModal } from '@/components/modals/EditUserModal';
import { addToast, useApiSWR, useMutation } from '@/hooks';
import type { ApiError } from '@/lib/api';
import { buildUrl, AuthApi } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import { formatUserDisplayName } from '@/lib/utils';
import { useAuthStore } from '@/stores';
import type { UserInput } from '@/types';
import { MergeAccountsDialog } from './_components';

type Provider = 'google' | 'discord';

const PROVIDER_LABEL: Record<Provider, string> = { google: 'Google', discord: 'Discord' };

const linkErrorMessage = (error: string | null, provider: Provider): string => {
  if (error === 'already_linked_self') return 'That account is already linked to you';
  if (error === 'not_configured')
    return `${PROVIDER_LABEL[provider]} linking isn't available right now`;
  return 'Linking failed, try again';
};

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user: currentUser, checkAuth } = useAuthStore();
  const { data, loading, error, refetch } = useApiSWR<UserInput>(
    buildUrl(BASE_ENDPOINTS.USER_BASE, params.id),
  );

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMergeOpen, setIsMergeOpen] = useState(false);

  // Guard against double-firing in React StrictMode
  const toastFiredRef = useRef(false);

  // Handle OAuth callback query params
  useEffect(() => {
    if (toastFiredRef.current) return;
    const linked = searchParams.get('linked');
    const merge = searchParams.get('merge');
    if (linked === null && merge === null) return;

    toastFiredRef.current = true;
    const provider: Provider = searchParams.get('provider') === 'google' ? 'google' : 'discord';

    if (merge === 'pending') {
      setIsMergeOpen(true);
    } else if (linked === 'true') {
      addToast(`${PROVIDER_LABEL[provider]} account linked!`, 'success');
      refetch();
      checkAuth();
    } else if (linked === 'false') {
      addToast(linkErrorMessage(searchParams.get('error'), provider), 'error');
    }

    // Strip query params from URL
    router.replace(`/user/${params.id}`);
  }, [searchParams, params.id, router, refetch, checkAuth]);

  // Check if the current user is viewing their own profile
  const isOwnProfile = currentUser?.id === data?.id;

  const isDiscordLinked = !!data?.hasDiscordLinked;
  const isGoogleLinked = !!data?.hasGoogleLinked;

  const onUnlinkError = (apiError: ApiError) => {
    addToast(apiError?.body?.message || 'Unlinking failed, try again', 'error');
  };

  // Unlink mutations
  const unlinkDiscordMutation = useMutation<{ message: string }, void>(
    () => AuthApi.unlinkDiscord(),
    {
      onSuccess: () => {
        refetch();
        checkAuth();
        addToast('Discord account unlinked', 'success');
      },
      onError: onUnlinkError,
    },
  );
  const unlinkGoogleMutation = useMutation<{ message: string }, void>(
    () => AuthApi.unlinkGoogle(),
    {
      onSuccess: () => {
        refetch();
        checkAuth();
        addToast('Google account unlinked', 'success');
      },
      onError: onUnlinkError,
    },
  );

  const handleUnlink = async (provider: Provider) => {
    try {
      await (provider === 'google' ? unlinkGoogleMutation : unlinkDiscordMutation).mutate();
    } catch {
      // error toasted by onError
    }
  };

  const handleMerged = () => {
    refetch();
    checkAuth();
  };

  const displayName = formatUserDisplayName(data);

  return (
    <div className="mx-auto max-w-7xl p-4">
      {error && <ErrorAlert message={error} />}

      {loading && !data && (
        <div className="flex items-center justify-center py-10">
          <Spinner size={32} />
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    avatarUrl={data.avatarUrl}
                    name={displayName}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <span>{displayName}</span>
                    {data.isAdmin && (
                      <div className="mt-1 text-sm font-normal text-muted-foreground">
                        Administrator
                      </div>
                    )}
                  </div>
                </div>
                {isOwnProfile && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditModalOpen(true)}
                    aria-label="Edit profile"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Email</div>
                  <div className="text-sm">{data.email || '—'}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Timezone</div>
                  <div className="text-sm">{data.timezone || '—'}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Showdown Username</div>
                  <div className="text-sm">{data.showdownUsername || '—'}</div>
                </div>

                {isOwnProfile ? (
                  <div className="space-y-3 md:col-span-2">
                    <div className="text-sm font-medium text-muted-foreground">
                      Connected accounts
                    </div>
                    <ConnectedAccountRow
                      provider="google"
                      linked={isGoogleLinked}
                      detail={data.email}
                      canUnlink={isDiscordLinked}
                      unlinking={unlinkGoogleMutation.loading}
                      onUnlink={() => handleUnlink('google')}
                    />
                    <ConnectedAccountRow
                      provider="discord"
                      linked={isDiscordLinked}
                      detail={data.discordUsername}
                      canUnlink={isGoogleLinked}
                      unlinking={unlinkDiscordMutation.loading}
                      onUnlink={() => handleUnlink('discord')}
                    />
                  </div>
                ) : (
                  isDiscordLinked && (
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">Discord</div>
                      <div className="flex items-center gap-2 text-sm">
                        <MessageSquare className="h-4 w-4 text-[#5865F2]" />
                        <span>{data.discordUsername}</span>
                        <Badge className="border-transparent bg-[#5865F2]/20 text-[#5865F2]">
                          Linked
                        </Badge>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="border-t border-border pt-4">
                <div className="text-sm font-medium text-muted-foreground">Account Created</div>
                <div className="text-sm">
                  {new Date(data.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {isOwnProfile && (
        <MergeAccountsDialog
          open={isMergeOpen}
          onOpenChange={setIsMergeOpen}
          onMerged={handleMerged}
        />
      )}

      {isOwnProfile && (
        <EditUserModal
          open={isEditModalOpen}
          onOpenChange={setIsEditModalOpen}
          user={data}
          onSuccess={refetch}
        />
      )}
    </div>
  );
}

interface ConnectedAccountRowProps {
  provider: Provider;
  linked: boolean;
  /** The email (Google) or username (Discord) shown beside "Linked". */
  detail: string | null | undefined;
  /** False when this is the only sign-in method, which can't be removed. */
  canUnlink: boolean;
  unlinking: boolean;
  onUnlink: () => void;
}

function ConnectedAccountRow({
  provider,
  linked,
  detail,
  canUnlink,
  unlinking,
  onUnlink,
}: ConnectedAccountRowProps) {
  const label = PROVIDER_LABEL[provider];
  const Icon = provider === 'google' ? LogIn : MessageSquare;
  const iconClass = provider === 'google' ? 'h-4 w-4' : 'h-4 w-4 text-[#5865F2]';
  const linkUrl = provider === 'google' ? AuthApi.getGoogleLinkUrl() : AuthApi.getDiscordLinkUrl();

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Icon className={iconClass} />
      <span className="w-16 font-medium">{label}</span>
      {linked ? (
        <>
          {detail && <span>{detail}</span>}
          {provider === 'discord' ? (
            <Badge className="border-transparent bg-[#5865F2]/20 text-[#5865F2]">Linked</Badge>
          ) : (
            <Badge variant="secondary">Linked</Badge>
          )}
          {canUnlink ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="ml-2 text-xs text-muted-foreground">
                  Unlink
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Unlink {label} Account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {provider === 'discord'
                      ? "You won't be able to sign in with Discord, and you'll no longer receive @mentions in league notifications."
                      : "You won't be able to sign in with Google. Your email stays on your profile."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onUnlink} disabled={unlinking}>
                    {unlinking ? <Spinner size={14} /> : 'Unlink'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <span className="ml-2 text-xs text-muted-foreground">Only sign-in method</span>
          )}
        </>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className={
            provider === 'discord'
              ? 'gap-2 border-[#5865F2]/30 text-[#5865F2] hover:bg-[#5865F2]/10'
              : 'gap-2'
          }
          onClick={() => {
            window.location.href = linkUrl;
          }}
        >
          <Icon className="h-4 w-4" />
          Link {label} Account
        </Button>
      )}
    </div>
  );
}
