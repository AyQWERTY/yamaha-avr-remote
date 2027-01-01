// Net Radio screen, shown in place of the controls page.

import {
  StaleListError,
  cancelOperations,
  goBack,
  isFolder,
  isStation,
  loadMore,
  openFolder,
  playStation,
  search,
} from "./radio-list.js";

const SEARCH_DEBOUNCE_MS = 400;
const IDLE_MESSAGE = "Search for a station";
const EMPTY_MESSAGE = "No stations found";
const EMPTY_HINT = "Try another name";

const main = document.querySelector(".main");
const screen = document.getElementById("page-radio");
const openButton = document.getElementById("radioButton");
const powerButton = document.getElementById("powerToggleHeader");
const form = document.getElementById("radioSearchForm");
const input = document.getElementById("radioQuery");
const clearButton = document.getElementById("radioClear");
const backButton = document.getElementById("radioBack");
const title = document.getElementById("radioTitle");
const count = document.getElementById("radioCount");
const actionError = document.getElementById("radioActionError");
const scroller = document.getElementById("radioScroller");
const rowsElement = document.getElementById("radioRows");
const messageElement = document.getElementById("radioMessage");
const messageText = document.getElementById("radioMessageText");
const messageHint = document.getElementById("radioMessageHint");
const retryButton = document.getElementById("radioRetry");
const pageError = document.getElementById("radioPageError");
const pageErrorText = document.getElementById("radioPageErrorText");
const sentinel = document.getElementById("radioSentinel");
const statusElement = document.getElementById("radioStatus");
const loadMoreButton = document.getElementById("radioLoadMore");

let list = null;
let parents = []; // { list, index, scrollTop } of the folders that lead to `list`
let busy = false;
let failed = false; // stops automatic paging until an operation succeeds
let paging = false; // the latest operation loads a page
let pendingClick = null; // row click made while a page was loading
let clickFocus = null; // focused element at the time of that click
let observer = null;
let onPlayed = null;
let query = ""; // trimmed search text that the screen reacted to
let searchTimer = null; // not null while a search waits to be sent
let playingName = ""; // station name that the receiver reports, or empty

/** Tells screen readers about a change. The live region is not visible. */
function announce(text) {
  // Screen readers can repeat a live region that gets the same text again.
  if (statusElement.textContent !== text) statusElement.textContent = text;
}

/** Shows a message in the middle of the results box, or hides it. */
function showMessage(
  text,
  { hint = "", isError = false, canRetry = false } = {},
) {
  messageElement.hidden = !text;
  messageElement.classList.toggle("error", isError);
  messageText.textContent = text;
  messageHint.textContent = hint;
  messageHint.hidden = !hint;
  retryButton.hidden = !canRetry;
}

/** Shows an error of a list that stays, in place of its row count. */
function showActionError(text) {
  actionError.textContent = actionError.title = text;
  actionError.hidden = !text;
  count.hidden = Boolean(text);
}

/**
 * Marks the screen as waiting.
 * @param {string} [skeletons] - "list" shows them in place of the rows, "more"
 * after the rows.
 */
function setBusy(value, skeletons = "") {
  busy = value;
  // The end of any wait also ends the look of a search.
  if (!value) screen.classList.remove("searching");
  scroller.dataset.skeletons = skeletons;
  scroller.setAttribute("aria-busy", String(value));
}

function createButton(text, className, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `radio-row ${className}`;
  button.title = label;
  button.setAttribute("aria-label", label);
  const name = document.createElement("span");
  name.className = "radio-name";
  name.textContent = text;
  button.append(name);
  return button;
}

function createItem(button) {
  const item = document.createElement("li");
  item.append(button);
  return item;
}

/** The ".." row. It is not a receiver row, so it has no index. */
function createUpRow(parent) {
  const button = createButton("..", "up", `Back to ${parent.list.name}`);
  button.addEventListener("click", back);
  return createItem(button);
}

/**
 * Tells whether the receiver plays the station. The list API does not report it
 * for Net Radio, so the names are compared. The receiver adds the place and the
 * language to the name: "Name (City/Language)".
 */
function isPlaying(row) {
  if (!row.text || !playingName.startsWith(row.text)) return false;
  const suffix = playingName.slice(row.text.length);
  // Two groups mean that the first one belongs to the name of another station.
  return !suffix || (/^ \(.+\)$/.test(suffix) && !suffix.includes(") ("));
}

/** Marks the station with the name that the receiver reports. */
export function setPlayingStation(name) {
  if (name === playingName) return;
  playingName = name;
  for (const button of rowsElement.querySelectorAll(".station")) {
    button.classList.toggle(
      "playing",
      isPlaying(list.rows[button.dataset.index]),
    );
  }
}

