# Polygonal billiards

Entry point: `../polygonal-billiards.html` (copy with this directory). The entry page defines slider ranges, defaults and controls. Load scripts in the existing order:

1. `geometry.js`: DOM-independent two-dimensional vectors and intersection/reflection routines. `makeGeometry(sideCount, circle)` creates `{n, circle, v}`, with polygon vertices `v` around the origin at radius `R` in logical canvas pixels. `start(g, f)` maps a normalized perimeter position to an entry point and inward normal. `tracePath(g, k, position, angleDegrees)` returns `{pts, d, stop}`: points along the path, initial unit direction, and any stop diagnostic. A point is `{x, y}`; screen y increases downwards. The angle is in degrees relative to the inward normal.
2. `rendering.js`: draws the polygon or circle and the path in Canvas 2D. `RAY_COLOR` and `BOUNDARY_WIDTH` set the look; thickness is supplied by the controller. `C` is the canvas center. `render` uses the logical canvas dimensions from the main page, and omits the entry marker and outside ray on export.
3. `main.js`: reads the controls, calls geometry and rendering, manages animation and dragging, updates status, and exports PNG at 3× logical resolution. The `geom` and `trace` helpers are adapters to the pure geometry functions.
4. `style.css`: layout and presentation only.

## Mathematics

A ray is `p + t d`, with unit direction `d`. In a circle of radius `R`, starting on the boundary, the next positive intersection has `t = -2 p·d`. For a polygon, solve `p+t d = a+u(b-a)` for each edge, retain the smallest positive `t` with `0 <= u <= 1`, and reflect using `d' = d - 2(d·n)n` for a unit normal `n`. Vertex hits stop because the normal is not unique. Floating-point tolerances avoid counting the point from which the ray just departed as another hit. The model is geometric, not a wave-optics simulation.

To reuse only the tracing mathematics, copy `geometry.js` into a page (or evaluate it in a JS runtime); there is no canvas or DOM dependency. For the full application use the copy instructions in the site maintenance guide. The thickness slider defaults to 1.5 logical pixels, and exported paths use that thickness uniformly at the export scale.
