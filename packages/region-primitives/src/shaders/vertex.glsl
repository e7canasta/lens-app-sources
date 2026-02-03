// Vertex Shader
// Creates a fullscreen quad covering the entire viewport

attribute vec2 a_position;
varying vec2 v_texCoord;

void main() {
    // Position: fullscreen quad (-1 to 1)
    gl_Position = vec4(a_position, 0.0, 1.0);

    // Texture coordinates: map from [-1,1] to [0,1]
    v_texCoord = a_position * 0.5 + 0.5;
}
