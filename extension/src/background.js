const OP_STATUS_KEY = "threadsprintOpStatus";

const DEFAULT_SETTINGS = {
  enabled: true,
  messageLimit: 50,
  reloadAfterTrim: true
};

let processing = false;
let queuedRequest = null;

function normalizeSettings(input) {
  const merged = { ...DEFAULT_SETTINGS, ...(input || {}) };
  merged.enabled = Boolean(merged.enabled);
  merged.messageLimit = Math.max(10, Math.min(300, Math.round(Number(merged.messageLimit) || 50)));
  merged.reloadAfterTrim = true;
  return merged;
}

function isChatUrl(url) {
  return /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(String(url || ""));
}

async function setOp(state, message) {
  await browser.storage.local
    .set({
      [OP_STATUS_KEY]: {
        state,
        message,
        updatedAt: Date.now()
      }
    })
    .catch(() => undefined);
}

async function getChatTab(preferredTabId) {
  if (preferredTabId) {
    const tab = await browser.tabs.get(preferredTabId).catch(() => null);
    if (tab && tab.id && isChatUrl(tab.url)) {
      return tab;
    }
  }
  const tabs = await browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  const tab = tabs.find((candidate) => candidate && candidate.id && isChatUrl(candidate.url));
  return tab || null;
}

async function ensureBridgeReady(tabId) {
  try {
    await browser.tabs.sendMessage(tabId, { type: "THREADSPRINT_PING" }, { frameId: 0 });
    return;
  } catch (error) {
    await browser.tabs.executeScript(tabId, {
      code: 'document.documentElement && document.documentElement.removeAttribute("data-threadsprint-bridge-token");',
      frameId: 0
    });
    await browser.tabs.executeScript(tabId, { file: "src/content-bridge.js", frameId: 0 });
    await browser.tabs.insertCSS(tabId, { file: "styles/content.css", frameId: 0 }).catch(() => undefined);
  }
}

async function sendToTab(tabId, type, payload = {}) {
  await ensureBridgeReady(tabId);
  return browser.tabs.sendMessage(tabId, { type, ...payload }, { frameId: 0 });
}

async function waitTabComplete(tabId, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const tab = await browser.tabs.get(tabId).catch(() => null);
    if (!tab) {
      return false;
    }
    if (tab.status === "complete") {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

async function applyEnabledRequest(request) {
  try {
    const settings = normalizeSettings(request.settings);
    await browser.storage.local.set({ settings }).catch(() => undefined);

    const tab = await getChatTab(request.tabId);
    if (!tab || !tab.id) {
      await setOp("no_tab", "Saved. Open a ChatGPT tab to apply.");
      return;
    }

    const tabId = tab.id;
    await setOp("applying", settings.enabled ? "Enabling..." : "Disabling...");

    if (!settings.enabled) {
      await sendToTab(tabId, "SET_SETTINGS", { patch: settings }).catch(() => undefined);
      await sendToTab(tabId, "SETTINGS_UPDATED", { settings }).catch(() => undefined);
      await sendToTab(tabId, "RESTORE_ALL").catch(() => undefined);
      await browser.tabs.reload(tabId).catch(() => undefined);
      await setOp("disabled", "Disabled. Page reloaded.");
      return;
    }

    await sendToTab(tabId, "SET_SETTINGS", { patch: settings }).catch(() => undefined);
    await sendToTab(tabId, "SETTINGS_UPDATED", { settings }).catch(() => undefined);
    await sendToTab(tabId, "TRIM_NOW_FORCE", { patch: settings }).catch(() => undefined);

    if (settings.reloadAfterTrim) {
      await browser.tabs.reload(tabId).catch(() => undefined);
      const ready = await waitTabComplete(tabId);
      if (ready) {
        await sendToTab(tabId, "SET_SETTINGS", { patch: settings }).catch(() => undefined);
        await sendToTab(tabId, "SETTINGS_UPDATED", { settings }).catch(() => undefined);
        await sendToTab(tabId, "TRIM_NOW_FORCE", { patch: settings }).catch(() => undefined);
      } else {
        await setOp("degraded", "Enabled. Chat tab still loading; trim will apply once ready.");
        return;
      }
    }

    await setOp("enabled", "Enabled and applied.");
  } catch (error) {
    const message = String(error && error.message ? error.message : error);
    await setOp("failed", `Operation failed: ${message}`);
  }
}

async function runQueue() {
  if (processing) {
    return;
  }
  processing = true;
  try {
    while (queuedRequest) {
      const request = queuedRequest;
      queuedRequest = null;
      await applyEnabledRequest(request);
    }
  } finally {
    processing = false;
  }
}

browser.runtime.onMessage.addListener((message) => {
  if (!message || !message.type) {
    return undefined;
  }

  if (message.type === "THREADSPRINT_SET_ENABLED") {
    queuedRequest = {
      tabId: message.tabId || null,
      settings: normalizeSettings(message.settings || {})
    };
    setOp("queued", queuedRequest.settings.enabled ? "Enable queued..." : "Disable queued...").catch(() => undefined);
    runQueue().catch(() => undefined);
    return Promise.resolve({ accepted: true });
  }

  if (message.type === "THREADSPRINT_GET_OP_STATUS") {
    return browser.storage.local
      .get(OP_STATUS_KEY)
      .then((result) => result[OP_STATUS_KEY] || { state: "idle", message: "" })
      .catch(() => ({ state: "idle", message: "" }));
  }

  return undefined;
});
