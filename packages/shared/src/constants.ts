export const DEFAULT_USER_SETTINGS = {
  notificationsEnabled: true,
  reminderMinutes: 10 as const,
  lessonStartNotify: true,
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
  autoRefresh: true,
  showSaturday: false,
  theme: 'auto' as const,
  reminders: [],
};
