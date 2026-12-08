# Platonic mirror chambers

Entry point: `../mirror-chambers.html` (copy with this directory). Each chamber has circumradius 1. The starting face is parallel to the xz-plane, with +y directed inward; on the sphere the angle controls use a local frame. The main page defines the position, angle, chamber and reflection controls. Additional sliders are declared in `state.js`.

## File order and responsibilities

| File | Responsibility |
| --- | --- |
| `state.js` | Vector helpers, canvas reference, dynamic controls and shared mutable state |
| `geometry.js` | `build()` creates chamber vertices/faces from half-spaces; sets the entry control ranges |
| `trajectory.js` | `getEntry()` maps the controls to an entry point and local frame; `trace()` computes the reflection path and cumulative distance |
| `rendering.js` | Camera projection, near-plane clipping, wall/beam drawing, glow and statistics |
| `main.js` | Playback, UI events, camera drag, requestAnimationFrame loop and initialization |
| `style.css` | Page layout and control styling |

These classic scripts share the state defined in `state.js`. Load them in the order above (CSS separately); `main.js` is last and starts the app. The code is isolated by the entry page. Geometry and trajectory files still use this shared state and the controls, rather than independent exports; extract them with their dependencies or introduce explicit parameters when reusing the mathematics in a different project.

## State and geometry

Vectors are three-element arrays. `normals` are outward unit normals, `h` is the common face-plane distance from the origin, `vertices` are the normalized triple-plane intersections and `faces` records cyclic vertex indices. The polyhedron is the intersection of `n·x <= h` over all normals. The dodecahedral and icosahedral normals use the golden ratio and duality. For a polyhedron, the next ray-plane intersection is `(h - n·p)/(n·d)` for positive `n·d`. A sphere instead uses `-2 p·d` with radius 1. Reflection is `d - 2(d·n)n`. Ties at an edge or vertex terminate the trace.

`entry` and `source` are the boundary and external beam points; `points` includes entry and all collision points, `hits` stores one face index per completed segment (`-1` on the sphere), `lengths` stores segment lengths, and `total` stores cumulative lengths beginning at zero. `travel` controls how much of that path is currently visible. `dirty` requests a redraw. The camera vectors and focal distance are computed separately from the path, so camera changes do not require retracing.

Wall transparency, glow and diffuse illumination are illustrative rather than full optical mirror-image rendering. Reflectivity affects visual intensity, not direction. See the site maintenance guide for copying or removing the app.
