TRIOMERA — 129-FIELD WEBSITE UPDATE

Extract this ZIP into the root of the existing homepage repository, replacing
  games/triomera/index.html
  games/previews/triomera.jpg
Then run:
  python3 update_triomera_129.py
The script updates only the previously installed, marked Triomera listing.
If the markers are missing, edit the description in games.html manually.
No other pages or Linear Games files are changed.

After checking locally, delete the one-time update script and README.txt
(or leave them outside Git), then commit the updated website files:
  git add games.html games/triomera/index.html games/previews/triomera.jpg
  git commit -m "Update Triomera to 129-field rules"
  git push

The game uses a new browser storage key because old 146-field moves are not
compatible with the new board. Start a fresh game after updating. A draw by
agreement is available in local two-player mode, not against the computer.
