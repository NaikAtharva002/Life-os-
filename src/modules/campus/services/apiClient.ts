import type { EventItem, RegistrationRecord } from '../types/domain';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

export interface ApiHealthInfo {
  mode: 'remote' | 'local-preview';
  baseUrl: string;
}

export function getApiHealthInfo(): ApiHealthInfo {
  return {
    mode: API_BASE_URL ? 'remote' : 'local-preview',
    baseUrl: API_BASE_URL || 'Local Browser Store (ready for VITE_API_BASE_URL)',
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('NO_BACKEND_CONFIGURED');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export const eventsRepository = {
  async fetchEvents(): Promise<EventItem[] | null> {
    if (!API_BASE_URL) return null;
    try {
      return await requestJson<EventItem[]>('/api/events');
    } catch {
      return null;
    }
  },

  async createEvent(event: EventItem): Promise<boolean> {
    if (!API_BASE_URL) return true;
    try {
      await requestJson<EventItem>('/api/events', {
        method: 'POST',
        body: JSON.stringify(event),
      });
      return true;
    } catch {
      return false;
    }
  },

  async submitRegistration(registration: RegistrationRecord): Promise<boolean> {
    if (!API_BASE_URL) return true;
    try {
      await requestJson<RegistrationRecord>('/api/registrations', {
        method: 'POST',
        body: JSON.stringify(registration),
      });
      return true;
    } catch {
      return false;
    }
  },
};
