# Three.js Device Carousel — Implementation Context & Documentation

## Project
- **Path**: `E:\_PROJECTS2024\ResponsiveChecker\webResponsive-checker`
- **Dev server**: `http://localhost:5174`
- **React**: 18.x
- **Build**: Vite 5.4.x

## Goal
Replace the old CSS 3D carousel in `CombinedView.tsx` with a React Three Fiber (R3F) implementation that gives devices **real 3D thickness**, metallic bezels, and **live iframe content** overlaid on their front faces.

## Installed Packages
```
three                (latest compatible)
@react-three/fiber   v8  (React 18 compatible)
@react-three/drei    v9  (React 18 compatible)
@types/three
```

## Files

### `src/components/DeviceCarousel3D.tsx` (new — main 3D component)
- **Canvas** with shadows, camera, dpr `[1, 2]`
- **RoundedBox** from drei — real 3D geometry with rounded corners and depth (thickness)
- **MeshStandardMaterial** — `metalness: 0.85`, `roughness: 0.25` for metallic bezels
- **Html** from drei with `transform` + `occlude` — overlays live iframe on device front face
- **Environment `preset="studio"`** — realistic reflections on metallic surfaces
- **3 lights**: ambient (0.4), directional key (warm, top-right), point fill (cool blue), point rim (purple)
- **ContactShadows** — soft ground shadow beneath devices
- **useFrame** with lerp (0.08) — smooth interpolated rotation matching `rotationAngle` state

### `src/components/CombinedView.tsx` (modified)
- Removed all CSS 3D code: `THICKNESS`, `getDeviceDimensions`, `getEdgeColor`, `getDeviceStyle`, `getDeviceByIndex`, edge-face divs
- Replaced CSS perspective carousel with `<DeviceCarousel3D>` component
- Preserved: edge arrows, swipe/drag handlers, play/pause, device selectors, lightbox, device labels

### `src/data/devices.ts` (unchanged)
- Device model: `{ name, width, height, type, bezelRadius, bezelWidth, hasNotch?, hasDynamicIsland?, hasHomeButton? }`
- Example: iPhone 15 Pro → `393×852`, bezelRadius `47`, bezelWidth `12`

---

## Current Architecture

### Scene Scale (100x multiplier)
All 3D coordinates are scaled ×100 to work around drei `<Html transform>` limitations:
- 1 CSS pixel = 1 3D unit in transform mode
- If devices are ~1.4 3D units wide, the browser rasterizes the iframe at ~1.4px — unreadable
- By scaling the scene ×100, devices become ~140 3D units, so the Html div at 393px with `scale={0.35}` rasterizes at full 393px resolution

| Constant | Value | Notes |
|----------|-------|-------|
| `RADIUS` | 350 | Carousel radius (was 3.5) |
| `DEPTH` | 25 | Device thickness (was 0.25) |
| Camera | `[0, 150, 600]` | FOV 50 |
| Lights | ×100 positions | `[500, 800, 500]` etc. |
| ContactShadows | `[0, -200, 0]`, scale 1200 | |

### Device Dimensions Calculation
```typescript
function getDeviceDimensions(device: Device) {
  const totalHeight = device.height + device.bezelWidth * 2;
  const totalWidth = device.width + device.bezelWidth * 2;
  const scale = Math.min(420 / totalHeight, 0.35);
  return {
    w: totalWidth * scale,      // e.g. iPhone 15 Pro: 417 * 0.35 = ~146
    h: totalHeight * scale,     // 876 * 0.35 = ~307
    screenW: device.width * scale,   // 393 * 0.35 = ~137.5
    screenH: device.height * scale,  // 852 * 0.35 = ~298.2
    bezel: device.bezelWidth * scale,
    radius: device.bezelRadius * scale,
    scale,                      // 0.35 — used as Html scale prop
  };
}
```

### Carousel Layout
- 3 devices placed at 120° intervals on a circle of radius `RADIUS`
- Device positions: `x = sin(angle) * RADIUS`, `z = cos(angle) * RADIUS`
- Each device's `rotationY = angle` (faces outward from center)
- Per-device scale varies: `0.7 + (cos(normalizedAngle) + 1) * 0.2` (front device is largest)
- Group rotation driven by `rotationAngle` state via `useFrame` lerp

