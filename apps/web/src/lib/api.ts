import type { Lesson, UserSettings } from '../types';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function getInitData(): string {
  return window.Telegram?.WebApp?.initData ?? '';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  const initData = getInitData();
  if (initData) headers.set('x-telegram-init-data', initData);

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getLessons(): Promise<Lesson[]> {
    return request<Lesson[]>('/lessons');
  },
  registerMe(): Promise<{ telegramId: number; settings: UserSettings }> {
    return request('/me/register', { method: 'POST' });
  },
  updateMySettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    return request<UserSettings>('/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  enableReminder(lessonId: string): Promise<{ enabled: true }> {
    return request(`/me/reminders/${lessonId}`, { method: 'POST' });
  },
  disableReminder(lessonId: string): Promise<{ enabled: false }> {
    return request(`/me/reminders/${lessonId}`, { method: 'DELETE' });
  },
  syncCalendar(): Promise<{ ok: true }> {
    return request('/me/sync', { method: 'POST' });
  },
  /** A short-lived link to a calendar file, it opens without Telegram. */
  async getIcsUrl(target: { lessonId: string } | { dates: string[] }): Promise<string> {
    const { path } = await request<{ path: string }>('/ics/link', {
      method: 'POST',
      body: JSON.stringify(target),
    });
    return new URL(path, window.location.origin).href;
  },
};

export { ApiError };
