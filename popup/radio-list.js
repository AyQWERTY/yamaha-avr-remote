// Net Radio search and browsing through the receiver's list API. No DOM code.
//
// The receiver has one menu position for all clients. A list here is a snapshot
// of one menu: { name, layer, maxLine, rows }. Every operation checks that the
// receiver shows the expected menu.

import { sendMessage } from "./utils.js";

const PAGE_SIZE = 8; // API maximum
const ATTR_SELECT = 1 << 1;
const ATTR_PLAY = 1 << 2;
const ATTR_SEARCH = 1 << 3;

export const isFolder = (row) => Boolean(row.attribute & ATTR_SELECT);
export const isStation = (row) => Boolean(row.attribute & ATTR_PLAY);

/** The shown list no longer matches the receiver menu. */
export class StaleListError extends Error {}

/** The receiver answered with an error code, so it did not act on the request. */
class RefusedError extends Error {}

class MenuChangedError extends StaleListError {
  constructor() {
    super("The receiver menu was changed elsewhere. Please search again.");
  }
}

let generation = 0;
let runningGeneration = 0;
let pendingCalls = 0;

/** Tells whether the receiver is working on a list request. */
export const isListBusy = () => pendingCalls > 0;

/** Makes all started operations resolve to null and send no further requests. */
export function cancelOperations() {
  generation++;
}

async function call(message) {
  if (runningGeneration !== generation) throw new Error("Cancelled.");
  pendingCalls++;
  try {
    const { data } = await sendMessage(message);
    if (data.response_code !== 0) {
      throw new RefusedError(`Receiver error code ${data.response_code}.`);
    }
    return data;
  } finally {
    pendingCalls--;
  }
}

const getPage = (index) =>
  call({ action: "getListInfo", index, size: PAGE_SIZE });

const control = (type, index) =>
  call({ action: "setListControl", type, index });

// A short page would make the next page index invalid.
function assertCompletePage(page, start) {
  const expected = Math.min(PAGE_SIZE, page.max_line - start);
  if (page.list_info.length !== expected) {
    throw new Error("The receiver returned an incomplete page.");
  }
}

/** Makes a list from the first page of a menu. */
function toList(page) {
  assertCompletePage(page, 0);
  return {
    name: page.menu_name,
    layer: page.menu_layer,
    maxLine: page.max_line,
    rows: page.list_info,
  };
}

/**
 * Moves the menu, then reads it. A failure makes the list stale, except for a
 * refused move. A move without an answer may still have happened.
 */
async function moveThenRead(move, read) {
  let moved = false;
  try {
    await move();
    moved = true;
    return await read();
  } catch (error) {
    if (error instanceof StaleListError) throw error;
    if (!moved && error instanceof RefusedError) throw error;
    throw new StaleListError(`${error.message} Please search again.`);
  }
}

function assertSameMenu(page, list) {
  if (
    page.menu_name !== list.name ||
    page.menu_layer !== list.layer ||
    page.max_line !== list.maxLine ||
    // Different lists can have the same name, layer and row count.
    page.list_info.some((row, i) => {
      const known = list.rows[page.index + i];
      return known && known.text !== row.text;
    })
  ) {
    throw new MenuChangedError();
  }
}

/** Checks that the receiver still shows the row of the list at the index. */
async function assertRowShown(list, index) {
  const start = index - (index % PAGE_SIZE);
  const page = await getPage(start);
  assertSameMenu(page, list);
  // Ensures that the page holds the row, so that it was compared.
  assertCompletePage(page, start);
}

/** Finds a row of the current menu, whose first page is given, or returns -1. */
async function findRow(firstPage, matches) {
  let page = firstPage;
  for (let start = 0; ;) {
    const found = page.list_info.findIndex(matches);
    if (found !== -1) return start + found;
    start += PAGE_SIZE;
    if (start >= page.max_line) return -1;
    page = await getPage(start);
  }
}

/**
 * Moves to the menu that holds the search item: the root or its "Radio" menu.
 * Other menus are not tried, because their search can be for podcasts.
 * @returns {Promise<{layer: number, index: number}>} Layer of that menu and row
 * of the search item.
 */
async function openSearchMenu() {
  const findSearch = (page) =>
    findRow(page, (row) => row.attribute & ATTR_SEARCH);

  let page = await getPage(0);
  while (page.menu_layer > 0) {
    const { menu_layer } = page;
    if (menu_layer === 1 && page.menu_name === "Radio") {
      const index = await findSearch(page);
      if (index !== -1) return { layer: menu_layer, index };
    }
    await control("return");
    page = await getPage(0);
    if (page.menu_layer >= menu_layer) {
      throw new Error("The receiver menu does not go back.");
    }
  }

  let index = await findSearch(page);
  if (index === -1) {
    const radio = await findRow(page, (row) => row.text === "Radio");
    if (radio !== -1) {
      await control("select", radio);
      page = await getPage(0);
      index = await findSearch(page);
    }
  }
  if (index === -1) {
    throw new Error("This receiver does not support station search.");
  }
  return { layer: page.menu_layer, index };
}

/** Resolves to null when a cancel or a newer search made it outdated. */
function enqueue(operation) {
  const own = generation;
  // Receiver calls depend on the menu position, so operations never overlap.
  // A Web Lock is granted in request order.
  return navigator.locks.request("receiver-menu", async () => {
    if (own !== generation) return null;
    runningGeneration = own;
    try {
      const value = await operation();
      return own === generation ? value : null;
    } catch (error) {
      if (own === generation) throw error;
      return null;
    }
  });
}

export function search(text) {
  cancelOperations();
  return enqueue(async () => {
    const { layer, index } = await openSearchMenu();
    await call({ action: "setSearchString", text, index });
    const page = await getPage(0);
    if (page.menu_layer !== layer + 1) throw new MenuChangedError();
    return toList(page);
  });
}

/** Appends the next rows to the list. Resolves to the added rows. */
export function loadMore(list) {
  return enqueue(async () => {
    // The next page has no loaded rows to compare, so check the first one.
    assertSameMenu(await getPage(0), list);
    const page = await getPage(list.rows.length);
    assertSameMenu(page, list);
    assertCompletePage(page, list.rows.length);
    list.rows.push(...page.list_info);
    return page.list_info;
  });
}

/** Enters the folder at the given row and resolves to its list. */
export function openFolder(list, index) {
  return enqueue(async () => {
    await assertRowShown(list, index);
    return moveThenRead(
      () => control("select", index),
      async () => {
        const child = await getPage(0);
        if (child.menu_layer !== list.layer + 1) throw new MenuChangedError();
        return toList(child);
      },
    );
  });
}

/** Starts the station at the given row. The menu does not move. */
export function playStation(list, index) {
  return enqueue(async () => {
    await assertRowShown(list, index);
    await control("play", index);
    return true;
  });
}

/** Returns from the list to its parent. Resolves to the parent. */
export function goBack(list, parent) {
  return enqueue(async () => {
    assertSameMenu(await getPage(0), list);
    await moveThenRead(
      () => control("return"),
      async () => assertSameMenu(await getPage(0), parent),
    );
    return parent;
  });
}
