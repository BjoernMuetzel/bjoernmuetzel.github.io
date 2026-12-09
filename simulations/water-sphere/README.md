# Spherical Water Wave Laboratory

An interactive, dependency-free visualization of idealized circular waves on a unit sphere. It runs in a modern browser and uses WebGL 2 to accelerate rendering, with a lower-resolution Canvas 2D fallback if WebGL is unavailable.

## Quick start

- Open `standalone.html` directly in a browser. It is self-contained; no server, installation or internet connection is required on a normal browser.
- For a website, copy `index.html`, `style.css`, and the `src/` directory into a subdirectory (for example, `water-sphere/`). Link to `water-sphere/index.html`. Alternatively upload just `standalone.html` under your preferred filename.
- To develop the modular version locally, run `python3 -m http.server 8000` from this directory and open `http://localhost:8000`. JavaScript modules normally need HTTP rather than `file://`.
- No npm dependencies are needed. With Node.js 18+, `npm test` runs the model tests and `npm run build` regenerates `standalone.html` after source edits.

## Controls

The initial arrangement is a regular tetrahedron with four drops at height 1 m. The default speed is 0.45 m/s, adjustable down to 0.05 m/s. All drops release together and repeat every 3.5 seconds. The balls disappear at impact. Drag to rotate, or click the visible sphere to position the selected drop. Individual latitude, longitude, and height controls also allow positioning points on the back of the sphere. Changing the number resets positions, heights and the simulation clock. The exact vertex sets of the Platonic solids are used for 4, 6, 8, 12 and 20 drops; other counts use special small configurations or a Fibonacci sphere.

Three display modes are provided: shaded water, signed displacement (blue troughs / orange crests), and individual circular crests. The latter depicts overlapping rings rather than their signed sum. The camera/performance panel offers fixed quality levels and automatic resolution adjustment; these do not change the model. The status readout identifies the active renderer, resolution, frame rate and simulation time.

## Source structure

| File | Purpose | Reuse independently? |
|---|---|---|
| `src/geometry.js` | Vector operations, spherical coordinates, point distributions, orthographic camera | Yes; no dependencies |
| `src/model.js` | Drop timing, wave propagation, radial profile construction | Yes; imports geometry only |
| `src/renderer.js` | WebGL 2 shaders, Canvas fallback, shaded ball overlay | Yes; imports geometry and model constants |
| `src/app.js` | UI wiring, pointer controls, adaptive quality, animation loop | Application-specific |
| `index.html` | Accessible native controls and canvases | Customize freely |
| `style.css` | Responsive page styling | Independent |
| `tests/model.test.js` | Model/geometry tests using Node's built-in test runner | Yes |
| `build.mjs` | Simple ordered concatenation into standalone HTML | Build utility |

The modular source is the canonical editable version; `standalone.html` is a generated distribution. The build script removes the simple single-line imports and export prefixes in the known module order. If you add complex imports or change module order, update the build script or use a standard bundler.

## Mathematical model

For a source direction `p` and a point `x` on the unit sphere, the angular/geodesic distance is

```
d(x,p) = acos(clamp(dot(x,p), -1, 1))
```

An impact occurs after `sqrt(2 h / g)` seconds from release, with `g=9.81 m/s²`. Wavefront distance is integrated from impact using the current speed: `f(t)=∫ c(s) ds`. Therefore changes to the speed slider affect existing waves continuously without jumping their position. The wave profile is

```
q = f - d
u(d) = 0.027 sqrt(h) sin²(π q / W) sin(k q) exp(-γ d) T(d)
```

for `0 ≤ q ≤ W`, and zero elsewhere. `W=0.92 m`, `k=32 rad/m`, `γ` is the damping slider in inverse meters, and `T(d)=max(0,min(1,d/0.13,(π-d)/0.13))` tapers the wave close to the source and antipode. Total displacement is the sum over packets and sources. The taper avoids singular-looking slopes near the poles; the packet disappears after its trailing edge reaches the antipode. It does not reflect or travel around the sphere again. This is a deliberately prescribed linear wave model, not a numerical solution of the spherical fluid or capillary-wave equations. Drop height is compressed visually to fit the screen; the timing and amplitude use the stated height. The water's silhouette is spherical: shading approximates the local surface gradients, not actual mesh deformation.

