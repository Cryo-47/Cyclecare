import { HistoricalCycle } from '../types';
import { fetchApiJson } from '../utils/apiBase';

export interface RemoteHistoryFetchResult {
  configured: boolean;
  tableReady: boolean;
  cycles: HistoricalCycle[];
}

export const HistorySyncService = {
  async fetchCycles(): Promise<RemoteHistoryFetchResult | null> {
    return fetchApiJson<RemoteHistoryFetchResult>('/api/history/cycles', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  async upsertCycle(cycle: HistoricalCycle): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/history/cycles/${encodeURIComponent(cycle.startDate)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cycle),
      }
    );
    return Boolean(data?.tableReady);
  },

  async syncMissingCycles(cycles: HistoricalCycle[]): Promise<boolean> {
    if (cycles.length === 0) return true;
    const data = await fetchApiJson<{ tableReady?: boolean }>('/api/history/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cycles }),
    });
    return Boolean(data?.tableReady);
  },

  async deleteCycle(startDate: string): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/history/cycles/${encodeURIComponent(startDate)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      }
    );
    return Boolean(data?.tableReady);
  },
};
