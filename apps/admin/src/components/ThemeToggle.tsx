import { Moon, Monitor, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../theme';

const LABEL: Record<ThemePreference, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

const NEXT: Record<ThemePreference, string> = {
  light: 'Switch to dark',
  dark: 'Switch to system',
  system: 'Switch to light',
};

/** Compact control: cycles light → dark → system. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { preference, cycle } = useTheme();
  const Icon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  return (
    <button
      type="button"
      className={`theme-toggle ${className}`.trim()}
      onClick={cycle}
      title={`${LABEL[preference]} · ${NEXT[preference]}`}
      aria-label={`Theme: ${LABEL[preference]}. ${NEXT[preference]}`}
    >
      <Icon size={18} aria-hidden />
      <span className="theme-toggle-label">{LABEL[preference]}</span>
    </button>
  );
}
