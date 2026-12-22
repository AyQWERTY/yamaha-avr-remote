## Single purpose

Control a Yamaha AV receiver on the user's own network from the browser toolbar.

## Permission justification

### storage

Saves the receiver's IP address, its model name, the list of features it supports and the last sound program used. The popup needs them to reconnect and to show the right controls. The data stays in `storage.local`.

### Host permission (optional, http://*/*)

The extension sends commands to the receiver and reads its state over HTTP. The user types the receiver's IP address, so the address is not known in advance, and match patterns cannot express a private network range. For this reason the manifest declares the pattern as optional.

The extension never requests the whole pattern. It requests only `http://<receiver IP>/*`, after the user enters the address and clicks Allow. When the user connects to a different receiver, the extension removes the access to the previous one. It has no content scripts and does not read web pages.

The receiver's control interface (Yamaha Extended Control) works over HTTP on port 80 and has no HTTPS. The extension is a client for a server that the user specifies (User Data FAQ, question 15). It sends no data to any developer server.

## Remote code

No, I am not using remote code. All scripts are in the package. The receiver returns only JSON data and album art images.

## Privacy policy URL

https://github.com/AyQWERTY/yamaha-avr-remote/blob/main/docs/privacy.md

## Test instructions

A full test needs a Yamaha receiver with Yamaha Extended Control on the local network. Without one, you can check the access flow:

1. Open the popup and enter any private IPv4 address. The popup asks for access to that address and sends no request to it.
2. Click Allow and confirm the browser prompt if it appears.
3. Open the popup again. The notice is gone and the extension tries to connect. Without a receiver, the footer shows "Connection error".
