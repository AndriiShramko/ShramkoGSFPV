# Contributors

People whose work is on `main` of this simulator. One line is one thing a person did, with the pull request it came in. If I missed you, tell me and I will add you: a test on your own radio or a good report counts as much as code.

## Maintainer

- **Andrii Shramko** ([@AndriiShramko](https://github.com/AndriiShramko)): author and releases.

## Code

- [@200msEthan](https://github.com/200msEthan): a test that the crash camera and the 3D drone view stay calm when the pilot, or the operating system, asks for reduced motion ([#30](https://github.com/AndriiShramko/ShramkoGSFPV/pull/30)).
- [@200msEthan](https://github.com/200msEthan): a test that one bad reading of the graphics card cannot break a pilot's bug report ([#48](https://github.com/AndriiShramko/ShramkoGSFPV/pull/48)).
- [@200msEthan](https://github.com/200msEthan): tests of the scene picker's tab list: the order, one tab per name, the built-in names refused ([#56](https://github.com/AndriiShramko/ShramkoGSFPV/pull/56)).
- [@200msEthan](https://github.com/200msEthan): tests of the lap clock's text: hundredths are cut and never rounded up, a minute rolls over at the right millisecond ([#71](https://github.com/AndriiShramko/ShramkoGSFPV/pull/71)).
- [@DivyashreeR008](https://github.com/DivyashreeR008): the same tab list, tested at the same time; the check that a tab is there before it is taken away is part of the test on `main` ([#61](https://github.com/AndriiShramko/ShramkoGSFPV/pull/61)).
- [@Arrkkkk](https://github.com/Arrkkkk): a Betaflight `diff all` whose empty mode slots are printed with channel 255 is imported instead of refused as a whole, found with six real dumps that now test every rates type ([#41](https://github.com/AndriiShramko/ShramkoGSFPV/pull/41)).
- [@Arrkkkk](https://github.com/Arrkkkk): `pnpm i18n:report`, a table of missing, untranslated and mismatched texts for every language of the simulator and the site ([#37](https://github.com/AndriiShramko/ShramkoGSFPV/pull/37)).
- [@Arrkkkk](https://github.com/Arrkkkk): the 7-inch long-range quad, an iFlight Chimera7 Pro V2 class preset with a [source for every number](docs/research/chimera7-pro-v2.md) and its own flight tests ([#55](https://github.com/AndriiShramko/ShramkoGSFPV/pull/55)).
- [@mdabydeen](https://github.com/mdabydeen): a starred scan keeps its title and its walls badge when the list of flown scans is full, found and fixed with four tests ([#60](https://github.com/AndriiShramko/ShramkoGSFPV/pull/60)).

## Documentation

- [@Arrkkkk](https://github.com/Arrkkkk): the [glossary](docs/glossary.md) for first-time pilots ([#34](https://github.com/AndriiShramko/ShramkoGSFPV/pull/34)), the [EdgeTX radio setup](docs/radio-setup.md) ([#35](https://github.com/AndriiShramko/ShramkoGSFPV/pull/35)) and [your first flight in 5 minutes](docs/first-flight.md) ([#36](https://github.com/AndriiShramko/ShramkoGSFPV/pull/36)).
- [@guirbmuller](https://github.com/guirbmuller): [why a scene won't open](docs/scene-errors.md), message by message ([#57](https://github.com/AndriiShramko/ShramkoGSFPV/pull/57)), and [fly with a gamepad](docs/gamepad-setup.md), step by step ([#58](https://github.com/AndriiShramko/ShramkoGSFPV/pull/58)).
- [@numann44](https://github.com/numann44) and [@Arxiel](https://github.com/Arxiel): [record a flight and share a scan](docs/record-and-share.md), written by both at the same time and joined into one page ([#68](https://github.com/AndriiShramko/ShramkoGSFPV/pull/68), [#70](https://github.com/AndriiShramko/ShramkoGSFPV/pull/70)).

Want to be on this list? [CONTRIBUTING.md](CONTRIBUTING.md) says how, and the [good first issues](https://github.com/AndriiShramko/ShramkoGSFPV/issues?q=is%3Aissue+state%3Aopen+label%3A%22good+first+issue%22) say with what.