## Rendering architecture

1. `WaveModel.advance(dt)` updates only packet travel distances and scheduled releases.
2. `ProfileBuilder.build(model)` samples each active source's one-dimensional radial profile at 1024 angles. It sums all packets from that source before rendering. Red = signed displacement; green = radial derivative; blue = crest opacity; alpha unused.
3. `WebGLRenderer.draw(profiles,basis,mode)` uploads active rows into a 1024 × 20 RGBA16F texture, transforms source directions to camera coordinates, and draws a single full-screen triangle. Each fragment reconstructs its point on the sphere, samples each active source's profile at its geodesic distance, and combines the displacement and gradient. The GPU carries out the expensive per-pixel loop. Linear texture filtering interpolates profile samples.
4. `drawDrops()` draws shaded black balls on a transparent overlay, with rear balls occluded by the sphere. The model returns no ball at or after impact.

CPU cost scales with the number of active packets and radial samples; GPU work scales with rendered pixels and active source count. Auto quality starts at 600 px for WebGL, lowers resolution if measured FPS is low, and can increase up to 720 px when the measured frame rate remains high. Fixed ultra mode allows 960 px. Canvas fallback starts at 300 px, has a 25 fps target, and caps fixed resolution at 480 px. The simulation uses a bounded time step (large stalls can slow simulated time). A real GPU is not guaranteed: browsers may disable WebGL or run it in software. FPS depends on GPU, browser, active waves and resolution.

## Reuse examples

Pure geometry (no browser required):

```js
import { distribute, dot } from './src/geometry.js';
const vertices = distribute(12); // unit icosahedral directions
const angle = Math.acos(dot(vertices[0], vertices[1]));
```

Compute a wave without any rendering code:

```js
import { WaveModel, ProfileBuilder } from './src/model.js';
const model = new WaveModel();
model.auto = false;
model.setCount(6); // octahedron; no automatic release
model.release();
model.advance(2);
const profile = new ProfileBuilder().build(model);
const sampleIndex = Math.round(profile.size / 2);
const displacement = profile.data[4 * sampleIndex]; // first source, near π/2
```

Use the GPU renderer in another page (a square canvas is recommended):

```js
import { WebGLRenderer } from './src/renderer.js';
import { cameraBasis } from './src/geometry.js';
// model and profile from the previous example
const canvas = document.querySelector('canvas');
canvas.width = canvas.height = 600;
const renderer = new WebGLRenderer(canvas);
renderer.draw(profile, cameraBasis(18, 14), 'water');
// Call model.advance(dt), profile.build(model), and renderer.draw(...) each frame.
// Call renderer.dispose() when done.
```

`WebGLRenderer` expects a `ProfileBuilder` with the default profile size; `CanvasRenderer` also supports other sizes. The shader is exported as `VERTEX_SHADER` and `FRAGMENT_SHADER` for independent experiments. To alter the physics, edit `ProfileBuilder` or model constants. To alter the palette or lighting, edit both the shader and Canvas fallback. To change drop placement or camera math, edit `geometry.js`.

## Validation

Six automated tests cover unit directions for all counts, tetrahedral symmetry, camera inversion, impact timing and disappearing balls, continuous speed changes, synchronized wave profiles, and manual release/position controls. The standalone HTML was smoke-tested in headless Chromium using its Canvas fallback (WebGL 2 was unavailable in the test browser). The GPU-specific browser path and hardware speedup should be tested on a WebGL-enabled machine; no hardware benchmark is claimed.

### Homepage layout

The stage has a responsive 760:550 aspect ratio, matching the magnetic sphere application. The rendering-quality setting specifies the long edge; all rendering and input layers use the shorter edge to scale the orthographic sphere consistently. The homepage interference thumbnail is a 780 × 481 rendering of the same wave model.
