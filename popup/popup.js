import { state, FEATURES_CACHE_KEY, LAST_SOUND_PROGRAM_KEY } from "./state.js";
import * as api from "./api.js";
import * as controls from "./controls.js";
import {
  isValidIp,
  sendMessage,
  setStatus,
  dataConsentGranted,
  hostPermissionGranted,
  removeOtherOrigins,
  receiverOrigin,
  DATA_CONSENT_PERMISSION,
} from "./utils.js";

let autoTestTimer = null;

function clearAutoTestTimer() {
  if (autoTestTimer) {
    clearTimeout(autoTestTimer);
    autoTestTimer = null;
  }
}

/**
 * Fetch getStatus from a specific IP; doubles as the connection test.
 * @returns {Promise<Object>} Raw getStatus response.
 */
async function fetchStatusFromIp(ip) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  const response = await fetch(
    `http://${ip}:80/YamahaExtendedControl/v1/main/getStatus`,
    {
      method: "GET",
      signal: controller.signal,
    },
  ).finally(() => clearTimeout(timeout));
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}

/**
 * Wipe all persisted receiver data and reset the UI.
 * Run whenever the IP changes: cached features and the stored model name
 * may belong to a different receiver.
 */
function resetConnection() {
  controls.beginConnection(); // invalidate any in-flight connect
  controls.resetUI();
  api.invalidateFeatures();
  browser.storage.local.remove([
    "yamahaIp",
    "yamahaModel",
    FEATURES_CACHE_KEY,
    LAST_SOUND_PROGRAM_KEY,
  ]);
}

function showNotice(id) {
  document.getElementById(id).hidden = false;
}

function showHostNotice(ip) {
  // A connect() in flight can outlive an edit of the IP field.
  if (document.getElementById("ipInput").value.trim() !== ip) return;
  document.getElementById("hostNoticeIp").textContent = ip;
  showNotice("hostNotice");
}

async function connect(ip) {
  const gen = controls.beginConnection();

  // Reading the receiver's state counts as data collection for Mozilla, so
  // nothing may reach the receiver before the user consents and grants access
  // to its address. Every other request runs inside a successful connect() or
  // from controls that stay locked and inert until it succeeds.
  const consent = await dataConsentGranted();
  if (!controls.isCurrentConnection(gen)) return;
  const access = await hostPermissionGranted(ip);
  if (!controls.isCurrentConnection(gen)) return;
  if (!consent || !access) {
    // An IP edit removes the saved IP before connect(), so save it here to let
    // the next popup restore it.
    await browser.storage.local.set({ yamahaIp: ip });
    if (!controls.isCurrentConnection(gen)) return;
    controls.resetUI();
    setStatus("Not connected", "");
    if (!access) showHostNotice(ip);
    return;
  }

  // Not awaited, so that a slow or failed cleanup does not affect the
  // connection.
  removeOtherOrigins(ip).catch((err) =>
    console.warn("[removeOtherOrigins]", err.message),
  );

  setStatus("Connecting...", "connecting");

  try {
    // The receiver accepts no other command while it reads a list, and a
    // request of a closed popup can still run in the worker.
    await sendMessage({ action: "waitForListRequests" });
    if (!controls.isCurrentConnection(gen)) return;

    const response = await fetchStatusFromIp(ip);
    if (!controls.isCurrentConnection(gen)) return;

    await browser.storage.local.set({ yamahaIp: ip });
    if (!controls.isCurrentConnection(gen)) return;

    state.connected = true;
    await controls.initFromStatus(response, gen);
    if (!controls.isCurrentConnection(gen)) return;

    setStatus("Connected", "connected");
  } catch (err) {
    if (!controls.isCurrentConnection(gen)) return;
    state.connected = false;
    setStatus("Connection error", "error");
    // Store error in a data attribute for tooltip
    const el = document.getElementById("connectionStatus");
    if (el) el.title = err.message;
  }
}

// Initialize controls page
(async function init() {
  controls.showControls();

  const ipInput = document.getElementById("ipInput");

  if (!(await dataConsentGranted())) showNotice("consentNotice");

  // Load saved IP from storage
  const { yamahaIp } = await browser.storage.local.get("yamahaIp");

  if (yamahaIp) {
    ipInput.value = yamahaIp;
    connect(yamahaIp);
  } else {
    setStatus("Not connected", "");
  }

  // permissions.request() only prompts when called from a user-activated
  // handler, so it has to run here rather than in the background script.
  // The request is issued before window.close() so the popup panel does not
  // cover the prompt.
  document.getElementById("consentEnable").addEventListener("click", () => {
    browser.permissions.request({
      data_collection: [DATA_CONSENT_PERMISSION],
    });
    window.close();
  });

  document.getElementById("hostEnable").addEventListener("click", () => {
    const ip = document.getElementById("hostNoticeIp").textContent;
    browser.permissions.request({ origins: [receiverOrigin(ip)] });
    window.close();
  });

  // Debounced IP input handler
  ipInput.addEventListener("input", () => {
    const ip = ipInput.value.trim();
    // The notice names the previous IP. connect() decides again for the new one.
    document.getElementById("hostNotice").hidden = true;

    if (!ip) {
      resetConnection();
      setStatus("Not connected", "");
      clearAutoTestTimer();
      return;
    }

    if (!isValidIp(ip)) {
      setStatus("Invalid IP", "error");
      clearAutoTestTimer();
      return;
    }

    clearAutoTestTimer();
    autoTestTimer = setTimeout(() => {
      resetConnection();
      connect(ip);
    }, 800);
  });
})();
