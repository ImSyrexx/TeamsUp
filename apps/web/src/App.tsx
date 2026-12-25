import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson, Screen, UserSettings } from './types';
import { BottomNav } from './components/BottomNav';
import { LessonSheet } from './components/LessonSheet';
import { MonthCalendar } from './components/MonthCalendar';
import { TodayScreen } from './screens/TodayScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { useTelegram } from './hooks/useTelegram';
import { useIsDesktop } from './hooks/useMediaQuery';
import { api, ApiError } from './lib/api';
import { formatDateFull } from './lib/format';

const DEFAULT_SETTINGS: UserSettings = {
  notificationsEnabled: true,
  reminderMinutes: 10,
  lessonStartNotify: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
  autoRefresh: true,
  showSaturday: false,
  theme: 'auto',
  reminders: [],
};

const MONTHS_GEN = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];

function getWeekStart(anchor: Date): Date {
  const day = anchor.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const d = new Date(anchor);
  d.setDate(anchor.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function App() {
  const { openLink, colorScheme, setChromeColor, selectionChanged } = useTelegram();
  const isDesktop = useIsDesktop();
  const [screen, setScreen] = useState<Screen>('today');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [openedLesson, setOpenedLesson] = useState<Lesson | null>(null);
  const [now, setNow] = useState(new Date());
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | undefined>(undefined);
  const autoJumpDone = useRef(false);

  const loadLessons = async () => {
    setLessonsError(null);
    try {
      const data = await api.getLessons();
      setLessons(data);
      setLastSyncedAt(new Date());
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Не вдалося завантажити розклад';
      setLessonsError(msg);
    } finally {
      setLessonsLoading(false);
    }
  };

  const syncAndReload = async () => {
    setLessonsLoading(true);
    try {
      await api.syncCalendar();
    } catch (err) {
      console.warn('sync failed, loading cached data anyway:', err);
    }
    await loadLessons();
  };

  useEffect(() => { loadLessons(); }, []);

  useEffect(() => {
    if (!settings.autoRefresh) return;
    const timer = setInterval(loadLessons, 30 * 60_000);
    return () => clearInterval(timer);
  }, [settings.autoRefresh]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { settings: serverSettings } = await api.registerMe();
        if (!cancelled) setSettings((prev) => ({ ...prev, ...serverSettings }));
      } catch (err) {
        console.warn('registerMe failed (ok in browser dev):', err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const effective = settings.theme === 'auto' ? colorScheme : settings.theme;
    document.documentElement.setAttribute('data-theme', effective);
    setChromeColor(effective === 'light' ? '#f2f5f8' : '#0a1017');
  }, [settings.theme, colorScheme, setChromeColor]);

  useEffect(() => {
    if (autoJumpDone.current) return;
    if (lessonsLoading || lessons.length === 0) return;
    autoJumpDone.current = true;
    const todayHasLessons = lessons.some((l) => isSameDay(new Date(l.start), selectedDate));
    if (todayHasLessons) return;
    const today = selectedDate.getTime();
    const dates = lessons
      .map((l) => new Date(l.start))
      .map((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
    const unique = Array.from(new Set(dates)).sort((a, b) => a - b);
    const nextFuture = unique.find((t) => t >= today);
    const closestPast = [...unique].reverse().find((t) => t < today);
    const target = nextFuture ?? closestPast;
    if (target) setSelectedDate(new Date(target));
  }, [lessons, lessonsLoading, selectedDate]);

  const settingsSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsavedSettings = useRef<Partial<UserSettings>>({});
  const persistSettings = (patch: Partial<UserSettings>) => {
    unsavedSettings.current = { ...unsavedSettings.current, ...patch };
    if (settingsSaveTimer.current) clearTimeout(settingsSaveTimer.current);
    settingsSaveTimer.current = setTimeout(async () => {
      const changes = unsavedSettings.current;
      unsavedSettings.current = {};
      try { await api.updateMySettings(changes); }
      catch (err) { console.warn('updateMySettings failed:', err); }
    }, 400);
  };

  const handleSettingsChange = (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    persistSettings(patch);
  };

  const handleJoin = (lesson: Lesson) => {
    if (!lesson.teamsJoinUrl) return;
    openLink(lesson.teamsJoinUrl);
  };

  const isReminderOn = openedLesson
    ? settings.reminders.find((r) => r.lessonId === openedLesson._id)?.enabled ?? true
    : true;

  const handleReminderChange = async (on: boolean) => {
    if (!openedLesson) return;
    setSettings((prev) => {
      const others = prev.reminders.filter((r) => r.lessonId !== openedLesson._id);
      return { ...prev, reminders: [...others, { lessonId: openedLesson._id, enabled: on }] };
    });
    try {
      if (on) await api.enableReminder(openedLesson._id);
      else await api.disableReminder(openedLesson._id);
    } catch (err) {
      console.warn('reminder toggle failed:', err);
    }
  };

  const weekStart = useMemo(() => getWeekStart(selectedDate), [selectedDate]);
  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + (settings.showSaturday ? 5 : 4));
    return d;
  }, [weekStart, settings.showSaturday]);

  const isToday = isSameDay(selectedDate, now);

  const lessonSheet = (
    <LessonSheet
      lesson={openedLesson}
      now={now}
      reminderMinutes={settings.reminderMinutes}
      isReminderOn={isReminderOn}
      onReminderChange={handleReminderChange}
      onClose={() => setOpenedLesson(null)}
      onJoin={handleJoin}
    />
  );

  if (isDesktop) {
    return (
      <div className="h-screen overflow-hidden flex bg-app-bg text-app-text">
        <aside className="w-[340px] shrink-0 flex flex-col gap-4 p-6 pt-safe overflow-hidden">
          <div>
            <h2 className="text-[24px] font-bold text-app-text leading-tight">
              {isToday ? 'Сьогодні' : formatDateFull(selectedDate).split(',')[0]}
            </h2>
            <p className="text-[13px] text-app-text-muted mt-0.5">
              {selectedDate.getDate()} {MONTHS_GEN[selectedDate.getMonth()]}
            </p>
          </div>
          <MonthCalendar
            selectedDate={selectedDate}
            lessons={lessons}
            onSelectDate={(d) => { setSelectedDate(d); if (screen !== 'today') setScreen('today'); }}
            weekStart={weekStart}
            weekEnd={weekEnd}
          />
          <div className="mt-auto">
            <SidebarNav
              screen={screen}
              onChange={(s) => { selectionChanged(); setScreen(s); }}
            />
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto pt-safe">
          <div className="px-6 pb-6">
            {screen === 'today' && (
              <TodayScreen
                lessons={lessons}
                now={now}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onOpenLesson={setOpenedLesson}
                onJoin={handleJoin}
                showSaturday={settings.showSaturday}
                loading={lessonsLoading}
                error={lessonsError}
                onRetry={loadLessons}
              />
            )}
            {screen === 'settings' && (
              <SettingsScreen
                settings={settings}
                onChange={handleSettingsChange}
                onRefreshNow={syncAndReload}
                lastSyncedAt={lastSyncedAt}
                lessons={lessons}
              />
            )}
          </div>
        </main>

        {lessonSheet}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-bg text-app-text pb-24">
      {screen === 'today' && (
        <TodayScreen
          lessons={lessons}
          now={now}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onOpenLesson={setOpenedLesson}
          onJoin={handleJoin}
          showSaturday={settings.showSaturday}
          loading={lessonsLoading}
          error={lessonsError}
          onRetry={loadLessons}
        />
      )}
      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChange={handleSettingsChange}
          onRefreshNow={syncAndReload}
          lastSyncedAt={lastSyncedAt}
          lessons={lessons}
        />
      )}
      <BottomNav screen={screen} onChange={setScreen} />
      {lessonSheet}
    </div>
  );
}

