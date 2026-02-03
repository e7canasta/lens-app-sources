# ADR-0023: Enhanced Thermal Attention and Blur Effect Modes

## Status
Accepted

## Context
The Lens App needed enhanced visual effects for both thermal attention and blur modes to create a more immersive, intuitive, and visually appealing spatial computing experience that aligns with visionOS design principles while maintaining privacy-focused and attention-driven goals.

## Decision
We will implement enhanced visual effects for both thermal attention and blur modes with the following improvements:

### Thermal Attention Mode Enhancements

1. **Enhanced Color Mapping**:
   - More nuanced thermal spectrum with 6 color bands (bright red → red → orange → yellow-orange → yellow → green-yellow → blue-green)
   - Improved opacity mapping based on data freshness (30ms to 200ms)
   - Increased blur radius from 20px to 25px for smoother edges
   - Enhanced falloff distance from 0.7 to 0.8 for more gradual transitions

2. **Animation Improvements**:
   - Enabled pulse animation by default for subtle breathing effect
   - Added fade-in/fade-out animations for region appearance/disappearance
   - Refined animation curves for smoother transitions

3. **Visual Enhancements**:
   - Added subtle background blur (2px) to enhance depth perception
   - Improved color temperature mapping for better data freshness communication

### Blur Effect Mode Enhancements

1. **Glass Morphism Integration**:
   - Combined blur and grayscale effects for enhanced privacy
   - Increased blur radius from 12px to 15px
   - Added saturation effects for more sophisticated glass appearance
   - Integrated with CSS backdrop-filter for GPU-accelerated rendering

2. **Visual Hierarchy**:
   - Added stroke effects for better region definition
   - Improved opacity transitions for smoother appearance/disappearance
   - Enhanced depth cues with layered blur effects

### Implementation Details

1. **Performance Considerations**:
   - Maintained 60fps performance with multiple regions
   - Optimized SVG filter creation and reuse
   - Efficient memory management for gradient and filter elements

2. **Cross-Platform Compatibility**:
   - Ensured proper rendering on all supported browsers
   - Added vendor prefix support for Safari backdrop-filter
   - Maintained touch interaction support on mobile devices

3. **Settings Integration**:
   - Updated settings UI with enhanced effect mode descriptions
   - Added visual indicators for each effect mode
   - Improved user guidance for effect selection

## Consequences

### Positive
- Enhanced visual appeal and user experience
- Better communication of data freshness and attention priority
- Improved privacy through enhanced anonymization effects
- More intuitive spatial computing interface aligned with visionOS principles
- Maintained performance standards across all supported devices

### Negative
- Increased complexity in SVG filter management
- Additional memory overhead for gradient and filter elements
- Need for ongoing maintenance of enhanced animation systems

### Neutral
- No breaking changes to existing functionality
- Backward compatibility maintained with existing settings
- No impact on core WebRTC or inference functionality

## Future Considerations

### Advanced Features
1. **3D Depth Perception**:
   - Parallax effects based on confidence levels
   - Enhanced depth cues with multiple blur layers
   - Advanced spatial audio integration

2. **Gesture Controls**:
   - Pinch-to-zoom for detailed region inspection
   - Swipe gestures for effect mode switching
   - Advanced touch interactions for spatial navigation

### Performance Optimizations
1. **WebGL Integration**:
   - Advanced shader effects for better performance
   - Hardware-accelerated rendering for complex scenes
   - Efficient memory management for large region sets

2. **Adaptive Rendering**:
   - Dynamic quality adjustment based on device capabilities
   - Frame rate optimization for mobile devices
   - Efficient resource management for long-running sessions

## References
- THERMAL-ATTENTION-DESIGN.md
- THERMAL-IMPLEMENTATION-SUMMARY.md
- PRODUCT_VISION.md
- SYSTEM_OVERVIEW.md
- THREE_LAYER_ARCHITECTURE.md

## Authors
Senior Designer, React Architect, WebGL/SVG Specialist

## Date
February 3, 2026

## Version
0.3.0-thermal-enhanced