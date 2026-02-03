import type { ReactNode, HTMLAttributes } from 'react';

export type OrnamentPosition = 
  | 'bottom' 
  | 'bottom-right' 
  | 'bottom-left' 
  | 'top-right';

export interface OrnamentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  position?: OrnamentPosition;
  visible?: boolean;
}

/**
 * Ornament - Floating toolbar component (visionOS pattern)
 * 
 * Ornaments are floating UI elements that typically anchor to the
 * bottom edge of windows/views. They contain contextual actions
 * and auto-hide when not needed.
 * 
 * Design principles:
 * - Positioned in peripheral vision (not central content)
 * - Heavy backdrop blur for readability
 * - Animate in/out smoothly
 */
export function Ornament({
  children,
  position = 'bottom',
  visible = true,
  className = '',
  ...props
}: OrnamentProps) {
  const classes = [
    'ornament',
    `ornament--${position}`,
    !visible && 'ornament--hidden',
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
