import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson } from '../types';
import { useTelegram } from '../hooks/useTelegram';

interface MonthSheetProps {
  anchorDate: Date;
  selectedDate: Date;
  lessons: Lesson[];
  onClose: () => void;
  onSelectDate: (d: Date) => void;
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

export function MonthSheet({
  anchorDate,
  selectedDate,
  lessons,
  onClose,
  onSelectDate,
}: MonthSheetProps) {
  const { haptic, selectionChanged, disableVerticalSwipes, enableVerticalSwipes } = useTelegram();
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1));
  const [dragY, setDragY] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const dragYRef = useRef(0);
  const CLOSE_THRESHOLD = 100;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    disableVerticalSwipes();
    return () => {
      document.body.style.overflow = prev;
      enableVerticalSwipes();
    };
  }, [disableVerticalSwipes, enableVerticalSwipes]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const onStart = (e: TouchEvent) => {
      if (el.scrollTop > 0) return;
      dragStartY.current = e.touches[0].clientY;
      dragYRef.current = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (dragStartY.current === null) return;
      const dy = e.touches[0].clientY - dragStartY.current;
      if (dy > 0) {
        e.preventDefault();
        dragYRef.current = dy;
        setDragY(dy);
      }
    };
    const onEnd = () => {
      if (dragStartY.current === null) return;
      if (dragYRef.current > CLOSE_THRESHOLD) onClose();
      else {
        setDragY(0);
        dragYRef.current = 0;
      }
      dragStartY.current = null;
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [onClose]);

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

  const handlePickDay = (date: Date) => {
    selectionChanged();
    onSelectDate(date);
    onClose();
  };

  const today = new Date();
  const monthLabel = `${MONTHS_NOM[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-backdrop-in"
        onClick={onClose}
      />
      <div
        ref={sheetRef}
        className="relative glass-strong rounded-t-xl max-h-[92vh] overflow-y-auto pb-safe animate-sheet-in shadow-tg-sheet touch-pan-y"
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY === 0 ? 'transform 0.2s ease-out' : 'none',
        }}
      >
        <div className="pt-3 pb-2 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        <div className="px-4 pb-6">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => shiftMonth(-1)}
              className="w-9 h-9 flex items-center justify-center rounded-full text-app-text-secondary active:bg-white/5"
              aria-label="Попередній місяць"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h2 className="text-[17px] font-semibold text-app-text">{monthLabel}</h2>
            <button
              onClick={() => shiftMonth(1)}
              className="w-9 h-9 flex items-center justify-center rounded-full text-app-text-secondary active:bg-white/5"
              aria-label="Наступний місяць"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAY_HEADERS.map((d, i) => (
              <div
                key={d}
                className={`text-center text-[11px] font-semibold py-1 ${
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

              return (
                <button
                  key={date.toISOString()}
                  onClick={() => handlePickDay(date)}
                  className={`aspect-square rounded-xs flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isSelected
                      ? 'bg-app-primary text-white'
                      : isToday
                      ? 'bg-app-primary/15'
                      : 'active:bg-white/5'
                  }`}
                >
                  <span
                    className={`text-[15px] tabular-nums ${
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
                      className={`w-1 h-1 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-app-primary'
                      }`}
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
              onClose();
            }}
            className="w-full mt-5 h-11 rounded-xs glass-subtle text-app-text-secondary text-[14px] font-medium active:bg-white/8"
          >
            Сьогодні
          </button>
        </div>
      </div>
    </div>
  );
}
