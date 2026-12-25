import { useCallback, useMemo, useState } from 'react';
import type { Lesson } from '../types';
import { WeekStrip } from '../components/WeekStrip';
import { LessonCard } from '../components/LessonCard';
import { MonthSheet } from '../components/MonthSheet';
import { NowLine } from '../components/NowLine';
import { formatDateFull, formatDateRange, formatTime, pluralPari } from '../lib/format';
import { useTelegram } from '../hooks/useTelegram';
import { useHorizontalSwipe } from '../hooks/useSwipe';
import { useIsDesktop } from '../hooks/useMediaQuery';

const MONTHS_GEN = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];

interface TodayScreenProps {
  lessons: Lesson[];
  now: Date;
  selectedDate: Date;
  onSelectDate: (d: Date) => void;
  onOpenLesson: (l: Lesson) => void;
  onJoin: (l: Lesson) => void;
  showSaturday?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

function getWeekStart(anchor: Date): Date {
  const day = anchor.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const d = new Date(anchor);
  d.setDate(anchor.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function TodayScreen({
  lessons,
  now,
  selectedDate,
  onSelectDate,
  onOpenLesson,
  onJoin,
  showSaturday,
  loading = false,
  error = null,
  onRetry,
}: TodayScreenProps) {
  const { haptic } = useTelegram();
  const isDesktop = useIsDesktop();
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  const dayLessons = useMemo(() => {
    return lessons
      .filter((l) => isSameDay(new Date(l.start), selectedDate))
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }, [lessons, selectedDate]);

  const weekStart = getWeekStart(selectedDate);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + (showSaturday ? 5 : 4));

  const shiftWeek = useCallback(
    (delta: number) => {
      haptic('light');
      const next = new Date(selectedDate);
      next.setDate(selectedDate.getDate() + delta * 7);
      onSelectDate(next);
    },
    [selectedDate, onSelectDate, haptic],
  );

  const shiftDay = useCallback(
    (delta: number) => {
      haptic('light');
      const next = new Date(selectedDate);
      next.setDate(selectedDate.getDate() + delta);
      onSelectDate(next);
    },
    [selectedDate, onSelectDate, haptic],
  );

  const daySwipeRef = useHorizontalSwipe<HTMLDivElement>({
    onLeft: () => shiftDay(1),
    onRight: () => shiftDay(-1),
  });

  const weekSwipeRef = useHorizontalSwipe<HTMLDivElement>({
    onLeft: () => shiftWeek(1),
    onRight: () => shiftWeek(-1),
  });

  const isToday = isSameDay(selectedDate, now);
  const title = isToday ? 'Сьогодні' : formatDateFull(selectedDate).split(',')[0];

  const dayList = (
    <div ref={daySwipeRef} className="min-h-[200px]">
      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-xs glass-subtle animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-8 text-center">
          <div className="text-4xl mb-3">⚠️</div>
          <p className="text-app-text-secondary mb-3">{error}</p>
          {onRetry && (
            <button
              onClick={() => { haptic('light'); onRetry(); }}
              className="h-9 px-4 rounded-xs bg-app-primary text-white text-[14px] font-medium"
            >
              Спробувати ще раз
            </button>
          )}
        </div>
      ) : dayLessons.length === 0 ? (
        <div className="mt-8 text-center">
          <div className="text-4xl mb-3">📭</div>
          <p className="text-app-text-secondary">Пар на цей день немає</p>
        </div>
      ) : (
        (() => {
          const nowLinePos = isToday
            ? dayLessons.findIndex((l) => new Date(l.start) > now) === -1
              ? dayLessons.length
              : dayLessons.findIndex((l) => new Date(l.start) > now)
            : -1;
          const hasLive = dayLessons.some(
            (l) => !l.cancelled && new Date(l.start) <= now && new Date(l.end) > now,
          );
          const showNowLine = isToday && !hasLive;

          return (
            <div className="space-y-2.5">
              {showNowLine && nowLinePos === 0 && <NowLine now={now} />}
              {dayLessons.map((lesson, idx) => (
                <div key={lesson._id}>
                  <LessonCard
                    lesson={lesson}
                    now={now}
                    onClick={() => onOpenLesson(lesson)}
                    onJoin={() => onJoin(lesson)}
                  />
                  {showNowLine && nowLinePos === idx + 1 && (
                    <div className="pt-2.5"><NowLine now={now} /></div>
                  )}
                </div>
              ))}
            </div>
          );
        })()
      )}
    </div>
  );