function createRow(row, index) {
  let button;
  if (isFolder(row)) {
    button = createButton(row.text, "folder", `Open folder ${row.text}`);
    button.addEventListener("click", () => open(index));
  } else if (isStation(row)) {
    button = createButton(row.text, "station", `Play ${row.text}`);
    button.classList.toggle("playing", isPlaying(row));
    button.addEventListener("click", () => play(index));
  } else {
    button = createButton(row.text, "", `${row.text} is not available`);
    button.disabled = true;
  }
  button.dataset.index = index;
  return createItem(button);
}

const rowButton = (index) =>
  rowsElement.querySelector(`[data-index="${index}"]`);

function appendRows(rows, start) {
  rowsElement.append(...rows.map((row, i) => createRow(row, start + i)));
}

/**
 * Shows the count or the empty message that match the loaded rows.
 * @param {boolean} [samePage] - true after a further page of the shown list. An
 * unchanged count then leaves the live region alone.
 */
function updateSummary(samePage = false) {
  const complete = list.rows.length >= list.maxLine;
  const hasStations = list.rows.some(isStation);
  // Search results start with filter folders, so only folders means no match.
  const nothing =
    complete && !hasStations && (parents.length === 0 || list.maxLine === 0);
  const folders = list.rows.filter(isFolder).length;

  let label = "";
  if (hasStations) label = `${list.maxLine - folders} stations`;
  // Rows that are not loaded yet can be stations.
  else if (!nothing) {
    label = `${list.maxLine} ${complete ? "folders" : "items"}`;
  }
  const unchanged = samePage && label === count.textContent;
  count.textContent = label;

  // A folder keeps its ".." row. The hint is about a search.
  const inFolder = parents.length > 0;
  const hint = inFolder ? "" : EMPTY_HINT;
  rowsElement.hidden = nothing && !inFolder;
  showMessage(nothing ? EMPTY_MESSAGE : "", { hint: nothing ? hint : "" });
  if (nothing) announce([EMPTY_MESSAGE, hint].filter(Boolean).join(". "));
  else if (!unchanged) announce(label);
}

function showList(next) {
  list = next;
  rowsElement.replaceChildren();
  const parent = parents.at(-1);
  if (parent) rowsElement.append(createUpRow(parent));
  appendRows(list.rows, 0);
  title.textContent = list.name;
  updateSummary();
}

function clearList() {
  list = null;
  parents = [];
  pendingClick = null;
  rowsElement.replaceChildren();
  rowsElement.hidden = false;
  title.textContent = "Net Radio";
  count.textContent = "";
  showActionError("");
  pageError.hidden = true;
  showMessage(IDLE_MESSAGE);
}

/** Makes the observer report the sentinel again if it is still in view. */
function watchSentinel() {
  observer.unobserve(sentinel);
  observer.observe(sentinel);
}

/**
 * Runs one receiver operation and applies its result. The result is null when
 * the operation was cancelled or a newer search replaced it. The screen then
 * belongs to the newer action.
 */
async function run(message, operation, apply, skeletons = "") {
  const focused = clickFocus ?? document.activeElement;
  clickFocus = null;
  // The user can move on during a wait, for example to type a new search.
  const mayFocus = () =>
    document.activeElement === focused ||
    document.activeElement === document.body;
  const hadList = Boolean(list);
  const { scrollTop } = scroller;
  paging = skeletons === "more";
  // A page load can start by itself, so it keeps the error of the last action.
  if (paging) pageError.hidden = true;
  else showActionError("");
  setBusy(true, skeletons);
  if (message) announce(message);
  try {
    const result = await operation();
    if (result === null) return;
    setBusy(false);
    failed = false;
    pageError.hidden = true;
    apply(result, mayFocus);
    watchSentinel();
    const click = pendingClick;
    pendingClick = null;
    click?.();
  } catch (error) {
    setBusy(false);
    pendingClick = null;
    // Written even if unchanged, because a silent page load can repeat the error
    // of the action before it.
    statusElement.textContent = error.message;
    const stale = error instanceof StaleListError;
    if (stale || !hadList) {
      failed = true;
      clearList();
      // Without a list before it, the failed operation was a search.
      showMessage(error.message, { isError: true, canRetry: !hadList });
      if (stale && mayFocus()) input.focus();
    } else if (paging) {
      failed = true;
      pageErrorText.textContent = error.message;
      pageError.hidden = false;
      // A retry hides its button during the wait, which drops the focus.
      if (focused === loadMoreButton && mayFocus()) loadMoreButton.focus();
    } else {
      showActionError(error.message);
      // Skeletons hide the rows, which drops the focus and the scroll position.
      // Without them the user can scroll during the wait.
      if (skeletons === "list") scroller.scrollTop = scrollTop;
      if (mayFocus()) focused.focus({ preventScroll: true });
      watchSentinel();
    }
  }
}

/** Tells whether a click must be dropped now. Keeps it if a page is loading. */
function deferred(click) {
  if (busy && paging) {
    const focused = document.activeElement;
    pendingClick = () => {
      clickFocus = focused;
      click();
    };
  }
  return busy;
}

