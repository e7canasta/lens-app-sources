/**
 * Semantic Types: Inference Layer
 *
 * Types that model what the AI/CV inference server sends.
 * These are PURE DATA types - no rendering logic.
 */
// ============================================================================
// HELPER TYPES
// ============================================================================
/** Extract geometry type from a geometry object */
export function getGeometryType(geometry) {
    return geometry.type;
}
/** Check if geometry is a polygon */
export function isPolygon(geometry) {
    return geometry.type === 'polygon';
}
/** Check if geometry is a rect */
export function isRect(geometry) {
    return geometry.type === 'rect';
}
/** Check if geometry is a circle */
export function isCircle(geometry) {
    return geometry.type === 'circle';
}
/** Check if geometry is a point */
export function isPoint(geometry) {
    return geometry.type === 'point';
}
//# sourceMappingURL=inference.js.map