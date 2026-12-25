import { useTelegram } from '../hooks/useTelegram';

interface WeekStripProps {
  selected: Date;
  onSelect: (date: Date) => void;
  showSaturday?: boolean;
}

const DAY_LABELS = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function getWeekDates(anchor: Date, showSaturday: boolean): Date[] {
  const day = anchor.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  const count = showSaturday ? 6 : 5;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function WeekStrip({ selected, onSelect, showSaturday = true }: WeekStripProps) {
  const { selectionChanged } = useTelegram();
  const dates = getWeekDates(selected, showSaturday);

  return (
    <div className="flex items-center gap-2 px-4 overflow-x-auto scrollbar-hide">
      {dates.map((date) => {
        const active = isSameDay(date, selected);
        const dayLabel = DAY_LABELS[date.getDay()];
        return (
          <button
            key={date.toISOString()}
            onClick={() => {
              selectionChanged();
              onSelect(date);
            }}
            className={`flex-1 min-w-[46px] py-2 rounded-xs flex flex-col items-center gap-0.5 transition-all card-hover ${
              active
                ? 'bg-app-primary text-white shadow-tg-button'
                : 'glass-subtle text-app-text-secondary'
            }`}
          >
            <span className={`text-[11px] font-medium ${active ? 'opacity-80' : ''}`}>
              {dayLabel}
            </span>
            <span className={`text-[17px] font-semibold ${active ? 'text-white' : 'text-app-text'}`}>
              {date.getDate()}
            </span>
          </button>
        );
      })}
    </div>
  );
}
