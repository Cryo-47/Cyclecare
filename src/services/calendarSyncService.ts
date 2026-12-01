import { DayRecord } from '../types';
import { fetchApiJson } from '../utils/apiBase';

export interface RemoteCalendarFetchResult {
  configured: boolean;
  tableReady: boolean;
  records: Record<string, DayRecord>;
}

export const CalendarSyncService = {
  async fetchRecords(): Promise<RemoteCalendarFetchResult | null> {
    return fetchApiJson<RemoteCalendarFetchResult>('/api/calendar/records', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  async upsertRecord(record: DayRecord): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/calendar/records/${encodeURIComponent(record.date)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }
    );
    return Boolean(data?.tableReady);
  },

  async syncMissingRecords(records: DayRecord[]): Promise<boolean> {
    if (records.length === 0) return true;
    const data = await fetchApiJson<{ tableReady?: boolean }>('/api/calendar/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records }),
    });
    return Boolean(data?.tableReady);
  },

  async deleteRecord(date: string): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/calendar/records/${encodeURIComponent(date)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      }
    );
    return Boolean(data?.tableReady);
  },
};
