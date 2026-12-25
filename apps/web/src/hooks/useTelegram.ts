import { useCallback, useEffect, useState } from 'react';
import type { TelegramWebApp, TelegramUser } from '../types';

type Scheme = 'light' | 'dark';

export function useTelegram() {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [colorScheme, setColorScheme] = useState<Scheme>('dark');

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg) {
      const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
      setColorScheme(prefersLight ? 'light' : 'dark');
      return;
    }

    tg.ready();
    tg.expand();
    try {
      tg.requestFullscreen?.();
    } catch {
      // ignore — older Telegram versions don't support fullscreen
    }
    setColorScheme(tg.colorScheme === 'light' ? 'light' : 'dark');
    setWebApp(tg);
    setUser(tg.initDataUnsafe.user ?? null);

    const applyInsets = () => {
      const s = tg.safeAreaInset ?? { top: 0, bottom: 0, left: 0, right: 0 };
      const c = tg.contentSafeAreaInset ?? { top: 0, bottom: 0, left: 0, right: 0 };
      const root = document.documentElement.style;
      root.setProperty('--tg-safe-top', `${s.top + c.top}px`);
      root.setProperty('--tg-safe-bottom', `${s.bottom + c.bottom}px`);
      root.setProperty('--tg-safe-left', `${s.left + c.left}px`);
      root.setProperty('--tg-safe-right', `${s.right + c.right}px`);
    };
    applyInsets();

    const onThemeChanged = () => {
      setColorScheme(tg.colorScheme === 'light' ? 'light' : 'dark');
    };
    tg.onEvent?.('themeChanged', onThemeChanged);
    tg.onEvent?.('safeAreaChanged', applyInsets);
    tg.onEvent?.('contentSafeAreaChanged', applyInsets);
    tg.onEvent?.('fullscreenChanged', applyInsets);
    return () => {
      tg.offEvent?.('themeChanged', onThemeChanged);
      tg.offEvent?.('safeAreaChanged', applyInsets);
      tg.offEvent?.('contentSafeAreaChanged', applyInsets);
      tg.offEvent?.('fullscreenChanged', applyInsets);
    };
  }, []);

  const setChromeColor = useCallback((color: string) => {
    webApp?.setHeaderColor(color);
    webApp?.setBackgroundColor(color);
  }, [webApp]);

  const haptic = useCallback((style: 'light' | 'medium' | 'heavy' = 'light') => {
    webApp?.HapticFeedback?.impactOccurred(style);
  }, [webApp]);

  const selectionChanged = useCallback(() => {
    webApp?.HapticFeedback?.selectionChanged();
  }, [webApp]);

  const openLink = useCallback((url: string) => {
    if (webApp) webApp.openLink(url);
    else window.open(url, '_blank');
  }, [webApp]);

  const close = useCallback(() => webApp?.close(), [webApp]);

  const disableVerticalSwipes = useCallback(() => {
    webApp?.disableVerticalSwipes?.();
  }, [webApp]);

  const enableVerticalSwipes = useCallback(() => {
    webApp?.enableVerticalSwipes?.();
  }, [webApp]);

  return {
    webApp,
    user,
    colorScheme,
    setChromeColor,
    haptic,
    selectionChanged,
    openLink,
    close,
    disableVerticalSwipes,
    enableVerticalSwipes,
  };
}