  const header = (
    <>
      <div className="flex items-start justify-between mb-3 gap-2">
        <div className="min-w-0">
          <h2 className="text-[28px] font-bold text-app-text leading-tight truncate">{title}</h2>
          <p className="text-[13px] text-app-text-muted mt-0.5">
            {selectedDate.getDate()} {MONTHS_GEN[selectedDate.getMonth()]} · {dayLessons.length} {pluralPari(dayLessons.length)}
          </p>
        </div>
        <button
          onClick={() => haptic('light')}
          className="shrink-0 flex items-center gap-1.5 h-8 px-2.5 rounded-xs glass-subtle text-[12px] text-app-text-secondary active:bg-white/8"
        >
          <RefreshIcon />
          <span className="tabular-nums">{formatTime(now)}</span>
        </button>
      </div>

      {!isDesktop && (
        <>
          <div className="flex items-center justify-between mb-3 h-9 px-1 rounded-xs glass-subtle">
            <button
              onClick={() => shiftWeek(-1)}
              className="w-8 h-8 flex items-center justify-center text-app-text-secondary active:text-app-text"
              aria-label="Попередній тиждень"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              onClick={() => { haptic('light'); setMonthSheetOpen(true); }}
              className="text-[13px] font-medium text-app-text tabular-nums px-3 py-1 rounded active:bg-white/5"
            >
              {formatDateRange(weekStart, weekEnd)}
            </button>
            <button
              onClick={() => shiftWeek(1)}
              className="w-8 h-8 flex items-center justify-center text-app-text-secondary active:text-app-text"
              aria-label="Наступний тиждень"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <div ref={weekSwipeRef} className="mb-4 -mx-4">
            <WeekStrip
              selected={selectedDate}
              onSelect={onSelectDate}
              showSaturday={showSaturday}
            />
          </div>
        </>
      )}
    </>
  );

  if (isDesktop) {
    const weekDates = Array.from({ length: showSaturday ? 6 : 5 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return d;
    });

    return (
      <div>
        {loading ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-xs glass-subtle animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-8 text-center">
            <div className="text-4xl mb-3">⚠️</div>
            <p className="text-app-text-secondary mb-3">{error}</p>
            {onRetry && (
              <button
                onClick={() => { haptic('light'); onRetry(); }}
                className="h-9 px-4 rounded-xs bg-app-primary text-white text-[14px] font-medium"
              >
                Спробувати ще раз
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {weekDates.map((d) => {
              const dayItems = lessons
                .filter((l) => isSameDay(new Date(l.start), d))
                .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
              const dIsToday = isSameDay(d, now);
              const hasLive = dayItems.some(
                (l) => !l.cancelled && new Date(l.start) <= now && new Date(l.end) > now,
              );
              const nowLinePos = dIsToday
                ? dayItems.findIndex((l) => new Date(l.start) > now) === -1
                  ? dayItems.length
                  : dayItems.findIndex((l) => new Date(l.start) > now)
                : -1;
              const showNowLine = dIsToday && !hasLive;

              return (
                <section key={d.toISOString()}>
                  <div className="flex items-baseline gap-3 mb-2.5 px-1">
                    <h3
                      className={`text-[16px] font-semibold ${
                        dIsToday ? 'text-app-primary-accent' : 'text-app-text'
                      }`}
                    >
                      {formatDateFull(d).split(',')[0]}
                    </h3>
                    <span className="text-[12px] text-app-text-muted tabular-nums">
                      {d.getDate()} {MONTHS_GEN[d.getMonth()]} · {dayItems.length} {pluralPari(dayItems.length)}
                    </span>
                  </div>
                  {dayItems.length === 0 ? (
                    <div className="text-[13px] text-app-text-muted/60 px-1 py-3">
                      — вільно —
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {showNowLine && nowLinePos === 0 && <NowLine now={now} />}
                      {dayItems.map((lesson, idx) => (
                        <div key={lesson._id}>
                          <LessonCard
                            lesson={lesson}
                            now={now}
                            onClick={() => onOpenLesson(lesson)}
                            onJoin={() => onJoin(lesson)}
                          />
                          {showNowLine && nowLinePos === idx + 1 && (
                            <div className="pt-2.5"><NowLine now={now} /></div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="px-4 pt-safe pb-4">
      {header}
      {dayList}

      {monthSheetOpen && (
        <MonthSheet
          anchorDate={selectedDate}
          selectedDate={selectedDate}
          lessons={lessons}
          onClose={() => setMonthSheetOpen(false)}
          onSelectDate={onSelectDate}
        />
      )}
    </div>
  );
}

function RefreshIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 12C4 7.58 7.58 4 12 4C14.5 4 16.73 5.15 18.2 7M20 4V8H16M20 12C20 16.42 16.42 20 12 20C9.5 20 7.27 18.85 5.8 17M4 20V16H8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
