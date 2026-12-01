import { AssistantMessage } from '../types';
import { fetchApiJson } from '../utils/apiBase';

export interface RemoteAssistantFetchResult {
  configured: boolean;
  tableReady: boolean;
  chatsByDate: Record<string, AssistantMessage[]>;
}

export const AssistantSyncService = {
  async fetchConversations(): Promise<RemoteAssistantFetchResult | null> {
    return fetchApiJson<RemoteAssistantFetchResult>('/api/assistant/conversations', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  },

  async upsertConversation(date: string, messages: AssistantMessage[]): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/assistant/conversations/${encodeURIComponent(date)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, messages }),
      }
    );
    return Boolean(data?.tableReady);
  },

  async syncMissingConversations(chatsByDate: Record<string, AssistantMessage[]>): Promise<boolean> {
    if (Object.keys(chatsByDate).length === 0) return true;
    const data = await fetchApiJson<{ tableReady?: boolean }>('/api/assistant/conversations/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatsByDate }),
    });
    return Boolean(data?.tableReady);
  },

  async deleteConversation(date: string): Promise<boolean> {
    const data = await fetchApiJson<{ tableReady?: boolean }>(
      `/api/assistant/conversations/${encodeURIComponent(date)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      }
    );
    return Boolean(data?.tableReady);
  },
};
