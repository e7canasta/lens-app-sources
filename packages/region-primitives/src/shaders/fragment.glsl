// Fragment Shader
// Applies blur/pixelate/grayscale effects to regions
// Supports composing multiple effects in a single pass

precision mediump float;

// Inputs from vertex shader
varying vec2 v_texCoord;

// Uniforms
uniform sampler2D u_videoTexture;
uniform vec2 u_resolution;

// Effect configuration
uniform int u_effectType;      // 0=none, 1=blur, 2=pixelate
uniform float u_blurRadius;
uniform float u_pixelBlockSize;
uniform bool u_inverse;        // If true, apply effect OUTSIDE regions

// Grayscale configuration (can combine with blur/pixelate)
uniform bool u_grayscale;         // Enable grayscale effect
uniform bool u_grayscaleInverse;  // If true, grayscale OUTSIDE regions (color inside)

// Regions (max 32 for performance)
#define MAX_REGIONS 32
uniform int u_regionCount;
uniform int u_regionTypes[MAX_REGIONS];     // 0=rect, 1=circle, 2=polygon
uniform vec4 u_regionBounds[MAX_REGIONS];   // For rect/polygon: (x, y, width, height), for circle: (cx, cy, radius, 0)

// Helper: Check if point is inside rectangle
bool isInsideRect(vec2 uv, vec4 bounds) {
    return uv.x >= bounds.x && uv.x <= bounds.x + bounds.z &&
           uv.y >= bounds.y && uv.y <= bounds.y + bounds.w;
}

// Helper: Check if point is inside circle
bool isInsideCircle(vec2 uv, vec4 circleData) {
    vec2 center = circleData.xy;
    float radius = circleData.z;
    float dist = distance(uv, center);
    return dist <= radius;
}

// Helper: Point-in-polygon test (using bounding box approximation for WebGL 1.0 compatibility)
// Full polygon testing requires dynamic indexing not supported in WebGL 1.0
// So we use the polygon's bounding box stored in u_regionBounds
bool isInsidePolygonBounds(vec2 point, vec4 bounds) {
    // Polygon bounding box is stored in bounds
    return point.x >= bounds.x && point.x <= bounds.x + bounds.z &&
           point.y >= bounds.y && point.y <= bounds.y + bounds.w;
}

// Check if current pixel is inside any region
bool isInsideAnyRegion(vec2 uv) {
    for (int i = 0; i < MAX_REGIONS; i++) {
        if (i >= u_regionCount) break;

        int type = u_regionTypes[i];

        if (type == 0) {
            // Rectangle
            if (isInsideRect(uv, u_regionBounds[i])) return true;
        } else if (type == 1) {
            // Circle
            if (isInsideCircle(uv, u_regionBounds[i])) return true;
        } else if (type == 2) {
            // Polygon (using bounding box approximation)
            if (isInsidePolygonBounds(uv, u_regionBounds[i])) return true;
        }
    }

    return false;
}

// Gaussian blur with variable radius
vec4 gaussianBlur(vec2 uv, float radius) {
    vec4 color = vec4(0.0);
    float total = 0.0;

    // Gaussian kernel weights (approximation)
    float sigma = radius / 2.0;
    float twoSigmaSquare = 2.0 * sigma * sigma;

    // Sample in radius range
    int iRadius = int(ceil(radius));
    vec2 texelSize = 1.0 / u_resolution;

    for (int y = -8; y <= 8; y++) {
        for (int x = -8; x <= 8; x++) {
            if (abs(float(x)) > radius || abs(float(y)) > radius) continue;

            vec2 offset = vec2(float(x), float(y)) * texelSize;
            float distance = length(vec2(float(x), float(y)));

            // Gaussian weight
            float weight = exp(-(distance * distance) / twoSigmaSquare);

            color += texture2D(u_videoTexture, uv + offset) * weight;
            total += weight;
        }
    }

    return color / total;
}

// Box blur (faster, simpler)
vec4 boxBlur(vec2 uv, float radius) {
    vec4 color = vec4(0.0);
    float count = 0.0;

    int iRadius = int(ceil(radius));
    vec2 texelSize = 1.0 / u_resolution;

    for (int y = -8; y <= 8; y++) {
        for (int x = -8; x <= 8; x++) {
            if (abs(float(x)) > radius || abs(float(y)) > radius) continue;

            vec2 offset = vec2(float(x), float(y)) * texelSize;
            color += texture2D(u_videoTexture, uv + offset);
            count += 1.0;
        }
    }

    return color / count;
}

// Pixelate effect
vec4 pixelate(vec2 uv, float blockSize) {
    vec2 blockCount = u_resolution / blockSize;
    vec2 blockUv = floor(uv * blockCount) / blockCount;
    return texture2D(u_videoTexture, blockUv);
}

// Grayscale conversion (ITU-R BT.601 luma coefficients)
// This is the standard for video - same as CSS grayscale(1)
vec3 toGrayscale(vec3 color) {
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(gray);
}

void main() {
    vec2 uv = v_texCoord;

    // Flip Y coordinate (video texture is often inverted)
    uv.y = 1.0 - uv.y;

    // Check if pixel is inside any region
    bool insideRegion = isInsideAnyRegion(uv);

    // Determine if we should apply blur/pixelate effect
    // If inverse: apply outside regions
    // If not inverse: apply inside regions
    bool shouldApplyEffect = u_inverse ? !insideRegion : insideRegion;

    // Get base color (with optional blur/pixelate)
    vec4 color;

    if (shouldApplyEffect) {
        // Apply blur/pixelate effect
        if (u_effectType == 1) {
            // Blur
            color = gaussianBlur(uv, u_blurRadius);
        } else if (u_effectType == 2) {
            // Pixelate
            color = pixelate(uv, u_pixelBlockSize);
        } else {
            // No blur/pixelate
            color = texture2D(u_videoTexture, uv);
        }
    } else {
        // No blur/pixelate, pass through
        color = texture2D(u_videoTexture, uv);
    }

    // Apply grayscale if enabled (composable with blur/pixelate)
    if (u_grayscale) {
        // Grayscale has its own inverse logic, independent of blur/pixelate
        bool shouldApplyGrayscale = u_grayscaleInverse ? !insideRegion : insideRegion;
        if (shouldApplyGrayscale) {
            color.rgb = toGrayscale(color.rgb);
        }
    }

    gl_FragColor = color;
}