function open(index) {
  if (deferred(() => open(index))) return;
  const parent = { list, index, scrollTop: scroller.scrollTop };
  run(
    "Loading…",
    () => openFolder(parent.list, index),
    (child, mayFocus) => {
      parents.push(parent);
      showList(child);
      scroller.scrollTop = 0;
      if (mayFocus()) {
        rowsElement.querySelector(".up").focus({ preventScroll: true });
      }
    },
    "list",
  );
}

function play(index) {
  if (deferred(() => play(index))) return;
  const current = list;
  const button = rowButton(index);
  button.classList.add("starting");
  run(
    `Starting ${current.rows[index].text}…`,
    () =>
      playStation(current, index).finally(() =>
        button.classList.remove("starting"),
      ),
    () => {
      announce("");
      onPlayed();
    },
  );
}

function back() {
  if (deferred(back)) return;
  const parent = parents.at(-1);
  run(
    "Loading…",
    () => goBack(list, parent.list),
    (_, mayFocus) => {
      parents.pop();
      showList(parent.list);
      scroller.scrollTop = parent.scrollTop;
      if (mayFocus()) rowButton(parent.index).focus({ preventScroll: true });
    },
    "list",
  );
}

function loadNextPage(focusNewRows = false) {
  const current = list;
  const start = current.rows.length;
  // The retry button is an action of the user.
  if (focusNewRows) showActionError("");
  run(
    // A page load that starts by itself is silent.
    focusNewRows ? "Loading…" : "",
    () => loadMore(current),
    (rows, mayFocus) => {
      appendRows(rows, start);
      if (focusNewRows) announce("");
      updateSummary(true);
      // The retry button is hidden now, so its focus needs a new place.
      if (focusNewRows && mayFocus()) rowButton(start)?.focus();
    },
    "more",
  );
}

function cancelSearchTimer() {
  clearTimeout(searchTimer);
  searchTimer = null;
}

/** Drops the search and its list. */
function resetSearch(announcement = "") {
  cancelSearchTimer();
  cancelOperations();
  failed = false;
  setBusy(false);
  clearList();
  announce(announcement);
}

/** Drops the old list and shows that the result of a new search is due. */
function showSearching() {
  resetSearch("Searching…");
  paging = false;
  setBusy(true, "list");
  screen.classList.add("searching");
}

function sendSearch() {
  cancelSearchTimer();
  const text = query;
  run("Searching…", () => search(text), showList, "list");
}

function scheduleSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(sendSearch, SEARCH_DEBOUNCE_MS);
}

function onQueryChange() {
  clearButton.hidden = !input.value;
  const text = input.value.trim();
  if (text === query) return;
  query = text;
  if (!text) {
    resetSearch();
    return;
  }
  showSearching();
  scheduleSearch();
}

function openRadio() {
  main.classList.add("radio-open");
  screen.hidden = false;
  input.focus();
}

/** Leaves the screen and drops its list. Safe to call when it is closed. */
export function closeRadio() {
  if (screen.hidden) return;
  const hadFocus = screen.contains(document.activeElement);
  input.value = "";
  query = "";
  clearButton.hidden = true;
  resetSearch();
  screen.hidden = true;
  main.classList.remove("radio-open");
  if (!hadFocus) return;
  openButton.focus();
  // The radio button cannot take the focus in standby.
  if (document.activeElement !== openButton) powerButton.focus();
}

export function setRadioAvailable(available) {
  openButton.hidden = !available;
}

/**
 * Attach all listeners. Called once when the popup opens.
 * @param {() => void} played - called after the receiver accepted a station.
 */
export function initRadio(played) {
  onPlayed = played;
  openButton.addEventListener("click", openRadio);
  clearList();
  backButton.addEventListener("click", closeRadio);
  loadMoreButton.addEventListener("click", () => loadNextPage(true));
  retryButton.addEventListener("click", () => {
    // The button hides during the search.
    input.focus();
    form.requestSubmit();
  });

  // Enter sends a waiting search at once, or retries after an error. Otherwise
  // the search already runs or its result is shown.
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onQueryChange();
    if (searchTimer === null && !failed) return;
    showSearching();
    sendSearch();
  });

  // No search is sent during an IME composition. The stopped timer stays set, so
  // that the end of the composition can restart it.
  input.addEventListener("input", (event) => {
    onQueryChange();
    if (event.isComposing) clearTimeout(searchTimer);
  });
  input.addEventListener("compositionstart", () => clearTimeout(searchTimer));
  input.addEventListener("compositionend", () => {
    onQueryChange();
    if (searchTimer !== null) scheduleSearch();
  });

  clearButton.addEventListener("click", () => {
    input.value = "";
    onQueryChange();
    input.focus();
  });

  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting || busy || failed || !list) return;
      if (list.rows.length >= list.maxLine) return;
      loadNextPage();
    },
    { root: scroller, rootMargin: "200px" },
  );
  observer.observe(sentinel);
}
