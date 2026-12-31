# Fly with a gamepad

Gamepad support uses the browser's Gamepad API and is **not tested on real hardware yet**. See [Radios and devices](../README.md#radios-and-devices).

1. Plug in your gamepad. Open [the simulator](https://gsfpv.flyreelstudio.eu) in Chrome or Edge on a computer with WebGPU. Pick a scan and let it load.
2. On **Controls**, choose **Gamepad or radio as gamepad**. Move a stick so the browser can detect the gamepad. If you see **Waiting for movement…**, move the stick again.
3. If the simulator finds a saved setup or a controller with a known mapping, it takes you to **Check**. Go to step 7. Otherwise, choose your stick mode when asked. In **Mode 2**, the left stick controls throttle and yaw.
4. Follow the drawing. Press **Start** when prompted. Move both sticks in circles, reaching every corner until all four bars turn green. Let go, lower the throttle all the way and hold still while the wizard measures the centres.
5. Follow each arrow in turn. The wizard asks for throttle up, yaw right, pitch forward and roll right. Move only the stick shown. Hold it until the wizard finds the control, then follow the prompt to return it. Press **Next** if it appears.
6. At **Arm switch**, press the gamepad button you want to use once. Check that **Arm** lights up when you press it. To use the keyboard or the on-screen button instead, choose **Skip: arm with Space**.
7. On **Check**, move each stick and watch the knobs and bars follow it. Lower the throttle all the way. Its bar should be empty. If it still shows a value, press **Reverse** on the throttle row and check again. Leave **Arm** off.
8. Look at **Throttle stick** on the same screen. Most gamepad sticks spring back to the middle, and then the simulator picks **Stick in the centre (camera drone)** by itself. Press **Fly**. The motors start when you move a stick: push the throttle stick up to climb, down to descend, and let go to hold the height.
9. To fly the way FPV pilots do, choose **From zero (FPV)** instead, then press **Fly**. Hold the throttle all the way down and arm with the button you chose, or with **Space** or the on-screen **ARM** button if you skipped the switch. When the display says **ARMED**, gently raise the throttle to lift off.

Tried this with a gamepad? [Open an issue](https://github.com/AndriiShramko/ShramkoGSFPV/issues/new) with the gamepad model, browser and the step where the result matched or differed from this guide.