function SidebarNav({ screen, onChange }: { screen: Screen; onChange: (s: Screen) => void }) {
  return (
    <div className="glass rounded-full p-1 flex items-stretch h-11">
      <button
        onClick={() => onChange('today')}
        className={`flex-1 flex items-center justify-center gap-2 rounded-full text-[13px] font-medium transition-colors ${
          screen === 'today'
            ? 'bg-app-primary text-white shadow-tg-button'
            : 'text-app-text-muted hover:text-app-text'
        }`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 3V6M16 3V6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        Розклад
      </button>
      <button
        onClick={() => onChange('settings')}
        className={`flex-1 flex items-center justify-center gap-2 rounded-full text-[13px] font-medium transition-colors ${
          screen === 'settings'
            ? 'bg-app-primary text-white shadow-tg-button'
            : 'text-app-text-muted hover:text-app-text'
        }`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M19.4 15A1.65 1.65 0 0 0 20 13.5V10.5A1.65 1.65 0 0 0 19.4 9M4.6 9A1.65 1.65 0 0 0 4 10.5V13.5A1.65 1.65 0 0 0 4.6 15M15 4.6A1.65 1.65 0 0 0 13.5 4H10.5A1.65 1.65 0 0 0 9 4.6M9 19.4A1.65 1.65 0 0 0 10.5 20H13.5A1.65 1.65 0 0 0 15 19.4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        Налаштування
      </button>
    </div>
  );
}
