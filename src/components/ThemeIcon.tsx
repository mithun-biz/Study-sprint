import React from 'react';
import type { IconProps } from '@tabler/icons-react';

export type IconTone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'default'
  | 'muted'
  | 'on-primary'
  | 'danger'
  | 'success';

interface ThemeIconProps {
  icon: React.ComponentType<IconProps>;
  size?: number;
  tone?: IconTone;
  duotone?: boolean;
  className?: string;
  'aria-hidden'?: boolean;
}

const STROKE_MAP: Record<IconTone, string> = {
  primary: 'var(--primary)',
  secondary: 'var(--secondary)',
  tertiary: 'var(--tertiary)',
  default: 'var(--text-primary)',
  muted: 'var(--text-muted)',
  'on-primary': 'var(--on-primary)',
  danger: 'var(--danger)',
  success: 'var(--success)',
};

const DUOTONE_FILL_MAP: Record<IconTone, string> = {
  primary: 'var(--primary-soft)',
  secondary: 'var(--secondary-soft)',
  tertiary: 'var(--tertiary-soft)',
  default: 'transparent',
  muted: 'transparent',
  'on-primary': 'transparent',
  danger: 'var(--danger-soft)',
  success: 'var(--success-soft)',
};

export function ThemeIcon({
  icon: Icon,
  size = 20,
  tone = 'default',
  duotone = false,
  className = '',
  'aria-hidden': ariaHidden = true,
}: ThemeIconProps) {
  return (
    <Icon
      size={size}
      color={STROKE_MAP[tone]}
      fill={duotone ? DUOTONE_FILL_MAP[tone] : 'none'}
      className={`shrink-0 transition-colors duration-200 ${className}`}
      style={{ strokeWidth: 'var(--icon-stroke)' }}
      aria-hidden={ariaHidden}
    />
  );
}
