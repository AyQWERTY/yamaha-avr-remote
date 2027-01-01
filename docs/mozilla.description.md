A lightweight toolbar extension that turns Firefox into a remote control for your Yamaha AV receiver. It communicates directly with the receiver's built-in HTTP API (Yamaha Extended Control) — no accounts, no cloud, no extra software.

This is an unofficial extension. It is not affiliated with or endorsed by Yamaha.

**What you can do**

- Power on / standby
- Volume slider with dB display and mute
- Switch input sources (list pulled from the receiver)
- Search Net Radio stations, browse folders and play a station
- Select sound programs and Straight mode (list pulled from the receiver)
- Adjust bass, treble and subwoofer levels
- Toggle Extra Bass and Enhancer
- Live status — the popup automatically refreshes the receiver's current state

**How it works**
Enter your receiver's IP address once; it's saved in this browser. If the popup asks for access to that address, click Allow, confirm, and open the popup again. Inputs, sound programs, and volume/tone ranges are all read from the receiver itself, so the extension adapts to any supported Yamaha model automatically.

**Data**
The only device this extension ever talks to is your own receiver, on your own network. It sends the receiver's IP address and the commands you choose (power, volume, input, tone, radio search and playback), and reads back the receiver's current state — power, volume, input, tone levels, the Net Radio station list, and the playing track for net/USB sources. It connects only to the address you enter, nothing is stored on a server, and there is no analytics.

Firefox counts reading the receiver's state as technical data, so the extension asks for your consent at installation. Without it, the extension does not connect to the receiver. You can give consent later with the Enable button in the popup or in the add-on's permissions in Firefox settings.
