import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson } from '../types';
import { useTelegram } from '../hooks/useTelegram';
import { api } from '../lib/api';

interface ExportSheetProps {
  lessons: Lesson[];
  onClose: () => void;
}

const MONTHS_NOM = [
  'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
];
const DAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getMonthGrid(anchor: Date): Date[] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const first = new Date(year, month, 1);
  const dow = first.getDay();
  const offset = dow === 0 ? 6 : dow - 1;
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - offset);
  gridStart.setHours(0, 0, 0, 0);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push(d);
  }
  return days;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function ExportSheet({ lessons, onClose }: ExportSheetProps) {
  const { haptic, selectionChanged, openLink, disableVerticalSwipes, enableVerticalSwipes } = useTelegram();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exportFailed, setExportFailed] = useState(false);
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
      else { setDragY(0); dragYRef.current = 0; }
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
      const key = dateKey(d);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [lessons]);

  const toggleDay = (date: Date) => {
    const key = dateKey(date);
    if (!lessonCountByDate.has(key)) return; // no lessons — nothing to toggle
    selectionChanged();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllInMonth = () => {
    haptic('light');
    const inMonth = days.filter((d) => d.getMonth() === currentMonth.getMonth() && lessonCountByDate.has(dateKey(d)));
    const allKeys = new Set(inMonth.map((d) => dateKey(d)));
    const allSelected = inMonth.every((d) => selected.has(dateKey(d)));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) allKeys.forEach((k) => next.delete(k));
      else allKeys.forEach((k) => next.add(k));
      return next;
    });
  };

  const shiftMonth = (delta: number) => {
    haptic('light');
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const doExport = async () => {
    if (selected.size === 0) return;
    haptic('medium');
    setExportFailed(false);
    try {
      openLink(await api.getIcsUrl({ dates: Array.from(selected).sort() }));
      onClose();
    } catch {
      setExportFailed(true);
    }
  };

  const today = new Date();
  const monthLabel = `${MONTHS_NOM[currentMonth.getMonth()]} ${currentMonth.getFullYear()}`;
  const totalLessons = Array.from(selected).reduce((sum, k) => sum + (lessonCountByDate.get(k) ?? 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-backdrop-in" onClick={onClose} />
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

        <div className="px-4 pb-4">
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
              <div key={d} className={`text-center text-[11px] font-semibold py-1 ${i >= 5 ? 'text-app-text-muted' : 'text-app-text-secondary'}`}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((date) => {
              const key = dateKey(date);
              const inMonth = date.getMonth() === currentMonth.getMonth();
              const isToday = isSameDay(date, today);
              const isSelected = selected.has(key);
              const count = lessonCountByDate.get(key) ?? 0;
              const hasLessons = count > 0;
              const isWeekend = date.getDay() === 0 || date.getDay() === 6;

              return (
                <button
                  key={date.toISOString()}
                  onClick={() => toggleDay(date)}
                  disabled={!hasLessons}
                  className={`aspect-square rounded-xs flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isSelected
                      ? 'bg-app-primary text-white'
                      : isToday
                      ? 'bg-app-primary/15'
                      : hasLessons
                      ? 'active:bg-white/5'
                      : ''
                  }`}
                >
                  <span className={`text-[15px] tabular-nums ${
                    isSelected
                      ? 'font-semibold'
                      : !inMonth
                      ? 'text-app-text-muted/30'
                      : isToday
                      ? 'text-app-primary-accent font-semibold'
                      : !hasLessons
                      ? 'text-app-text-muted/50'
                      : isWeekend
                      ? 'text-app-text-muted'
                      : 'text-app-text'
                  }`}>
                    {date.getDate()}
                  </span>
                  {hasLessons && inMonth && (
                    <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-app-primary'}`} />
                  )}
                </button>
              );
            })}
          </div>

          {selected.size > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-[11px] font-bold text-app-text-muted tracking-wider">
                  ОБРАНО ({selected.size})
                </span>
                <button
                  onClick={() => { haptic('light'); setSelected(new Set()); }}
                  className="text-[12px] text-app-danger active:opacity-60"
                >
                  Очистити
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-1">
                {Array.from(selected).sort().map((key) => {
                  const [y, m, d] = key.split('-').map(Number);
                  const dateObj = new Date(y, m - 1, d);
                  const label = dateObj.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' }).replace('.', '');
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        selectionChanged();
                        setSelected((prev) => { const n = new Set(prev); n.delete(key); return n; });
                      }}
                      className="shrink-0 flex items-center gap-1 h-7 px-2.5 rounded-full bg-app-primary/20 text-app-primary-accent text-[12px] font-medium active:bg-app-primary/30"
                    >
                      <span className="tabular-nums">{label}</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M6 6L18 18M6 18L18 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            onClick={selectAllInMonth}
            className="w-full mt-4 h-10 rounded-xs glass-subtle text-app-text-secondary text-[13px] font-medium active:bg-white/8"
          >
            Обрати всі дні місяця
          </button>
        </div>

        <div className="sticky bottom-0 px-4 pt-3 pb-safe glass-strong border-t border-white/5">
          {exportFailed && (
            <p className="text-[13px] text-app-danger text-center mb-2">Не вдалося створити файл. Спробуйте ще раз.</p>
          )}
          <button
            onClick={doExport}
            disabled={selected.size === 0}
            className={`w-full h-12 rounded-xs font-semibold text-[15px] transition-colors ${
              selected.size === 0
                ? 'bg-app-surface-2/40 text-app-text-muted'
                : 'bg-app-primary text-white shadow-tg-button active:bg-app-primary-hover'
            }`}
          >
            {selected.size === 0
              ? 'Оберіть дні'
              : `Експортувати ${selected.size} ${selected.size === 1 ? 'день' : selected.size < 5 ? 'дні' : 'днів'} (${totalLessons} пар)`}
          </button>
        </div>
      </div>
    </div>
  );
}
