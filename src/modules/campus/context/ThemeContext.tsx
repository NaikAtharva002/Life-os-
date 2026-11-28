import React, { useCallback } from 'react';
import useStore from '../../../store/useStore';

interface ThemeContextValue {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
}

/**
 * Adapter bridging Campus components' useTheme() calls directly to LIFE OS's unified theme state.
 */
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

export function useTheme(): ThemeContextValue {
  const theme = useStore((s) => (s.settings.theme === 'light' ? 'light' : 'dark'));
  const storeSetTheme = useStore((s) => s.setTheme);

  const setTheme = useCallback(
    (next: 'light' | 'dark') => {
      void storeSetTheme(next);
    },
    [storeSetTheme]
  );

  const toggleTheme = useCallback(() => {
    void storeSetTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, storeSetTheme]);

  return { theme, setTheme, toggleTheme };
}
