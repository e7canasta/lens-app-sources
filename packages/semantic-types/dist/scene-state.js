/**
 * Scene State Types (State-based, Frame t replaces Frame t-1)
 *
 * These represent the CURRENT state of the scene.
 * When a new frame arrives, it completely replaces the previous one.
 * If no new frame arrives, we keep rendering the last known state.
 *
 * Source: Digital Twin / Gemelo Digital
 * Consumer: Lens (read-only observer)
 */
// ============================================================================
// HELPERS
// ============================================================================
/** Check geometry type */
export function isPolygonGeometry(g) {
    return g.type === 'polygon';
}
export function isRectGeometry(g) {
    return g.type === 'rect';
}
export function isCircleGeometry(g) {
    return g.type === 'circle';
}
export function isPointGeometry(g) {
    return g.type === 'point';
}
/** Get bounding box of any geometry */
export function getGeometryBounds(g) {
    switch (g.type) {
        case 'rect':
            return g.bounds;
        case 'circle':
            return {
                x: g.center.x - g.radius,
                y: g.center.y - g.radius,
                width: g.radius * 2,
                height: g.radius * 2
            };
        case 'polygon': {
            const xs = g.points.map(p => p.x);
            const ys = g.points.map(p => p.y);
            const minX = Math.min(...xs);
            const minY = Math.min(...ys);
            return {
                x: minX,
                y: minY,
                width: Math.max(...xs) - minX,
                height: Math.max(...ys) - minY
            };
        }
        case 'point':
            return {
                x: g.position.x,
                y: g.position.y,
                width: 0,
                height: 0
            };
    }
}
/** Get centroid of any geometry */
export function getGeometryCentroid(g) {
    switch (g.type) {
        case 'rect':
            return {
                x: g.bounds.x + g.bounds.width / 2,
                y: g.bounds.y + g.bounds.height / 2
            };
        case 'circle':
            return g.center;
        case 'polygon': {
            const n = g.points.length;
            return {
                x: g.points.reduce((sum, p) => sum + p.x, 0) / n,
                y: g.points.reduce((sum, p) => sum + p.y, 0) / n
            };
        }
        case 'point':
            return g.position;
    }
}
//# sourceMappingURL=scene-state.js.map