A lightweight toolbar extension that turns Firefox into a remote control for your Yamaha AV receiver. It communicates directly with the receiver's built-in HTTP API (Yamaha Extended Control) — no accounts, no cloud, no extra software.

**What you can do**

- Power on / standby
- Volume slider with dB display and mute
- Switch input sources (list pulled from the receiver)
- Select sound programs and Straight mode (list pulled from the receiver)
- Adjust bass, treble and subwoofer levels
- Toggle Extra Bass and Enhancer
- Live status — the popup automatically refreshes the receiver's current state

**How it works**
Enter your receiver's IP address once; it's saved in this browser. Inputs, sound programs, and volume/tone ranges are all read from the receiver itself, so the extension adapts to any supported Yamaha model automatically.

**Data**
The only device this extension ever talks to is your own receiver, on your own network. It sends the receiver's IP address and the commands you choose (power, volume, input, tone), and reads back the receiver's current state — power, volume, input, tone levels, and the playing track for net/USB sources. Nothing leaves your network, nothing is stored on a server, and there is no analytics.

The background refresh that keeps the header up to date is the optional part. If you decline it during installation, every control still works; the header just updates only after you use one.
