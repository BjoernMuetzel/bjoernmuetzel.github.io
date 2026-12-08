# Magnetic sphere — Polyhedral geometry laboratory

A self-contained static website written in HTML, CSS and JavaScript. It needs no external libraries, internet connection, build tools, database or server-side code.

## Open on your computer

1. Extract the ZIP archive, keeping its folder structure intact.
2. Open `magnetic-sphere/index.html` in Firefox or another modern browser.

If local file access is restricted by your browser, run the following from the extracted `magnetic-sphere` directory:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in the browser. Press Ctrl+C in the terminal to stop the server.

## Publish on a homepage

Upload the entire `magnetic-sphere` directory to your static web host. Link to `magnetic-sphere/index.html` from your homepage, for example:

```html
<a href="magnetic-sphere/index.html">Magnetic sphere — Interactive geometry</a>
```

The page can also be hosted on GitHub Pages or any ordinary static web server. All paths are relative.

## Source layout

- `index.html`: page structure and controls, in the agreed order.
- `css/style.css`: responsive layout and appearance.
- `js/math.js`: vector mathematics and random sites.
- `js/polyhedra.js`: eight Archimedean and five Platonic solid presets.
- `js/geometry.js`: spherical Voronoi construction and Delaunay dual.
- `js/physics.js`: magnetic interactions, water and ice integrators, measurements.
- `js/rendering.js`: Canvas drawing, procedural materials, transparency, disks and geodesics.
- `js/main.js`: state, user input and animation loop.

Classic deferred scripts are used deliberately rather than ES modules, to permit direct opening from disk in ordinary browsers.

## Interaction

Choose a solid, release the magnets, or drag one to perturb its position. Drag empty space on the sphere to rotate the view. Rear magnets become visible through the sphere as transparency increases. Water is overdamped; ice has inertia and adjustable damping, including an ideal frictionless setting. Pause preserves the simulation state; Stop motion also clears velocities. Restore solid reinstates the most recent preset. The sphere can also be controlled with arrow keys when focused; N selects the next magnet and Shift + arrow keys moves the selection.

## Model notes

The pair potential is U(r) = r^(-3) + 1/(4r), where r is the chord distance on the unit sphere. A quadratic continuation below r = 0.055 matches the regularized force; exact coincidences receive a tiny numerical separation direction. Ice uses a kick–geodesic drift–kick integrator with tangent velocities. At close encounters adaptive stepping may slow the simulated motion; numerical energy conservation is approximate. Water speed is estimated from displacement per simulated substep, with the original approximate relaxation rate preserved. Quantities are normalized; the force summary excludes a currently held magnet. The Voronoi construction clips the pairwise bisector great circles using nearest-site inequalities, with floating-point tolerances. Polygonal dual faces are not arbitrarily triangulated at degeneracies. For configurations not enclosing the origin, drawing shortest dual arcs need not give a globally embedded triangulation of the sphere. Water and ice shading and transparency are visual approximations, not optical refraction or fluid dynamics. The disks have no rigid-body collision solver.

## Verification

All JavaScript files passed Node syntax checks. The 13 presets were checked against their expected vertex, edge and face counts. The interactive controls, magnet dragging, and narrow viewport layout were exercised in Chromium with the same source files inlined into a test page. The test environment blocked direct file/localhost navigation, so direct opening and deployment were not tested there.

## Maintenance within the academic website

Copy this complete directory to reuse the application independently. The only homepage-specific dependency is the small backlink to `../../simulations.html` in `index.html`; change or remove it when extracting the app. `main.js` owns the state, `geometry.js` is independent of the UI and integrators, and `physics.js` evolves positions/velocities independently of the renderer. The classic script tags in `index.html` establish the dependency order. For details on adding/removing the landing-page card, see the root `MAINTENANCE.md`.
