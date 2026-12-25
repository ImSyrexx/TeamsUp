import { useTelegram } from '../hooks/useTelegram';

interface ToggleProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}

export function Toggle({ checked, onChange, label }: ToggleProps) {
  const { haptic } = useTelegram();

  const handleClick = () => {
    haptic('light');
    onChange(!checked);
  };

  return (
    <button
      onClick={handleClick}
      className={`tg-switch ${checked ? 'on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
    />
  );
}
