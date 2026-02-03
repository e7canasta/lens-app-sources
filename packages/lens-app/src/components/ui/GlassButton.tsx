import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type GlassButtonVariant = 'default' | 'primary' | 'danger' | 'success';
export type GlassButtonSize = 'default' | 'icon' | 'lg';

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  icon?: string;
}

/**
 * GlassButton - Touch-friendly button with glass effect
 * 
 * Follows visionOS design principles:
 * - Minimum 44pt touch target
 * - Subtle hover glow (eye-tracking feedback simulation)
 * - Scale animation on press
 */
export function GlassButton({
  children,
  variant = 'default',
  size = 'default',
  icon,
  className = '',
  ...props
}: GlassButtonProps) {
  const classes = [
    'glass-button',
    variant !== 'default' && `glass-button--${variant}`,
    size !== 'default' && `glass-button--${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button className={classes} {...props}>
      {icon && <span className="glass-button__icon">{icon}</span>}
      {children}
    </button>
  );
}

/**
 * IconButton - Square glass button for icons only
 */
export function IconButton({
  icon,
  className = '',
  size = 'icon',
  ...props
}: Omit<GlassButtonProps, 'children'> & { icon: string }) {
  return (
    <GlassButton size={size} className={className} {...props}>
      {icon}
    </GlassButton>
  );
}
