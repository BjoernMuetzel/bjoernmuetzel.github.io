# Chladni figures

A standalone browser application for exploring the Neumann Laplacian spectrum and its nodal sets on nine planar domains.

## Use locally

Open `index.html` in a modern browser. No server, build step, installation, or network connection is needed. Keep `index.html`, `style.css`, `app.js`, and `modes.js` in the same folder.

## Publish on a website

Copy the `chladni_lab` folder into your website repository. The app can then be linked via `chladni_lab/index.html`, relative to the root of the website. For an existing page in the website root, for example:

```html
<a href="chladni_lab/index.html">Chladni figures</a>
```

GitHub Pages can serve these static files without any additional configuration. The Python generator is not required for hosting.

## Files

- `index.html`: semantic page structure and controls.
- `style.css`: responsive layout and styling.
- `app.js`: geometry, interpolation, marching squares, surface drawing, animation and PNG exports.
- `modes.js`: precomputed eigenvalues, cell indices and normalized eigenvectors.
- `generate_modes.py`: reproducible generator using NumPy and SciPy.

## Rotate the surface

Drag the right-hand view horizontally to orbit the plate and vertically to change the elevation. Touch dragging and the arrow keys (when the canvas has focus) work as well. Double-click, press Home, or use **Reset view** to restore the default camera without changing the selected mode or phase.

The surface uses depth-tested WebGL with interpolated vertex values and a palette texture; when WebGL is unavailable it falls back to an approximate depth-sorted Canvas rendering. The refined left-hand nodal contours are joined into continuous polylines and cached on a stationary 1200-pixel overlay above a lighter 600-pixel color raster. The rotating wave is rendered at 720 pixels during interaction. Both views are rendered at 1200 × 1200 pixels on export.

## Color animation

Animation speed ranges from 0 (frozen phase) to 1 (normal speed). Both views and pointer rotation share one animation-frame scheduler. On slow hardware, phase advance is capped per frame to avoid visible leaps. Click **Animate** to animate both the left color map and the right standing-wave surface. The normalized signed displacement `φ cos(phase)` alternates between its positive and negative extrema, passing through the middle color (green in Spectrum or white in Red–white–blue) when the plate passes through its resting position. The black nodal contours remain fixed throughout. The default **Spectrum** palette maps values continuously from blue through cyan, a wider green transition, yellow and orange to red. The original **Red–white–blue** palette remains available. Both panels share one phase, including when the phase slider is used manually. Uncheck **Animate colors** to return to the static eigenfunction map. Sand mode remains stationary. Colors are relative to the selected amplitude; at amplitude zero, the animated panels use the zero-displacement color.

## Numerical model

For every shape the active cells of a uniform 49 × 49 cell-centered grid are connected to their horizontal and vertical active neighbors. The resulting graph Laplacian divided by the squared grid spacing approximates the Neumann Laplacian. Missing neighbors implement no flux through the rasterized boundary. A sparse symmetric eigensolver computes the lowest 10 nonconstant modes, retaining multiplicity (up to the cutoff), and verifies eigenpair residuals before rounding the eigenvectors for distribution. The geometry on screen is clipped to the exact nominal polygon or circle, not the staircase-shaped numerical boundary. Consequently the displayed eigenfunctions and eigenvalues are approximations, especially near boundaries and singular nodal points. In degenerate eigenspaces, any orthonormal basis is valid; the exact orientation of a pattern may differ from the in-chat version, which used a different solver.

Bilinear interpolation reconstructs a continuous display field; zero contours are extracted on a 640 × 640 grid using marching squares and a saddle-cell decider. This improves rendering, not the resolution of the PDE discretization. The right panel uses an orthographic projection of the graph of the time-dependent displacement. The displayed frequencies are ratios to the first positive eigenvalue on the current shape; animation speed is illustrative, not a measured physical frequency. This is not the full Kirchhoff–Love free-edge elastic plate model. Sand mode is a stylized visualization of the nodal lines rather than a particle simulation.

## Regenerate modes (optional)

From the application folder:

```sh
python -m pip install numpy scipy
python generate_modes.py
```

The generator overwrites `modes.js`. To change the numerical grid, modify `N` in `generate_modes.py` and regenerate. The frontend reads the grid size from the generated data. To add a shape, update the geometry in both the generator and `app.js`, and add an option in `index.html`.

## Export

The two PNG buttons save the current left and right visualizations, respectively, at 1200 × 1200 pixels. The left export follows the selected color-map or sand view and captures its current phase when color animation is enabled. The right export captures the current phase.
