// ---- Messaging ----

export async function sendMessage(message) {
  const response = await browser.runtime.sendMessage(message);
  if (response && response.error) {
    throw new Error(response.error);
  }
  return response;
}

export function isValidIp(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    const num = parseInt(part, 10);
    return !isNaN(num) && num >= 0 && num <= 255 && part === num.toString();
  });
}

// Firefox built-in data collection consent. Mozilla counts reading the
// receiver's state as technical and interaction data, so without this consent
// the add-on does not contact the receiver.
export const DATA_CONSENT_PERMISSION = "technicalAndInteraction";

// Match patterns cannot express a private subnet and the receiver IP is
// user-typed, so the manifest grants all http origins and the popup warns
// when the user has revoked that access in extension settings.
export const RECEIVER_HOST_PATTERN = "http://*/*";

/**
 * Whether the user granted the optional data collection permission.
 * Only Firefox reports a `data_collection` key, so without the key there is no
 * consent to check.
 */
export async function dataConsentGranted() {
  const perms = await browser.permissions.getAll();
  if (!perms?.data_collection) return true;
  return perms.data_collection.includes(DATA_CONSENT_PERMISSION);
}

export async function hostPermissionGranted() {
  return browser.permissions.contains({ origins: [RECEIVER_HOST_PATTERN] });
}

/**
 * Set the footer status text, its tooltip, and the page lock.
 * The page stays locked (blurred, not clickable, not focusable) until the
 * status is 'connected'.
 * An 'error' status keeps its previous tooltip, which the caller sets.
 */
export function setStatus(text, className) {
  const el = document.getElementById("connectionStatus");
  if (el) {
    el.textContent = text;
    el.className = "connection-status" + (className ? " " + className : "");
    if (className !== "error") {
      el.title = "";
    }
    const mainEl = document.querySelector(".main");
    if (mainEl) {
      const locked = className !== "connected";
      mainEl.classList.toggle("locked", locked);
      // pointer-events: none does not stop keyboard access to the controls.
      mainEl.inert = locked;
    }
  }
}
