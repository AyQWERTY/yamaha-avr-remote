The add-on communicates with one host: the receiver whose IP address the user enters. No analytics, no telemetry, no update server, no third-party code.

`technicalAndInteraction` is an optional data collection permission. Without it, the add-on sends no request to the receiver. `connect()` in `popup/popup.js` reads the permission with `permissions.getAll()` before the first request and stops if it is not granted. Every other request runs either inside a successful `connect()` (features, device info, now playing, status polling) or from controls that stay locked and `inert` until `connect()` succeeds (commands). While the permission is off, the popup shows a notice with a button that calls `permissions.request()` from the click handler.

The HTTP calls are unavoidable. The peer is the user's own Yamaha receiver on their own local network, and Yamaha's YamahaExtendedControl API — the vendor's documented protocol for these devices — is HTTP on port 80 with no TLS on the device. There is no other host anywhere in the code, so nothing can leave the local network.

The receiver IP and model name are stored in the browser profile with `browser.storage.local`; nothing is synced or uploaded.

A functional test needs a Yamaha receiver on the local network. Without one the footer reports a connection error, and the consent behaviour is still checkable: while the optional permission is off, the popup shows the notice and sends no request to the entered IP. After the permission is granted, open the popup again: the notice is gone and the popup connects.
