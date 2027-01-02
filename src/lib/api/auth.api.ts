import { Api } from '@/lib/api';
import { BASE_ENDPOINTS } from '@/lib/constants';
import type { AccountMergePreview, AccountMergeResult, AuthResponse } from '@/types';

/**
 * Auth API - handles all /api/auth endpoints
 */
export const AuthApi = {
  /**
   * GET /api/auth/status
   * Check authentication status
   */
  checkStatus: () => {
    return Api.get<AuthResponse>(BASE_ENDPOINTS.AUTH_STATUS);
  },

  /**
   * POST /api/auth/logout
   * Logout the current user
   */
  logout: () => {
    return Api.post<void>(BASE_ENDPOINTS.AUTH_LOGOUT);
  },

  /**
   * Build Google OAuth URL
   * @param redirectUrl - The URL to redirect to after authentication
   */
  getGoogleAuthUrl: (redirectUrl: string) => {
    return `${BASE_ENDPOINTS.AUTH_GOOGLE}?redirect=${encodeURIComponent(redirectUrl)}`;
  },

  /**
   * GET /api/auth/discord (via browser navigation)
   * Discord sign-in / sign-up URL
   * @param redirectUrl - The URL to redirect to after authentication
   */
  getDiscordLoginUrl: (redirectUrl: string) => {
    return `${BASE_ENDPOINTS.AUTH_DISCORD}?redirect=${encodeURIComponent(redirectUrl)}`;
  },

  /**
   * GET /api/auth/discord/link (via browser navigation)
   * Links a Discord account to the signed-in user
   */
  getDiscordLinkUrl: () => {
    return BASE_ENDPOINTS.AUTH_DISCORD_LINK;
  },

  /**
   * GET /api/auth/google/link (via browser navigation)
   * Links a Google account to the signed-in user
   */
  getGoogleLinkUrl: () => {
    return BASE_ENDPOINTS.AUTH_GOOGLE_LINK;
  },

  /**
   * DELETE /api/auth/discord
   * Unlink the current user's Discord account (409 when it is the only sign-in method)
   */
  unlinkDiscord: () => {
    return Api.delete<{ message: string }>(BASE_ENDPOINTS.AUTH_DISCORD);
  },

  /**
   * DELETE /api/auth/google
   * Unlink the current user's Google account (409 when it is the only sign-in method)
   */
  unlinkGoogle: () => {
    return Api.delete<{ message: string }>(BASE_ENDPOINTS.AUTH_GOOGLE);
  },

  /**
   * GET /api/auth/merge
   * Preview the pending account merge (404 when none is pending or it expired)
   */
  getMergePreview: () => {
    return Api.get<AccountMergePreview>(BASE_ENDPOINTS.AUTH_MERGE);
  },

  /**
   * POST /api/auth/merge
   * Merge the other account into the signed-in user's
   */
  confirmMerge: () => {
    return Api.post<AccountMergeResult>(BASE_ENDPOINTS.AUTH_MERGE);
  },

  /**
   * DELETE /api/auth/merge
   * Cancel the pending account merge
   */
  cancelMerge: () => {
    return Api.delete<{ message: string }>(BASE_ENDPOINTS.AUTH_MERGE);
  },
};