### Html iframe Overlay
```jsx
<Html
  position={[0, 0, DEPTH / 2 + 0.3]}   // front face of device + small offset
  transform                              // 3D-transformed mode
  occlude                                // hidden when behind other objects
  scale={dims.scale}                     // ~0.35, shrinks 393px → 137px
  style={{
    width: `${device.width}px`,          // 393px (full device resolution)
    height: `${device.height}px`,        // 852px
    overflow: 'hidden',
    pointerEvents: 'none',
  }}
>
  <iframe src={url} ... />
</Html>
```

---

## RESOLVED Bug: Iframe Content Appeared Very Small (~20-40x)

### Symptom
The website content rendered in the center of the device screen but was approximately 20x smaller than expected.

### Root Cause (confirmed in drei source)
Found in `node_modules/@react-three/drei/web/Html.js` (drei v9), transform mode:

```js
// line ~271: applied CSS matrix scale
transformInnerRef.current.style.transform =
  getObjectCSSMatrix(matrix, 1 / ((distanceFactor || 10) / 400));

// line ~300: effective world size of the element
const ratio = (distanceFactor || 10) / 400;
const w = el.clientWidth * ratio;   // world width
```

**In transform mode, `distanceFactor` defaults to `10`, meaning the DOM element
is shrunk by `10/400 = 0.025` in world units.** A 393px-wide iframe therefore
occupied only `393 × 0.025 ≈ 9.8` world units (×0.35 Html scale ≈ 3.4) against a
137-unit-wide screen → ~40x too small.

### The Fix (applied)
Set `distanceFactor={400}` so the ratio becomes `400/400 = 1`, i.e.
**1 CSS pixel = 1 world unit**:

```jsx
<Html
  transform
  occlude
  distanceFactor={400}      // ratio = 400/400 = 1 → 1px = 1 world unit
  scale={dims.scale}        // 0.35 → 393px → 137.5 world units = screen width
  style={{ width: `${device.width}px`, height: `${device.height}px`, ... }}
>
```

Size chain: `393px (CSS) × ratio 1 × Html scale 0.35 = 137.5 world units`
= `dims.screenW` (RoundedBox screen area). Exact match.

### Attempted Fixes (history, all failed before root cause was found)
1. **`distanceFactor={2.5}`** (original) — ratio 2.5/400 = 0.00625, way too small
2. **Removed `distanceFactor`, set Html div to 3D unit dimensions** (`1.376px`) — Browser rasterized at ~1.4px, unreadable
3. **Full device resolution div + `scale={0.0035}`** — default ratio 0.025 still applied → too small
4. **100x scene scale + `scale={0.35}`** — necessary but insufficient; default ratio 0.025 was the real culprit

### Key Rule for drei Html transform mode
`worldSize = cssPixels × ((distanceFactor || 10) / 400) × htmlScaleProp × parentGroupScales`

---

## Integration Points

### Props from `CombinedView.tsx`
```jsx
<DeviceCarousel3D
  devices={[selectedPhone, selectedDesktop, selectedTablet]}
  url={url}
  rotationAngle={rotationAngle}
  onDeviceClick={handleDeviceClick}
/>
```

### State in `CombinedView.tsx`
- `rotationAngle: number` — increments by 120 on each `rotateCarousel()` call
- `isCarouselPlaying: boolean` — auto-rotate every 3s when true
- `lightboxDevice: Device | null` — fullscreen preview when device clicked

### Controls preserved in `CombinedView.tsx`
- Left/right navigation arrows
- Play/pause button
- Swipe/drag handlers (mouse + touch)
- Device selector dropdowns (phone, desktop, tablet)
- Device type labels under carousel
- Lightbox modal with DeviceFrame

---

## Future: WordPress Plugin (Canvas Texture)
For the WordPress plugin version, the plan is to use **Canvas texture** instead of live iframe:
1. Load the URL in a hidden iframe
2. Use `html2canvas` or similar to capture iframe content to a canvas
3. Create a `THREE.CanvasTexture` from the canvas
4. Apply to a `meshBasicMaterial` on a plane mesh on the device front face
5. Periodically re-capture for near-live updates

This avoids the `Html transform` scaling issues entirely since textures map 1:1 to geometry UV coordinates.
