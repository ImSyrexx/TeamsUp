import type { Lesson } from '../types';
import { LessonTypeBadge, LiveBadge } from './LessonTypeBadge';
import { formatTime, lessonStatus } from '../lib/format';
import { useTelegram } from '../hooks/useTelegram';

interface LessonCardProps {
  lesson: Lesson;
  now: Date;
  onClick: () => void;
  onJoin?: () => void;
}

export function LessonCard({ lesson, now, onClick, onJoin }: LessonCardProps) {
  const { haptic } = useTelegram();
  const start = new Date(lesson.start);
  const end = new Date(lesson.end);
  const status = lessonStatus(now, start, end);
  const isLive = status.state === 'live' && !lesson.cancelled;
  const isPast = status.state === 'past';
  const isCancelled = !!lesson.cancelled;

  const handleJoin = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic('medium');
    onJoin?.();
  };

  return (
    <button
      onClick={() => { haptic('light'); onClick(); }}
      className={`w-full text-left rounded-md glass card-hover transition-all hover:bg-white/[0.02] hover:border-white/15 ${
        isLive ? 'shadow-tg-live' : ''
      } ${isCancelled ? 'opacity-40 grayscale' : isPast ? 'opacity-55' : ''}`}
    >
      <div className="flex p-3.5 gap-3">
        <div className="flex flex-col items-start w-[52px] shrink-0 pt-0.5">
          <span className={`text-[15px] font-semibold tabular-nums ${isCancelled ? 'text-app-text-muted line-through' : 'text-app-text'}`}>
            {formatTime(start)}
          </span>
          <span className="text-[12px] text-app-text-muted tabular-nums">
            {formatTime(end)}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <LessonTypeBadge type={lesson.type} />
            {isLive && <LiveBadge minutesLeft={status.minutesLeft!} />}
            {isCancelled && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-app-text-muted/20 text-app-text-muted uppercase tracking-wider">
                Скасовано
              </span>
            )}
          </div>
          <h3 className={`text-[15px] font-semibold leading-tight mb-1 ${isCancelled ? 'text-app-text-muted line-through' : 'text-app-text'}`}>
            {lesson.title}
          </h3>
          <p className="text-[12px] text-app-text-secondary leading-snug truncate">
            {[lesson.teacher, isPhysicalLocation(lesson.location) ? lesson.location : null]
              .filter((s) => s && s !== '—')
              .join(' · ')}
          </p>
        </div>
      </div>

      {isLive && (
        <div className="px-3.5 pb-3.5">
          <div className="relative h-1 rounded-full bg-white/8 overflow-hidden mb-2.5">
            <div
              className="absolute inset-y-0 left-0 bg-app-primary rounded-full transition-all"
              style={{ width: `${Math.round((status.progress ?? 0) * 100)}%` }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-app-primary shadow-tg-button"
              style={{ left: `calc(${Math.round((status.progress ?? 0) * 100)}% - 4px)` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-app-text-muted mb-3 tabular-nums">
            <span>{formatTime(start)}</span>
            <span className="text-app-text">{formatTime(now)}</span>
            <span>{formatTime(end)}</span>
          </div>
          {lesson.teamsJoinUrl && (
            <button
              onClick={handleJoin}
              className="w-full h-11 rounded-xs bg-app-primary text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-tg-button active:bg-app-primary-hover transition-colors"
            >
              <CameraIcon />
              Приєднатися
            </button>
          )}
        </div>
      )}
    </button>
  );
}

function isPhysicalLocation(loc?: string | null): boolean {
  if (!loc) return false;
  const lowered = loc.toLowerCase().trim();
  return lowered !== 'онлайн' && lowered !== 'online' && lowered !== '—' && lowered !== '-';
}

export function CameraIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="2.5" y="6" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16.5 10L21 7.5V16.5L16.5 14" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
