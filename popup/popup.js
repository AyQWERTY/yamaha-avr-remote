import { state, FEATURES_CACHE_KEY, LAST_SOUND_PROGRAM_KEY } from "./state.js";
import * as api from "./api.js";
import * as controls from "./controls.js";
import {
  isValidIp,
  setStatus,
  dataConsentGranted,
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
  chrome.storage.local.remove([
    "yamahaIp",
    "yamahaModel",
    FEATURES_CACHE_KEY,
    LAST_SOUND_PROGRAM_KEY,
  ]);
}

/**
 * The user declined the optional data collection permission: background
 * status polling is off, so the header needs a nudge to re-enable it.
 */
function showConsentNotice() {
  document.getElementById("consentNotice").hidden = false;
}

async function connect(ip) {
  const gen = controls.beginConnection();
  setStatus("Connecting...", "connecting");

  try {
    const response = await fetchStatusFromIp(ip);
    if (!controls.isCurrentConnection(gen)) return;

    await chrome.runtime.sendMessage({ action: "setYamahaIp", ip });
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

  if (!(await dataConsentGranted())) showConsentNotice();

  // Load saved IP from storage
  const stored = await new Promise((resolve) => {
    chrome.storage.local.get("yamahaIp", (data) => resolve(data.yamahaIp));
  });

  if (stored) {
    ipInput.value = stored;
    connect(stored);
  } else {
    setStatus("Not connected", "");
  }

  document.getElementById("consentEnable").addEventListener("click", () => {
    // permissions.request() only prompts when called from a user-activated
    // handler, so it has to run here rather than in the background script.
    // The request is issued before window.close() so the popup panel does not
    // cover the prompt.
    browser.permissions.request({
      data_collection: [DATA_CONSENT_PERMISSION],
    });
    window.close();
  });

  // Debounced IP input handler
  ipInput.addEventListener("input", () => {
    const ip = ipInput.value.trim();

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
