# iFlight Chimera7 Pro V2 class: the 7-inch long-range preset `chimera7prov2-6s`

Issue #20: one drone pilots fly that is not among the presets, every number with its source. Followed
`docs/adding-a-drone.md` section A; the estimates use the methods of `drones-v08.md` section 3.

## 1. Why this drone

The presets had whoops, two 5-inch quads and an X8 cinelifter, no 7-inch long-range quad. The Chimera7 Pro V2 is
iFlight's 7-inch long-range model, sold ready to fly (BNF / RTF, analog, O3 and O4 versions), and iFlight publishes
the frame, motors, props, weights and the motor's bench.

## 2. Published numbers

| What | Value | Source |
|---|---|---|
| Wheelbase | 327 mm (DeadCat geometry) | [iFlight, O4 6S HD](https://shop.iflight.com/Chimera7-Pro-V2-6S-O4-HD-Pro2259) |
| Motors | XING2 2809 1250KV | same |
| Props | HQ 7.5x3.7x3 (tri-blade) | same |
| Video | DJI O4 Air Unit Pro, dual antennas | same |
| Battery plug | XT60 | same |
| Dry weight | 725 g without battery (725 +-5 g on the O4 listing) | [iFlight, 6S HD RTF](https://shop.iflight.com/Chimera7-Pro-V2-6S-HD-RTF-Pro1898) |
| Take-off weight | "Takeoff Weight incl. 8000mAH: Approx. 1621+-5g" (HobbyRC's O3 listing: 1619 +-10 g; with 3300 mAh: 1165 +-10 g) | same; [HobbyRC](https://www.hobbyrc.co.uk/iflight-chimera7-pro-v2-hd-dji-o3-6s) |
| Recommended pack | "5S 3000mAh or 6S 3300mAh"; a Fullsend 6S 8000 mAh Li-ion is listed with the RTF | HobbyRC; iFlight RTF |
| Motor | 60.7 g with wires, 35.33 mm diameter, body 21.7 mm, 65.46 mOhm, 50 A peak | [XING2 2809 1250KV manual](https://www.rotorama.com/assets/docs/fe8d9ed02e294bf6f112c69108714583/47424-1/iflight-xing2-2809-1250kv-manual-en.pdf) |
| Motor bench, 24 V | GF 7040: 579 g at 5.00 A (50 %) ... 2092 g at 30.36 A (100 %); HQ 8x4x3: 994 g at 9.26 A ... 2933 g at 49.23 A | same manual, section 3.2 |

iFlight states no top speed and no flight time for this build.

The preset flies the 8000 mAh long-range pack, because iFlight's take-off weight is given with it and long range is
what the drone is for. Its mass, 1621 - 725 = 896 g, matches a 6S2P pack of 21700 Li-ion cells (12 cells of about
70 g); a LiPo of 8000 mAh would weigh about 1.1 kg.

## 3. From the numbers to the preset

| | `chimera7prov2-6s` | how |
|---|---|---|
| All-up weight | 1621 g | manufacturer (725 g + 896 g pack) |
| Thrust / weight | **5.2** (min 4.2, max 6.2) | bench at full throttle: 2092 g (7-inch) and 2933 g (8-inch), the 7.5-inch prop between them about 2.5 kg; x4 / 1.621 kg = 6.2 static, 0.84 of it under a loaded pack (the factor of `drones-v08.md`) |
| Inertia roll-pitch / yaw | 6.0e-3 / 1.04e-2 kg m^2 | sum of parts: four 60.7 g motors + 8 g props as points at 163.5 mm, four 25 g arms as rods from 30 mm, 350 g of plates and electronics, the pack as a 130 x 45 x 45 mm box 30 mm above the centre; roll 5.5e-3, pitch 6.7e-3 (the pack lies along the roll axis), the preset takes the mean |
| Motor lag tau | 22 ms (14-35) | J / (Kt^2/R + 2 Q0/w0): J = 2.0e-5 kg m^2, Kt = 60 / (2 pi 1250), R = 65.46 mOhm, hover 405 g per motor at about 9500 rpm (Ct 0.1): about 20 ms |
| Rotor inertia | 2.0e-5 kg m^2 | 8 g prop x 0.2 x R^2 + a bell of about 25 g at 15 mm |
| kappa | 0.015 m | Cq/Ct about 0.08 x 0.19 m |
| Rotor drag | 0.50 1/s | momentum theory sqrt(g rho A / m) = 0.91 1/s x 0.55 (Faessler et al. 2018) |
| Drag area horizontal / vertical | 260 / 2500 cm^2 | the vertical one sets the top speed to about 127 km/h and keeps the full-throttle climb (36 m/s) below the 5-inch quad's (42 m/s) |
| Pack, resistance per cell | 6S 8000 mAh, 10 mOhm | 21700 cells of 15-20 mOhm, two in parallel, wiring and XT60 |
| Rates, PID, throttle | Betaflight defaults | long-range pilots fly their own (paste `diff all`) |
| Camera uptilt | 20 deg | less than freestyle; long-range cruising |
| Crash threshold | 4 m/s | twice the 5-inch quad's mass on similar arms |

## 4. What the simulator makes of it (`packages/sim-core/test/model-chimera7.test.ts`)

Measured on this preset, against the 5-inch freestyle preset in brackets:

- Hover throttle 19 % on a full pack (25 %). Lower than the 5-inch quad although the TWR is lower: the TWR is
  defined at the loaded full-throttle voltage, and the Li-ion pack sags more at full throttle, so at hover there is
  more voltage per unit of TWR.
- Hover current 9.0 A, **45 min** on 85 % of 8000 mAh. The motor bench interpolated to hover thrust (about 3 A per
  motor, 12 A) gives about **34 min**; the model's current comes from kappa and the loaded rpm, as on every preset,
  and was left (the same kind of gap the racer has, `drones-v08.md`). The test band is 30-50 min.
- Climb 36 m/s after 8 s of full throttle (42); top speed about 127 km/h (150).
- Acro roll step with Betaflight's default PID: 1.3 % overshoot, no ringing, t63 17 ms (15 ms).
- Angle mode: 60.2 deg on roll and 60.4 deg on pitch with an 80 ms thumb, no crossing, 0.2 deg past level. With a
  slow 200 ms thumb on pitch the peak is 2.2 % over the limit, just outside the +-2 % band the crossing count uses:
  the same happens on both 5-inch presets (2.3 % and 2.2 %), so it belongs to the model, not to this preset.

## 5. Not checked

- No real Chimera7 has flown against the preset; a pilot's `diff all` and blackbox log (`adding-a-drone.md` section B)
  would replace the estimates.
- The 3D model is the open-x family drawn from the preset and `equipment.ts`; I did not look at it in the lab page.
