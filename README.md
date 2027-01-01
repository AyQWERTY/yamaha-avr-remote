# Yamaha AVR Remote

A Firefox and Chrome extension that turns the browser into a remote for your Yamaha AV receiver.

[![Firefox Add-ons][amo-badge]][amo-link]

[amo-badge]: https://img.shields.io/amo/rating/yamaha-avr-remote?label=Firefox&style=for-the-badge&logo=firefoxbrowser
[amo-link]: https://addons.mozilla.org/firefox/addon/yamaha-avr-remote/

## Features

- Power on / standby
- Volume slider with dB display and mute
- Input source selection (list pulled from the receiver)
- Net Radio: search stations, browse folders and play a station
- Sound programs and Straight mode
- Bass, treble and subwoofer tone controls
- Extra Bass and Enhancer toggles
- Live status — the popup auto-refreshes the receiver's state
- Now playing in the header for net/USB sources (Spotify, USB, net
  services): artist, track, album art and transport controls

The extension talks directly to the receiver's built-in HTTP API
(YamahaExtendedControl) on port 80. Inputs, sound programs and
volume/tone ranges are read from the receiver itself, so it adapts to any
supported Yamaha model. No data is collected or sent anywhere except the
local receiver.

Now playing display and transport controls are limited to net/USB inputs
(`play_info_type: netusb` in `getFeatures`). CD and tuner now-playing
information is intentionally not supported.

<div style="display: flex; gap: 8px">
  <img src="assets/popup.png" alt="Popup screenshot"
    style="flex: 1 1 auto; min-width: 0; height: auto">
  <img src="assets/nowPlaying.png" alt="Now playing in the header"
    style="flex: 1 1 auto; min-width: 0; height: auto">
</div>

## Install

**Firefox:** install it from [Firefox Add-ons][amo-link].

**Chrome 148 or later:**

1. Download this repository and unpack it to a folder that you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder.

## Usage

1. Open the popup and enter your receiver's IPv4 address in the footer
   field. It is saved in the browser and reused on the next open.
2. If the popup asks for access to the receiver, click **Allow**, confirm,
   and open the popup again.
3. Use the controls. The popup reconnects automatically when opened.

See the [privacy policy](docs/privacy.md) for what the extension stores.

## Development

```sh
npm install
npm run dev      # run in a temporary Firefox profile
npm run lint     # web-ext lint
npm run build    # package to web-ext-artifacts/
npm run icons    # regenerate icon PNGs from icons/icon.svg (dev only)
```

There is no build step — the XPI is the source itself (plain HTML/CSS/JS).

## Project layout

- `manifest.json` — MV3 manifest, `storage` permission and optional host access
- `background/service-worker.js` — HTTP calls to the receiver API, except the connection test
- `popup/` — popup UI and state (`api.js` fetches/caches features,
  `controls.js` wires up the controls, `state.js` holds state and storage)
