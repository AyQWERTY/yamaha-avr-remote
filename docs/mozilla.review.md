The add-on communicates with one host: the receiver whose IP address the user enters. No analytics, no telemetry, no update server, no third-party code.

`technicalAndInteraction` is an optional data collection permission, requested from a click in the popup and read back with `permissions.getAll()`. It gates the background status polling only — one `getStatus` request every 5 seconds. When it is declined, that polling stops and the popup shows a notice explaining how to enable it; every control the user triggers keeps working.

The HTTP calls are unavoidable. The peer is the user's own Yamaha receiver on their own local network, and Yamaha's YamahaExtendedControl API — the vendor's documented protocol for these devices — is HTTP on port 80 with no TLS on the device. There is no other host anywhere in the code, so nothing can leave the local network.

The receiver IP and model name are stored in the browser profile with `browser.storage.local`; nothing is synced or uploaded.

A functional test needs a Yamaha receiver on the local network. Without one the footer reports a connection error, and the consent behaviour is still checkable: the notice in the popup is visible while the optional permission is off and disappears once it is granted.
