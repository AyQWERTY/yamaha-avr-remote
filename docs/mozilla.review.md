The add-on communicates with one host: the receiver whose IP address the user enters. No analytics, no telemetry, no update server, no third-party code.

`technicalAndInteraction` is an optional data collection permission. Without it, the add-on sends no request to the receiver. `connect()` in `popup/popup.js` reads the permission with `permissions.getAll()` before the first request and stops if it is not granted. Every other request runs either inside a successful `connect()` (features, device info, now playing, status polling) or from controls that stay locked and `inert` until `connect()` succeeds (commands). While the permission is off, the popup shows a notice with a button that calls `permissions.request()` from the click handler.

`http://*/*` is an optional host permission. The receiver's address is typed by the user, and match patterns cannot express a private network range. The add-on requests only `http://<receiver IP>/*`, from the click handler of the Allow button. `connect()` checks this access before the first request, in the same way as the consent. Users who granted `http://*/*` to an earlier version may keep that grant.

The HTTP calls are unavoidable. The peer is the user's own Yamaha receiver on their own local network, and Yamaha's YamahaExtendedControl API — the vendor's documented protocol for these devices — is HTTP on port 80 with no TLS on the device. The add-on connects only to the address that the user enters. There is no other host anywhere in the code.

The receiver IP, the model name, the supported features and the last sound program are stored in the browser profile with `browser.storage.local`; nothing is synced or uploaded.

A functional test needs a Yamaha receiver on the local network. Without one, the consent and access behaviour is still checkable. Enter any private IPv4 address. While the data permission or the access to that address is missing, the popup shows a notice for each and sends no request to the address. Grant each one with the button in its notice and open the popup again. When both notices are gone, the popup tries to connect, and without a receiver the footer reports a connection error.
