TRIOMERA — GAMES PAGE LAYOUT UPDATE

Extract into your existing homepage repository root (the folder containing games.html).
Allow replacement of games/previews/triomera.jpg. This archive updates only the
listing and its preview; it does not replace the playable game.

Run:
    python3 update_triomera_layout.py

The script reads the existing Go-board image width when explicitly available in
HTML; otherwise it estimates from the local PNG (capped at 400 px), or defaults
to 320 px. The layout wraps on narrow screens. It adds a black separator above
Triomera and retains the external Linear Games link, removing its outdated note.
It saves games.html.before-triomera-layout.bak before changing the page.

Check the changes locally, then publish:
    git diff -- games.html
    git add games.html games/previews/triomera.jpg
    git commit -m "Refine Triomera listing layout"
    git push

Tested against representative HTML matching the earlier update. The live HTML
source was not accessible, so compare the local page with the Go entry before
publishing. The actual Triomera game was used to render the board preview.
