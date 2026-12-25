import { useMemo, useState } from 'react';
import type { Lesson } from '../types';
import { useTelegram } from '../hooks/useTelegram';

interface MonthCalendarProps {
  selectedDate: Date;
  lessons: Lesson[];
  onSelectDate: (d: Date) => void;
  /** Range (inclusive) of days that belong to the currently-viewed week */
  weekStart?: Date;
  weekEnd?: Date;
}

const MONTHS_NOM = [
  'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
];
const DAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function getMonthGrid(anchor: Date): Date[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const dow = firstOfMonth.getDay();
  const offset = dow === 0 ? 6 : dow - 1;
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - offset);
  gridStart.setHours(0, 0, 0, 0);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push(d);
  }
  return days;
}

export function MonthCalendar({ selectedDate, lessons, onSelectDate, weekStart, weekEnd }: MonthCalendarProps) {
  const { haptic, selectionChanged } = useTelegram();
  const [currentMonth, setCurrentMonth] = useState<Date>(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );

  const days = useMemo(() => getMonthGrid(currentMonth), [currentMonth]);
  const lessonCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lessons) {
      const d = new Date(l.start);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [lessons]);

  const shiftMonth = (delta: number) => {
    haptic('light');
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const pickDay = (d: Date) => {
    selectionChanged();
    onSelectDate(d);
  };

  const today = new Date();
  const monthLabel = `${MONTHS_NOM[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;

  return (
    <div className="glass rounded-md p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => shiftMonth(-1)}
          className="w-8 h-8 flex items-center justify-center rounded-full text-app-text-secondary hover:bg-white/5 active:bg-white/10"
          aria-label="Попередній місяць"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h3 className="text-[14px] font-semibold text-app-text">{monthLabel}</h3>
        <button
          onClick={() => shiftMonth(1)}
          className="w-8 h-8 flex items-center justify-center rounded-full text-app-text-secondary hover:bg-white/5 active:bg-white/10"
          aria-label="Наступний місяць"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {DAY_HEADERS.map((d, i) => (
          <div
            key={d}
            className={`text-center text-[10px] font-semibold py-1 ${
              i >= 5 ? 'text-app-text-muted' : 'text-app-text-secondary'
            }`}
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((date) => {
          const inMonth = date.getMonth() === currentMonth.getMonth();
          const isToday = isSameDay(date, today);
          const isSelected = isSameDay(date, selectedDate);
          const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
          const count = lessonCountByDate.get(key) ?? 0;
          const isWeekend = date.getDay() === 0 || date.getDay() === 6;
          const inCurrentWeek =
            !!weekStart && !!weekEnd &&
            date.getTime() >= new Date(weekStart).setHours(0, 0, 0, 0) &&
            date.getTime() <= new Date(weekEnd).setHours(23, 59, 59, 999);

          return (
            <button
              key={date.toISOString()}
              onClick={() => pickDay(date)}
              className={`aspect-square rounded-xs flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isSelected
                  ? 'bg-app-primary text-white'
                  : isToday
                  ? 'bg-app-primary/15 hover:bg-app-primary/25'
                  : inCurrentWeek
                  ? 'bg-app-primary/[0.08] hover:bg-app-primary/15'
                  : 'hover:bg-white/5 active:bg-white/10'
              }`}
            >
              <span
                className={`text-[13px] tabular-nums ${
                  isSelected
                    ? 'font-semibold'
                    : !inMonth
                    ? 'text-app-text-muted/40'
                    : isToday
                    ? 'text-app-primary-accent font-semibold'
                    : isWeekend
                    ? 'text-app-text-muted'
                    : 'text-app-text'
                }`}
              >
                {date.getDate()}
              </span>
              {count > 0 && inMonth && (
                <span
                  className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-app-primary'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      <button
        onClick={() => {
          haptic('light');
          setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
          onSelectDate(today);
        }}
        className="w-full mt-4 h-9 rounded-xs glass-subtle text-app-text-secondary text-[13px] font-medium hover:bg-white/8 active:bg-white/10"
      >
        Сьогодні
      </button>
    </div>
  );
}
