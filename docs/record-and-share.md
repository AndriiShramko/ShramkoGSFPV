# Record a flight and share a scan

Record 60 fps video while you fly, render a video from a finished flight log, or share a scan with a picture of your view.

## Start and stop a recording

You can start or stop a recording in three ways:

1. Press **`F9`**.
2. On the recording bar, press **● REC** to start, then press **■ Stop** (or the blinking red recording dot) to stop.
3. Open the pause menu (`Esc` or `P`) and choose **Start recording** / **● Recording — stop** (**Record / stop**).

To record every flight automatically, switch on **Auto** on the recording bar (or **Auto-record** under **Settings → Recording**, off by default). Auto-record starts when you arm and stops 3 s after you disarm, saving into the last chosen folder.

If your browser cannot encode video, the bar shows: *This browser cannot encode video.*

## Where the file goes

- **Chrome or Edge on a computer:** Choose a folder once with **Choose a folder** (**Settings → Recording → Folder** or the recording bar). Videos are then saved directly to that folder without asking every time (*Saved … s to {name}*). You can switch folders with **Choose another folder** or remove the saved choice with **Forget this folder**. If the browser asks for folder access again, press **Allow saving to {name}**.
- **Other browsers (or with no folder chosen):** The browser keeps the video in memory (*Saved … s in the browser*). Press **Save file** before you close the tab — closing the tab beforehand loses the video.
- **2-minute limit in memory:** When the browser keeps the video in memory, recording stops automatically at 2 minutes (*Stopped at 2 min: this browser keeps the video in memory.*).

## Frame rate, video size and splitting long flights

Adjust recording defaults under **Settings → Recording**:

- **Frame rate:** **60 fps** (default) or **30 fps**, recorded at a constant frame rate (what DaVinci and Premiere expect).
- **Video size:** **1080p** (default), **1440p**, **4K (2160p)** or **As on screen**. Output is capped at the chosen height and is never larger than the picture on screen.
- **New file every:** **10 min** by default (**1–30 min**). A long flight is split into separate files so that if the tab crashes, only the last part is lost.

Recording and video export always draw in **Sorted** mode, and the on-screen crosshair is never drawn into videos.

## Save a flight as video after landing

You can render a finished flight from its flight log at 60 fps without recording live:

1. Open the pause summary panel (`Esc` or `P`) or your replays and choose **Save this flight as video (60 fps)**.
2. Pick **Video size** (**1080p**, **1440p** or **4K**) and press **Save video**.
3. Wait while the simulator renders frame by frame (*Frame {k} of {n}*). Keep the tab visible — rendering pauses while the tab is hidden (*paused while this tab is hidden*).
4. Press **Cancel** at any time to stop without saving a file (*Video not saved: cancelled.*).

When finished, the dialog reports the exported frame count at 60 fps (and notes if any frames were saved before the scan finished loading for their view). Very short flights (*This flight is too short for a video.*) or flights recorded on a different scan (*This flight was flown on another scan.*) cannot be exported.

## Share a scene or a flight

1. Press **`L`** or choose **Share this scene** (or **Share**, **Share this crash** / **Share your flight** after flying).
2. Wait for **Making your picture and link…** to finish. You get a share link to the scene page (`/s/<id>`) and a picture of your current view.
3. Choose how to share:
   - **Copy link** to copy the share link (*Link copied*), or **Copy the plain link** when sharing a course without a picture (save the course in the course editor first if you want it included in the link).
   - **Save picture** to download the image of your view, or **Share…** to use your device's share sheet.
   - For recorded flights, use **Share video…**, **Save video**, or **Save part {k} of {n}** for split recordings (if the recording is no longer in the tab, record the flight again).
4. If the picture link cannot be generated right away, the share buttons still share the scene's page and you can still press **Save picture**.

### Sharing to Instagram

Instagram has no share link. Pressing **Instagram** downloads the picture or video and copies the caption to your clipboard (*Saved, and the caption is copied: open Instagram, post the file and paste the caption.*). Open Instagram, upload the saved file and paste the caption.

If you open the Instagram button from outside a flight, only the caption is copied — fly the scene and share from the flight so a picture is included.

## Whose scan it is (crediting the author)

Scans loaded from SuperSplat belong to their authors. With **Settings → Recording → Whose scan it is** switched on (default), your first video of a scan outside the showcase displays a one-line notice on the recording bar with the scan's author and licence (or notes that it belongs to its author on SuperSplat):

> Scan by {author} ({license}). The video is yours, and so is the responsibility for how you use it: credit the author when you post it.

The video you record is yours to use, and you are responsible for crediting the scan's author and respecting its licence when you post it. Press **Don't show again** on the notice (or turn off **Whose scan it is** in Settings) if you do not want to see the reminder again.
