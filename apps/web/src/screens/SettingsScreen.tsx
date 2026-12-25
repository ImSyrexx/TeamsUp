import { useState } from 'react';
import type { Lesson, ThemePreference, UserSettings } from '../types';
import { Toggle } from '../components/Toggle';
import { ExportSheet } from '../components/ExportSheet';
import { useTelegram } from '../hooks/useTelegram';
import { useIsDesktop } from '../hooks/useMediaQuery';

interface SettingsScreenProps {
  settings: UserSettings;
  onChange: (patch: Partial<UserSettings>) => void;
  onRefreshNow: () => void;
  lastSyncedAt?: Date;
  lessons: Lesson[];
}

const REMINDER_OPTIONS: (5 | 10 | 15 | 30)[] = [5, 10, 15, 30];
const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: 'Авто' },
  { value: 'light', label: 'Світла' },
  { value: 'dark', label: 'Темна' },
];

export function SettingsScreen({
  settings,
  onChange,
  onRefreshNow,
  lastSyncedAt,
  lessons,
}: SettingsScreenProps) {
  const { haptic, selectionChanged } = useTelegram();
  const isDesktop = useIsDesktop();
  const [exportOpen, setExportOpen] = useState(false);

  const lastSyncedLabel = lastSyncedAt
    ? `востанне: ${
        isTodayDate(lastSyncedAt, new Date()) ? 'сьогодні' : lastSyncedAt.toLocaleDateString('uk-UA')
      }, ${lastSyncedAt.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`
    : 'ще не оновлювалось';

  return (
    <div className="px-4 pt-safe pb-4 mx-auto md:max-w-2xl">
      <h2 className="text-[28px] font-bold text-app-text mb-5">Налаштування</h2>

      <SectionTitle>СПОВІЩЕННЯ</SectionTitle>
      <Section>
        <SettingRow
          title="Сповіщення про пари"
          subtitle={`за ${settings.reminderMinutes} хв до початку`}
          trailing={
            <Toggle
              checked={settings.notificationsEnabled}
              onChange={(v) => onChange({ notificationsEnabled: v })}
            />
          }
        />
        <Divider />
        <SettingRow
          title="Коли пара починається"
          subtitle="повідомити у момент старту"
          trailing={
            <Toggle
              checked={settings.lessonStartNotify}
              onChange={(v) => onChange({ lessonStartNotify: v })}
            />
          }
        />
        <Divider />
        <SettingRow
          title="Тихі години"
          subtitle={`${settings.quietHoursStart}–${settings.quietHoursEnd}, без звуку`}
          trailing={
            <Toggle
              checked={settings.quietHoursEnabled}
              onChange={(v) => onChange({ quietHoursEnabled: v })}
            />
          }
        />
      </Section>

      <SectionTitle>НАГАДУВАТИ ЗА</SectionTitle>
      <div className="grid grid-cols-4 gap-2 mb-6">
        {REMINDER_OPTIONS.map((m) => {
          const active = settings.reminderMinutes === m;
          return (
            <button
              key={m}
              onClick={() => { selectionChanged(); onChange({ reminderMinutes: m }); }}
              className={`h-11 rounded-xs text-[14px] font-medium transition-all card-hover ${
                active
                  ? 'bg-app-primary text-white shadow-tg-button'
                  : 'glass text-app-text-secondary'
              }`}
            >
              {m} хв
            </button>
          );
        })}
      </div>

      <SectionTitle>РОЗКЛАД</SectionTitle>
      <Section>
        <SettingRow
          title="Автооновлення"
          subtitle="кожні 30 хв, поки відкрито"
          trailing={
            <Toggle checked={settings.autoRefresh} onChange={(v) => onChange({ autoRefresh: v })} />
          }
        />
        <Divider />
        <SettingRow
          title="Показувати суботу"
          trailing={
            <Toggle checked={settings.showSaturday} onChange={(v) => onChange({ showSaturday: v })} />
          }
        />
        <Divider />
        <SettingRow
          title="Оновити зараз"
          subtitle={lastSyncedLabel}
          trailing={
            <button
              onClick={() => { haptic('medium'); onRefreshNow(); }}
              className="w-9 h-9 rounded-full bg-app-primary/15 text-app-primary-accent flex items-center justify-center active:bg-app-primary/25"
              aria-label="Оновити"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 12C4 7.58 7.58 4 12 4C14.5 4 16.73 5.15 18.2 7M20 4V8H16M20 12C20 16.42 16.42 20 12 20C9.5 20 7.27 18.85 5.8 17M4 20V16H8"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          }
        />
      </Section>

      <SectionTitle>ТЕМА</SectionTitle>
      <div className="grid grid-cols-3 gap-2 mb-6">
        {THEME_OPTIONS.map(({ value, label }) => {
          const active = settings.theme === value;
          return (
            <button
              key={value}
              onClick={() => { selectionChanged(); onChange({ theme: value }); }}
              className={`h-11 rounded-xs text-[14px] font-medium transition-all card-hover ${
                active
                  ? 'bg-app-primary text-white shadow-tg-button'
                  : 'glass text-app-text-secondary'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {!isDesktop && (
        <>
          <SectionTitle>ЕКСПОРТ У КАЛЕНДАР</SectionTitle>
          <Section>
            <button
              onClick={() => { haptic('light'); setExportOpen(true); }}
              className="w-full flex items-center justify-between px-3.5 py-3 active:bg-white/5"
            >
              <div className="flex-1 text-left">
                <p className="text-[15px] text-app-text">Обрати дні</p>
                <p className="text-[12px] text-app-text-muted mt-0.5">Виберіть у календарі які дні експортувати</p>
              </div>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-app-text-muted shrink-0">
                <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </Section>

          {exportOpen && <ExportSheet lessons={lessons} onClose={() => setExportOpen(false)} />}
        </>
      )}
    </div>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return <div className="glass rounded-md mb-6 overflow-hidden">{children}</div>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-bold text-app-text-muted tracking-wider mb-2 px-1">
      {children}
    </p>
  );
}

function Divider() {
  return <div className="h-px bg-white/5 ml-3.5" />;
}

function SettingRow({
  title,
  subtitle,
  trailing,
}: {
  title: string;
  subtitle?: string;
  trailing: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <div className="flex-1 min-w-0">
        <p className="text-[15px] text-app-text">{title}</p>
        {subtitle && <p className="text-[12px] text-app-text-muted mt-0.5">{subtitle}</p>}
      </div>
      {trailing}
    </div>
  );
}

function isTodayDate(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
