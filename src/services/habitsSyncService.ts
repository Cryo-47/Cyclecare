import { DailyHabits } from '../types';
import { fetchApiJson } from '../utils/apiBase';

export interface RemoteHabitsFetchResult {
  configured: boolean;
  tableReady: boolean;
  habits: Record<string, DailyHabits>;
}

const pendingUpserts = new Map<string, ReturnType<typeof setTimeout>>();

export const HabitsSyncService = {
  async fetchRecords(): Promise<RemoteHabitsFetchResult | null> {
    return fetchApiJson<RemoteHabitsFetchResult>('/api/habits/records', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  async upsertRecord(habit: DailyHabits): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/habits/records/${encodeURIComponent(habit.date)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(habit),
      }
    );
    return Boolean(data?.tableReady);
  },

  scheduleUpsert(habit: DailyHabits, delayMs = 350): void {
    const existingTimer = pendingUpserts.get(habit.date);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    const timer = setTimeout(() => {
      pendingUpserts.delete(habit.date);
      void this.upsertRecord(habit);
    }, delayMs);
    pendingUpserts.set(habit.date, timer);
  },

  async syncMissingRecords(habitsList: DailyHabits[]): Promise<boolean> {
    if (habitsList.length === 0) return true;
    const data = await fetchApiJson<{ tableReady?: boolean }>('/api/habits/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ habits: habitsList }),
    });
    return Boolean(data?.tableReady);
  },

  async deleteRecord(date: string): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/habits/records/${encodeURIComponent(date)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      }
    );
    return Boolean(data?.tableReady);
  },
};
