import { useEffect, useRef, useState } from 'react';
import type { Lesson } from '../types';
import { LessonTypeBadge, LiveBadge } from './LessonTypeBadge';
import { Toggle } from './Toggle';
import { api } from '../lib/api';
import { formatTime, lessonStatus } from '../lib/format';
import { useTelegram } from '../hooks/useTelegram';
import { CameraIcon } from './LessonCard';

interface LessonSheetProps {
  lesson: Lesson | null;
  now: Date;
  reminderMinutes: number;
  isReminderOn: boolean;
  onReminderChange: (on: boolean) => void;
  onClose: () => void;
  onJoin: (lesson: Lesson) => void;
}

function isTodayDate(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isPhysicalLocation(loc?: string | null): boolean {
  if (!loc) return false;
  const lowered = loc.toLowerCase().trim();
  return lowered !== 'онлайн' && lowered !== 'online' && lowered !== '—' && lowered !== '-';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? '').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

export function LessonSheet({
  lesson,
  now,
  reminderMinutes,
  isReminderOn,
  onReminderChange,
  onClose,
  onJoin,
}: LessonSheetProps) {
  const { haptic, openLink, disableVerticalSwipes, enableVerticalSwipes } = useTelegram();
  const [copied, setCopied] = useState(false);
  const [dragY, setDragY] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const dragYRef = useRef(0);
  const CLOSE_THRESHOLD = 100;

  useEffect(() => {
    if (!lesson) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    disableVerticalSwipes();
    setDragY(0);
    dragYRef.current = 0;
    return () => {
      document.body.style.overflow = prev;
      enableVerticalSwipes();
    };
  }, [lesson, disableVerticalSwipes, enableVerticalSwipes]);

  // Attach non-passive touch listeners so we can preventDefault() and stop the
  // page underneath from scrolling when the user drags the sheet.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || !lesson) return;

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
      if (dragYRef.current > CLOSE_THRESHOLD) {
        onClose();
      } else {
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
  }, [lesson, onClose]);

  if (!lesson) return null;

  const start = new Date(lesson.start);
  const end = new Date(lesson.end);
  const status = lessonStatus(now, start, end);
  const isLive = status.state === 'live';
  const dayLabel = isTodayDate(start, now)
    ? 'сьогодні'
    : start.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });

  const teamsShort = lesson.teamsJoinUrl
    ? lesson.teamsJoinUrl.replace(/^https?:\/\//, '').slice(0, 32) + '…'
    : '';

  const handleCopy = async () => {
    if (!lesson.teamsJoinUrl) return;
    haptic('light');
    try {
      await navigator.clipboard.writeText(lesson.teamsJoinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const handleAddToCalendar = async () => {
    haptic('light');
    try {
      openLink(await api.getIcsUrl({ lessonId: lesson._id }));
    } catch (err) {
      console.warn('calendar export failed:', err);
    }
  };

  const handleJoin = () => {
    haptic('medium');
    onJoin(lesson);
  };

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

        <div className="px-5 pb-5">
          <div className="flex items-center gap-2 flex-wrap mb-3">
            <LessonTypeBadge type={lesson.type} />
            {isLive && <LiveBadge minutesLeft={status.minutesLeft!} />}
          </div>

          <h2 className="text-[22px] font-bold text-app-text leading-tight mb-4">
            {lesson.title}
          </h2>

          <div className="space-y-3 mb-5">
            <Row icon={<ClockIcon />}>
              <span className="tabular-nums">{formatTime(start)}–{formatTime(end)}</span>
              <span className="text-app-text-muted"> · {dayLabel}</span>
            </Row>
            {isPhysicalLocation(lesson.location) && (
              <Row icon={<LocationIcon />}>{lesson.location}</Row>
            )}
            <Row icon={<AvatarIcon initials={getInitials(lesson.teacher || '')} />}>
              {lesson.teacher || 'Викладач не вказаний'}
            </Row>
          </div>

          {lesson.teamsJoinUrl && (
            <button
              onClick={handleCopy}
              className="w-full flex items-center gap-3 p-3 rounded-xs glass-subtle mb-4 active:bg-app-surface-2"
            >
              <LinkIcon />
              <div className="flex-1 text-left min-w-0">
                <p className="text-[11px] text-app-text-muted mb-0.5">
                  {copied ? 'Скопійовано!' : 'посилання Teams'}
                </p>
                <p className="text-[13px] text-app-text-secondary truncate font-mono">
                  {teamsShort}
                </p>
              </div>
              <CopyIcon />
            </button>
          )}

          <div className="flex items-center justify-between p-3 rounded-xs glass-subtle mb-5">
            <div className="flex-1 min-w-0 mr-3">
              <p className="text-[14px] font-medium text-app-text">
                Нагадати за {reminderMinutes} хв
              </p>
              <p className="text-[11px] text-app-text-muted mt-0.5">сповіщення від бота</p>
            </div>
            <Toggle checked={isReminderOn} onChange={onReminderChange} label="Нагадування" />
          </div>

          <div className="space-y-2.5">
            {lesson.teamsJoinUrl && (
              <button
                onClick={handleJoin}
                className="w-full h-12 rounded-xs bg-app-primary text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-tg-button active:bg-app-primary-hover transition-colors"
              >
                <CameraIcon />
                Приєднатися до зустрічі
              </button>
            )}
            <button
              onClick={handleAddToCalendar}
              className="w-full h-11 rounded-xs glass-subtle text-app-text-secondary font-medium text-[14px] flex items-center justify-center gap-2 active:bg-white/8"
            >
              <CalendarPlusIcon />
              Додати в календар
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[14px] text-app-text">
      <span className="shrink-0">{icon}</span>
      <span className="flex-1 min-w-0">{children}</span>
    </div>
  );
}

function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 7.5V12L15 14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M12 22C16 18 20 14.5 20 10C20 5.58 16.42 2 12 2C7.58 2 4 5.58 4 10C4 14.5 8 18 12 22Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function AvatarIcon({ initials }: { initials: string }) {
  return (
    <div className="w-8 h-8 rounded-full bg-app-primary/25 text-app-primary-accent flex items-center justify-center text-[12px] font-semibold">
      {initials || '—'}
    </div>
  );
}

function LinkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-app-primary-accent shrink-0">
      <path d="M10 14C11.6569 15.6569 14.3431 15.6569 16 14L19 11C20.6569 9.34315 20.6569 6.65685 19 5C17.3431 3.34315 14.6569 3.34315 13 5L11.5 6.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M14 10C12.3431 8.34315 9.65685 8.34315 8 10L5 13C3.34315 14.6569 3.34315 17.3431 5 19C6.65685 20.6569 9.34315 20.6569 11 19L12.5 17.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-app-text-muted shrink-0">
      <rect x="8" y="8" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M16 8V6C16 4.9 15.1 4 14 4H6C4.9 4 4 4.9 4 6V14C4 15.1 4.9 16 6 16H8" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function CalendarPlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3.5 9H20.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 3V6M16 3V6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 12V17M9.5 14.5H14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
