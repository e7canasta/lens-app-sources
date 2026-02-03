import type { HTMLAttributes } from 'react';

export type StatusType = 'active' | 'warning' | 'danger' | 'idle';

export interface StatusIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  status: StatusType;
  label?: string;
  pulse?: boolean;
}

/**
 * StatusIndicator - Animated status dot with optional label
 * 
 * Used to show connection state, live status, etc.
 * Dot animates with pulse/breathe effect when active.
 */
export function StatusIndicator({
  status,
  label,
  pulse = true,
  className = '',
  ...props
}: StatusIndicatorProps) {
  const dotClasses = [
    'status-indicator__dot',
    `status-indicator__dot--${status}`,
    pulse && status === 'active' && 'animate-pulse',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`status-indicator ${className}`} {...props}>
      <span className={dotClasses} />
      {label && <span className="status-indicator__label">{label}</span>}
    </div>
  );
}

/**
 * Helper to get status from connection state
 */
export function getConnectionStatus(
  isConnected: boolean,
  isConnecting: boolean,
  hasError: boolean
): StatusType {
  if (hasError) return 'danger';
  if (isConnecting) return 'warning';
  if (isConnected) return 'active';
  return 'idle';
}
