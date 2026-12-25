import type { LessonType } from '../types';

const CONFIG: Record<LessonType, { label: string; color: string; bg: string }> = {
  lecture: { label: 'Лекція', color: 'text-lesson-lecture', bg: 'bg-lesson-lecture-bg' },
  lab: { label: 'Лабораторна', color: 'text-lesson-lab', bg: 'bg-lesson-lab-bg' },
  practice: { label: 'Практика', color: 'text-lesson-practice', bg: 'bg-lesson-practice-bg' },
  consultation: { label: 'Консультація', color: 'text-lesson-consultation', bg: 'bg-lesson-consultation-bg' },
};

export function LessonTypeBadge({ type }: { type: LessonType }) {
  const cfg = CONFIG[type];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-2xs text-[11px] font-semibold ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  );
}

export function LiveBadge({ minutesLeft }: { minutesLeft: number }) {
  return (
    <>
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-app-primary-accent">
        <span className="w-1.5 h-1.5 rounded-full bg-app-primary-accent animate-pulse-tg" />
        Йде зараз
      </span>
      <span className="text-[11px] text-app-text-muted">ще {minutesLeft} хв</span>
    </>
  );
}
