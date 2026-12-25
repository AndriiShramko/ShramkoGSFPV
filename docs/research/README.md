# Research and design notes

Written by the agents that built v0.2 / v0.3 (2026-09-25..27). They explain *why* the code is the
way it is; the plan for what is left is [`../architecture-v03.md`](../architecture-v03.md).

| File | What |
|---|---|
| `wizard-v2-spec.md` | the v0.2 calibration wizard (human-paced, drawn radio); superseded by v3 |
| `wizard-v3-user-paced-spec.md` | v3: every step started by the pilot; then "auto" pacing (the sticks move it on, no Start/Next) replaced the buttons, see `packages/input/src/calib.ts` `auto` |
| `latency-plan-2026-09-27.md` | why control latency felt 300-400 ms (compositor stuck 3 frames, 4K@30 Hz over HDMI, GPU queue behind DaVinci); the latency guard and HUD came from it |
| `voxel-plan-2026-09-27.md` | why the drone could not pass under chairs (voxel inflation), bake cost per voxel size, refine / cache / export plan |
| `settings-modes-respawn.md` | settings inventory, flight modes, spawn platform, rewind respawn, post-flight stats (v0.3 parts A-D) |
| `scenes-scale-recording-voxels.md` | SuperSplat catalogue API and CORS, scene scale, 60 fps recording, voxel overlay (v0.3 parts E-G) |
| `physics-pavo20.md` | BetaFPV Pavo20 Pro / Pro II data and how our model differs (v0.3 part H) |
| `blackbox-fit.md` | item 21 without and with data: what wave 1 changed, the BetaFPV `diff all` import (9 dumps, 2026.6.1), how Andrii records and sends a blackbox log, how `tools/blackbox` fits the preset from it (v0.3 H.3, H.4) |
| `drones-v08.md` | v0.8: the 5-inch freestyle, 5-inch race and X8 cinelifter presets (which models and why, published numbers with links, how each estimate was made), prop wash (`sim-core/src/wake.ts`), what pilots can send to fit them |
| `drone-models.md` | v0.9: what each of the nine presets carries (frame, motors, props, pack, FPV system, action camera) with maker links and a basis per fact, the cinelifter and cinema cameras (the Taurus X8 is sold without one; the preset's mass assumes a 2 kg Komodo-class rig), the payload choice, how the 3D models follow the numbers |
| `chimera7-pro-v2.md` | issue #20: the 7-inch long-range preset `chimera7prov2-6s` (iFlight Chimera7 Pro V2 class, 6S 8000 mAh), published numbers with links, how each estimate was made, what the simulator makes of it |
