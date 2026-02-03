import type { ReactNode, HTMLAttributes } from 'react';

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  elevated?: boolean;
  interactive?: boolean;
}

/**
 * GlassPanel - Base primitive for Liquid Glass design system
 * 
 * Renders a translucent panel with backdrop blur that adapts to the
 * underlying content (video, images). Based on visionOS glassmorphism.
 */
export function GlassPanel({
  children,
  elevated = false,
  interactive = false,
  className = '',
  ...props
}: GlassPanelProps) {
  const classes = [
    'glass-panel',
    elevated && 'glass-panel--elevated',
    interactive && 'glass-panel--interactive',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}
