import { UserProfile } from '../types';
import { fetchApiJson } from '../utils/apiBase';

export interface RemoteProfileFetchResult {
  configured: boolean;
  tableReady: boolean;
  profile: UserProfile | null;
}

let pendingProfileTimer: ReturnType<typeof setTimeout> | null = null;

export const ProfileSyncService = {
  async fetchProfile(): Promise<RemoteProfileFetchResult | null> {
    return fetchApiJson<RemoteProfileFetchResult>('/api/profile', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  async upsertProfile(profile: UserProfile): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    return Boolean(data?.tableReady);
  },

  scheduleUpsert(profile: UserProfile, delayMs = 350): void {
    if (pendingProfileTimer) {
      clearTimeout(pendingProfileTimer);
    }
    pendingProfileTimer = setTimeout(() => {
      pendingProfileTimer = null;
      void this.upsertProfile(profile);
    }, delayMs);
  },
};
