# Maintenance guide

## Design decisions

The original page layout, controls, algorithms, filenames and media are retained. The new components use plain HTML, CSS and classic JavaScript. Classic scripts are deliberately loaded in a documented order so that they can also be opened from disk where the browser permits it; no bundler is required. Global names are local to the individual HTML page, not shared among simulations. Do not include two applications' scripts in the same document without namespacing them first. The two-dimensional geometry routines now accept explicit parameters; the other two applications retain their original shared state to minimize behavior changes.

Keep HTML for page structure and controls, CSS for appearance, and JS for geometry, physics, rendering and interaction. Prefer meaningful names and comments explaining mathematical assumptions, units, tolerances and non-obvious choices. Keep data and UI IDs consistent; do not change an ID without updating corresponding JavaScript. Use relative paths and case-sensitive filenames, as GitHub Pages uses case-sensitive paths.

## Copy an individual simulation to another website

All three run without the rest of the academic website. Copy exactly the following sets, preserving relative paths:

| Application | Copy |
| --- | --- |
| Polygonal billiards | `simulations/polygonal-billiards.html` AND `simulations/polygonal-billiards/` |
| Platonic mirror chambers | `simulations/mirror-chambers.html` AND `simulations/mirror-chambers/` |
| Magnets on a sphere | `simulations/magnetic-sphere/` (entire directory) |

The first two entry pages can be placed alongside their asset directory anywhere. The sphere uses its own `index.html`. Remove or change the small “← Simulations” backlink in the entry HTML if the destination lacks `simulations.html`. Preview PNGs in `simulations/previews/` are optional, used only by the landing page. No legacy stylesheet is needed by any full simulation. Do not change the order of script tags.

## Modify or remove a simulation

- Edit the descriptive text, image or link in the corresponding `<section class="sim-section">` of `simulations.html`. To hide a simulation, delete that complete section, leaving the other sections intact.
- To remove its code too, delete the entry HTML and associated asset directory shown above (or the sphere directory), plus its PNG preview if unused. The mirror chamber's older `platonic-mirror-chambers-readme.txt` is historical; delete it if removing that application. Update this documentation and tests if you remove a component permanently.
- To remove the whole Simulations area, remove the `Simulations` navigation `<td>` from each main HTML page, then remove `simulations.html` and the `simulations/` directory. No runtime script elsewhere depends on the simulation code.
- To add an experiment, create its own folder with a page and assets, copy a card from `simulations.html`, and update its heading, description, preview and href. Keep the new application isolated in its own document.

## Hyperbolic rose windows

The entire component is the `#hyperbolic-rose-windows` block at the top of `gallery.html`, the `rose_windows/gallery.css` stylesheet and `rose_windows/gallery.js` lightbox. The image links inside `.rose-grid` are the single source of truth; their order determines the thumbnail order and next/previous navigation.

To add a rose window, copy the full-resolution image and a smaller JPEG thumbnail (approximately 250–500 pixels square) into `rose_windows/`, duplicate one `.rose-thumb` anchor, and edit its `href`, `data-caption`, `img src` and `alt`. Place the latest entry first. Delete an anchor to remove one image; no JS list or image count needs updating. The native `<dialog>` supports Escape, arrow keys and buttons. Ordinary links remain usable if JavaScript is disabled. If removing the whole section, delete the complete `#hyperbolic-rose-windows` block and its two asset tags in the head of `gallery.html`, then remove `rose_windows/`. To copy it elsewhere, copy that block and the directory, and include the stylesheet and deferred script. Some sizing rules reference the site's `#main` wrapper: retain that wrapper or adjust those selectors in the destination.

## Before publishing an update

1. Run the geometry and link tests in the root README.
2. Open the site using the local server. Verify navigation, CV, rose lightbox, existing videos and panoramas.
3. Billiards: change polygon/circle, angle, position, count and thickness. Try animation, drag and PNG export. The exported image should have uniform strokes and no source ray/entry marker.
4. Mirror chambers: select all five solids and the sphere, vary the entry and angles, switch camera, rotate and replay.
5. Sphere: switch presets, water/ice, frictionless mode, transparency and overlays. Drag a magnet, rotate and run/pause the dynamics.
6. Open the browser console and look for errors. Test a narrow viewport before uploading.

## Scope of the maintenance refactor

The legacy pages, third-party panorama viewer code and artwork were not rewritten. The Linear Games link still points to its original external application. Mathematical and artistic models are not changed. The rose window renderings are hyperbolic-inspired artwork, not all certified exact geometric tessellations. The previous homepage package should be retained as a backup. Changes to code do not require changing image or video files.
