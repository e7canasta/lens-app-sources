import { Outlet, Link, useLocation } from '@tanstack/react-router';

/**
 * Shell - Minimal layout wrapper
 * 
 * On Lens page (/): No UI at all - fully immersive
 * On other pages: Back button to return to Lens
 */
export function Shell() {
    const location = useLocation();
    const isLensPage = location.pathname === '/';

    return (
        <div className="shell">
            <Outlet />

            {/* Back to Lens button - only on non-Lens pages */}
            {!isLensPage && (
                <Link to="/" className="shell-back-btn">
                    <span className="shell-back-icon">←</span>
                    <span className="shell-back-label">Back to Lens</span>
                </Link>
            )}
        </div>
    );
}
