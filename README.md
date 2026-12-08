# Bjoern Muetzel — academic homepage

Static academic website, including the Gallery and three interactive geometry applications. No PHP, database, package installation, external JavaScript library or build step is needed for the new components. The older academic pages and panorama viewers are retained, with their original styles and assets.

## Preview and publish

Extract the archive into a clean directory, retaining all subdirectories and the hidden `.nojekyll` file. From the directory containing `index.html`:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/` in a browser. Stop the server with Ctrl+C. To publish, commit the extracted **contents** (not the enclosing ZIP or folder) to the root of `BjoernMuetzel.github.io`, then enable GitHub Pages from the `main` branch and `/ (root)`. The three simulation URLs and all main navigation links are unchanged from the previous package.

## Where to edit

| Component | HTML entry point | Associated files |
| --- | --- | --- |
| Main academic pages | `index.html`, `research.html`, `teaching.html`, `outreach.html`, `exchange.html`, `games.html` | `Bjoern_Muetzel_files/`, other existing media |
| Gallery | `gallery.html` | Existing gallery assets, plus `rose_windows/` |
| Simulations landing page | `simulations.html` | `simulations/previews/` |
| Polygonal billiards | `simulations/polygonal-billiards.html` | `simulations/polygonal-billiards/` |
| Platonic mirror chambers | `simulations/mirror-chambers.html` | `simulations/mirror-chambers/` |
| Magnets on a sphere | `simulations/magnetic-sphere/index.html` | Entire `simulations/magnetic-sphere/` |

See [`MAINTENANCE.md`](MAINTENANCE.md) for extraction, editing, removal and verification instructions. Each simulation directory includes a README explaining the mathematical model or implementation. The rose images and the academic material retain their existing filenames. This refactor is deliberately limited to the newer Gallery and Simulations components; it does not redesign the legacy site.

## Contributor checks

From the root directory, if Node.js and Python 3 are installed:

```sh
node --test tests/geometry.test.cjs
python3 tests/check_links.py
```

The first command tests numerical geometry independently of the interface. The second checks local file references on the main pages and new applications, and optionally runs JavaScript syntax checks if Node is available. Neither is needed to host the website.

No blanket open-source license has been added. Public access to the homepage is not by itself permission to reuse every artwork, photograph, document or third-party asset. Establish appropriate permissions before redistributing material.
