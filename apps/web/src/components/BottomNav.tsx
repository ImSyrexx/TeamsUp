import type { Screen } from '../types';
import { useTelegram } from '../hooks/useTelegram';
import { useIsDesktop } from '../hooks/useMediaQuery';

interface BottomNavProps {
  screen: Screen;
  onChange: (s: Screen) => void;
}

export function BottomNav({ screen, onChange }: BottomNavProps) {
  const { selectionChanged } = useTelegram();
  const isDesktop = useIsDesktop();

  const go = (s: Screen) => {
    if (s === screen) return;
    selectionChanged();
    onChange(s);
  };

  if (isDesktop) {
    return (
      <nav className="fixed top-4 right-4 z-40">
        <div className="glass-strong rounded-full flex items-stretch h-10 overflow-hidden shadow-tg-menu">
          <TabButton
            active={screen === 'today'}
            onClick={() => go('today')}
            label="Розклад"
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M8 3V6M16 3V6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            }
          />
          <TabButton
            active={screen === 'settings'}
            onClick={() => go('settings')}
            label="Налаштування"
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M19.4 15A1.65 1.65 0 0 0 20 13.5V10.5A1.65 1.65 0 0 0 19.4 9M4.6 9A1.65 1.65 0 0 0 4 10.5V13.5A1.65 1.65 0 0 0 4.6 15M15 4.6A1.65 1.65 0 0 0 13.5 4H10.5A1.65 1.65 0 0 0 9 4.6M9 19.4A1.65 1.65 0 0 0 10.5 20H13.5A1.65 1.65 0 0 0 15 19.4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            }
          />
        </div>
      </nav>
    );
  }

  return (
    <nav
      className="fixed left-0 right-0 bottom-0 z-40 pb-safe"
      style={{ paddingLeft: 'max(env(safe-area-inset-left), 0.5rem)', paddingRight: 'max(env(safe-area-inset-right), 0.5rem)' }}
    >
      <div className="mx-auto max-w-md px-3 pb-2">
        <div className="glass-strong rounded-full flex items-stretch h-14 overflow-hidden shadow-tg-menu">
          <TabButton
            active={screen === 'today'}
            onClick={() => go('today')}
            label="Розклад"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M8 3V6M16 3V6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            }
          />
          <TabButton
            active={screen === 'settings'}
            onClick={() => go('settings')}
            label="Налаштування"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M19.4 15A1.65 1.65 0 0 0 20 13.5V10.5A1.65 1.65 0 0 0 19.4 9M4.6 9A1.65 1.65 0 0 0 4 10.5V13.5A1.65 1.65 0 0 0 4.6 15M15 4.6A1.65 1.65 0 0 0 13.5 4H10.5A1.65 1.65 0 0 0 9 4.6M9 19.4A1.65 1.65 0 0 0 10.5 20H13.5A1.65 1.65 0 0 0 15 19.4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            }
          />
        </div>
      </div>
    </nav>
  );
}

function TabButton({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 px-4 transition-colors ${
        active
          ? 'text-app-primary-accent'
          : 'text-app-text-muted hover:text-app-text active:text-app-text-secondary'
      }`}
    >
      <span>{icon}</span>
      <span className="text-[13px] font-medium whitespace-nowrap">{label}</span>
    </button>
  );
}
