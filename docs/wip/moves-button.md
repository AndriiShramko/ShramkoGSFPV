# moves-button: "Fly in Million Moves" in Settings, Data

The pilot's own drone, rates, camera and radios go to the owner's game Shramko Million Moves (its flight model is this one). Branch moves-button from origin/main d37b939a.

## Status

- [x] The button (`apps/fly/src/ui/settings/to-moves.ts`, placed by `ui/settings/data.ts`), texts in en, es, pl, ru (`locales/fly/prefs`), tests (`tools/bench/test/to-moves.test.ts`)
- [x] Tried on a local release build in the headless shell (software drawing, the game's address answered by a stub): the button pressed with the mouse, the clipboard read; and with the clipboard refused, in Russian. Both texts went through the game's own reader (`living/client`, branch wide f50b7a9): drone, rates, camera angle and the radio taken, nothing bent, the flight models of 11 drones equal to the simulator's

## What it does

- Copies one line (the settings file, cut down) and opens `https://moves.flyreelstudio.eu/world/?fly=1` in a new tab. Never in the address.
- Clipboard refused: the same as the file `gsfpv-for-million-moves.json`, and the line says which button of the game takes it; the tab is not opened, a link is.
- Goes: settings of drone, physics, camera, flight, level, tune, crash, respawn, battery, crosshair, sound, input (`TRAVELS`), and radio setups. A new settings group stays here until it is added there.
- Stays: sceneLibrary, stats, ui, sonic; display, language, voxels, recordings, scans and per-scan values, wind; times and origin; the date of a radio's setup.
- A radio's key and name are its model's USB name and the game finds the radio by them, so they go. A radio whose name holds a serial number (some DJI devices, `maskSerial`) is left out whole.

## For the lead

- The game must be live first: its branch `wide` reads this text in the field "Paste the line of a profile"; the game's `main` of 2026-12-26 answers that the line is no profile.
- The words of the game are quoted in the texts (its `living/client/lang/{en,ru}.json`: fsAll, fsMine, fsPaste, fsUse, fbFile). The game has no Spanish and no Polish, so es and pl quote the English words.

## Cost notes

- Most turns went to reading the two sides before the first edit; a line in the prompt with the game's real field (a text field under "Your profiles", not the file button) would have saved some.
