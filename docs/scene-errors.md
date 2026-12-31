# Why a scene won’t open

Find the message you saw when you tried to open the scan.

## Check the link

> This is not a SuperSplat link or scene id. Paste a link like superspl.at/scene/39e63ce9.

The simulator could not read a scene ID from the text. Copy the scene link from SuperSplat, or paste just the ID.

> This scene was removed at its author's request.

The author asked for this scene to be removed. Choose a different scene.

> This scan is no longer on SuperSplat (deleted or made private). Pick another scan.

SuperSplat or its file server returned 404 or 410. The link no longer gives access to the scan. Pick another scan.

## Check the connection and the device

> The SuperSplat servers did not answer. Check your connection and try again in a minute.

The request failed or the server returned an error. Check your connection, wait a minute and try the same link again.

> This scan is too large for this device. Pick a lighter scan, or open this one on a computer.

The scan contains more splats than this device can hold at once. Open a smaller scan, or try this one on a computer with more room.

## Check the file or format

> This scan's files on SuperSplat are damaged, so the simulator cannot open it. Try another scene, or tell its author.

The simulator found damaged files. Switch scenes or let the author know which scan failed.

> This scan is in a SuperSplat format the simulator cannot open yet (an animated scan). Choose another scan: scans in the usual formats open.

This is an animated scan. Pick a still scan instead.

> This scan uses a SuperSplat format the simulator cannot read yet. Pick another scan; this one will open after an update.

The reader found a format it cannot handle, such as a newer SOG version, or found no splats in the file. Try another scan for now.

## If you see another error

> Something went wrong: {msg}

The simulator has no specific message for this failure. The text in place of `{msg}` is the detail it received. Include that text if you [report the problem](https://github.com/AndriiShramko/ShramkoGSFPV/issues/new).
