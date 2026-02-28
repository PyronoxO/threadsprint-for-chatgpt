const enabledEl = document.getElementById("enabled");
const messageLimitEl = document.getElementById("messageLimit");
const messageLimitValueEl = document.getElementById("messageLimitValue");
const presetLightEl = document.getElementById("presetLight");
const presetDefaultEl = document.getElementById("presetDefault");
const presetDeepEl = document.getElementById("presetDeep");
const trimNowEl = document.getElementById("trimNow");
const supportLinkEl = document.getElementById("supportLink");
const metricsEl = document.getElementById("metrics");
const statusEl = document.getElementById("status");

const PRESET_LIMITS = { light: 30, default: 50, deep: 80 };
const BRIDGE_TOKEN_ATTR = "data-threadsprint-bridge-token";
let opStatusTimer = null;
let opStatusSeenAt = 0;

metricsEl.textContent = "Loading metrics...";
statusEl.textContent = "Initializing...";

function setStatus(text) {
  statusEl.textContent = text;
}

async function refreshOpStatus() {
  const op = await browser.runtime.sendMessage({ type: "THREADSPRINT_GET_OP_STATUS" }).catch(() => null);
  if (!op || !op.message) {
    return;
  }
  const updatedAt = Number(op.updatedAt || 0);
  if (updatedAt >= opStatusSeenAt) {
    opStatusSeenAt = updatedAt;
    setStatus(op.message);
  }
}

function setLimitValue(value) {
  const numeric = Math.max(20, Math.min(300, Number(value) || 50));
  messageLimitEl.value = String(numeric);
  messageLimitValueEl.value = String(numeric);
}

function syncEnabledUi(enabled) {
  trimNowEl.disabled = !enabled;
  trimNowEl.title = enabled ? "" : "Enable ThreadSprint to trim";
}

function setToggleUiBusy(busy) {
  enabledEl.disabled = busy;
}

function normalizeSettings(input) {
  const merged = { enabled: true, messageLimit: 50, reloadAfterTrim: true, ...(input || {}) };
  merged.enabled = Boolean(merged.enabled);
  merged.messageLimit = Math.max(10, Math.min(300, Math.round(Number(merged.messageLimit) || 50)));
  merged.reloadAfterTrim = true;
  return merged;
}

async function getActiveChatTab() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0] || null;
  if (!tab || !tab.id) {
    return null;
  }
  if (!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab.url || "")) {
    return null;
  }
  return tab;
}

function isMissingReceiverError(error) {
  const message = String(error && error.message ? error.message : error || "");
  return message.includes("Receiving end does not exist") || message.includes("Could not establish connection");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runDirectTrim(tabId, keepCount) {
  return browser.tabs.executeScript(tabId, {
    frameId: 0,
    code: `(async () => {
      try {
        const keep = Math.max(10, Math.min(300, Number(${Number(keepCount) || 50})));
        const selectors = [
          'article[data-testid^="conversation-turn-"]',
          '[data-testid^="conversation-turn-"]',
          '[data-message-author-role]'
        ];
        const map = new Map();
        for (const selector of selectors) {
          for (const el of document.querySelectorAll(selector)) {
            if (!(el instanceof HTMLElement)) continue;
            const container =
              el.closest('article[data-testid^="conversation-turn-"]') ||
              el.closest('[data-testid^="conversation-turn-"]') ||
              el;
            if (container instanceof HTMLElement && !map.has(container)) map.set(container, true);
          }
        }
        const nodes = Array.from(map.keys());
        for (const placeholder of document.querySelectorAll('.ts-dom-placeholder')) placeholder.remove();
        for (const node of document.querySelectorAll('[data-ts-dom-hidden="1"]')) {
          if (node instanceof HTMLElement) {
            node.style.display = '';
            node.dataset.tsDomHidden = '0';
          }
        }
        const hideCount = Math.max(0, nodes.length - keep);
        for (let i = 0; i < hideCount; i += 1) {
          const node = nodes[i];
          if (!(node instanceof HTMLElement)) continue;
          const marker = 'ts-dom-' + Date.now() + '-' + i;
          const ph = document.createElement('div');
          ph.className = 'ts-dom-placeholder';
          ph.dataset.tsDomPlaceholderFor = marker;
          ph.textContent = 'ThreadSprint collapsed older message';
          node.dataset.tsDomMarker = marker;
          node.dataset.tsDomHidden = '1';
          node.style.display = 'none';
          if (node.parentNode) node.parentNode.insertBefore(ph, node);
        }
        return { ok: true, total: nodes.length, hidden: hideCount, keep };
      } catch (error) {
        return { ok: false, error: String(error && error.message ? error.message : error) };
      }
    })();`
  });
}

async function ensureBridgeReady(tab) {
  if (!tab || !tab.id) {
    throw new Error("Open a supported ChatGPT tab first");
  }

  try {
    await browser.tabs.sendMessage(tab.id, { type: "THREADSPRINT_PING" }, { frameId: 0 });
    return;
  } catch (error) {
    if (!isMissingReceiverError(error)) {
      throw error;
    }
  }

  await browser.tabs.executeScript(tab.id, {
    code: `document.documentElement && document.documentElement.removeAttribute("${BRIDGE_TOKEN_ATTR}");`,
    frameId: 0
  });
  await browser.tabs.executeScript(tab.id, { file: "src/content-bridge.js", frameId: 0 });
  await browser.tabs.insertCSS(tab.id, { file: "styles/content.css", frameId: 0 }).catch(() => undefined);
  await delay(120);
  await browser.tabs.sendMessage(tab.id, { type: "THREADSPRINT_PING" }, { frameId: 0 });
}

async function sendToTab(type, payload = {}) {
  const tab = await getActiveChatTab();
  if (!tab) {
    throw new Error("Open a supported ChatGPT tab first");
  }
  try {
    await ensureBridgeReady(tab);
    return await browser.tabs.sendMessage(tab.id, { type, ...payload }, { frameId: 0 });
  } catch (error) {
    if (!isMissingReceiverError(error)) {
      throw error;
    }

    await ensureBridgeReady(tab);
    return browser.tabs.sendMessage(tab.id, { type, ...payload }, { frameId: 0 });
  }
}

async function readSettings() {
  const fromStorage = await browser.storage.local.get("settings").catch(() => ({}));
  const stored = fromStorage && fromStorage.settings ? normalizeSettings(fromStorage.settings) : null;
  return stored || { enabled: true, messageLimit: 50, reloadAfterTrim: true };
}

async function refreshMetrics() {
  try {
    const stats = await sendToTab("GET_THREADSPRINT_STATS");
    metricsEl.textContent = `Total ${stats.totalMessages || 0} | Rendered ${stats.renderedMessages || 0} | Trimmed ${stats.trimmedMessages || 0} | Last ${stats.lastTrimReason || "none"}`;
  } catch (error) {
    metricsEl.textContent = `Metrics unavailable (${String(error && error.message ? error.message : error)})`;
  }
}

async function saveSettingsFallback(patch) {
  const result = await browser.storage.local.get("settings").catch(() => ({}));
  const current = normalizeSettings(result.settings);
  const next = normalizeSettings({ ...current, ...(patch || {}), reloadAfterTrim: true });
  await browser.storage.local.set({ settings: next });
  return next;
}

async function applySettingsPatch(patch, options = {}) {
  const skipRefresh = Boolean(options.skipRefresh);
  const settings = await saveSettingsFallback(patch || {});
  await sendToTab("SET_SETTINGS", { patch: settings }).catch(() => undefined);
  await sendToTab("SETTINGS_UPDATED", { settings }).catch(() => undefined);
  enabledEl.checked = Boolean(settings.enabled);
  syncEnabledUi(Boolean(settings.enabled));
  setLimitValue(settings.messageLimit || 50);
  setStatus(settings.enabled ? "Enabled saved" : "Disabled saved");
  if (!skipRefresh) {
    await refreshMetrics();
  }
  return settings;
}

async function submitToggleIntent(desiredEnabled) {
  setToggleUiBusy(true);
  try {
    const settings = await saveSettingsFallback({
      enabled: desiredEnabled,
      messageLimit: Number(messageLimitEl.value),
      reloadAfterTrim: true
    });
    enabledEl.checked = desiredEnabled;
    syncEnabledUi(desiredEnabled);
    setStatus(desiredEnabled ? "Enable requested..." : "Disable requested...");
    const tab = await getActiveChatTab();
    await browser.runtime
      .sendMessage({
        type: "THREADSPRINT_SET_ENABLED",
        tabId: tab && tab.id ? tab.id : null,
        settings
      })
      .catch(() => undefined);
  } finally {
    setTimeout(() => {
      setToggleUiBusy(false);
    }, 120);
  }
}

enabledEl.addEventListener("change", () => {
  const desired = Boolean(enabledEl.checked);
  syncEnabledUi(desired);
  submitToggleIntent(desired).catch(() => undefined);
});

presetLightEl.addEventListener("click", async () => {
  try {
    const limit = PRESET_LIMITS.light;
    await applySettingsPatch({ messageLimit: limit });
    setStatus(`Preset Light: ${limit}`);
  } catch (error) {
    setStatus(`Preset failed: ${String(error && error.message ? error.message : error)}`);
  }
});

presetDefaultEl.addEventListener("click", async () => {
  try {
    const limit = PRESET_LIMITS.default;
    await applySettingsPatch({ messageLimit: limit });
    setStatus(`Preset Default: ${limit}`);
  } catch (error) {
    setStatus(`Preset failed: ${String(error && error.message ? error.message : error)}`);
  }
});

presetDeepEl.addEventListener("click", async () => {
  try {
    const limit = PRESET_LIMITS.deep;
    await applySettingsPatch({ messageLimit: limit });
    setStatus(`Preset Deep: ${limit}`);
  } catch (error) {
    setStatus(`Preset failed: ${String(error && error.message ? error.message : error)}`);
  }
});

messageLimitEl.addEventListener("input", () => {
  setLimitValue(messageLimitEl.value);
});

messageLimitEl.addEventListener("change", async () => {
  try {
    const limit = Number(messageLimitEl.value);
    await applySettingsPatch({ messageLimit: limit });
    setStatus(`Keeping ${limit} messages visible`);
  } catch (error) {
    setStatus(`Limit failed: ${String(error && error.message ? error.message : error)}`);
  }
});

trimNowEl.addEventListener("click", async () => {
  try {
    const settings = await readSettings();
    if (!settings.enabled) {
      syncEnabledUi(false);
      setStatus("ThreadSprint is disabled. Enable it to trim.");
      return;
    }
    const tab = await getActiveChatTab();
    if (!tab || !tab.id) {
      throw new Error("Open a supported ChatGPT tab first");
    }

    await sendToTab("TRIM_NOW_FORCE", {
      patch: {
        messageLimit: Number(messageLimitEl.value),
        reloadAfterTrim: true
      }
    }).catch(() => undefined);

    const directResultRaw = await runDirectTrim(tab.id, Number(messageLimitEl.value));
    const directResult = Array.isArray(directResultRaw) ? directResultRaw[0] : directResultRaw;

    if (directResult && directResult.ok) {
      setStatus(`Trimmed view: hidden ${directResult.hidden}/${directResult.total} (keep ${directResult.keep})`);
    } else {
      setStatus("Trim command sent");
    }

    await refreshMetrics();
    setStatus("Trim sent. Reloading tab...");
    setTimeout(() => {
      browser.tabs.reload(tab.id).catch(() => undefined);
    }, 300);
  } catch (error) {
    setStatus(`Trim failed: ${String(error && error.message ? error.message : error)}`);
  }
});

supportLinkEl.addEventListener("click", async () => {
  await browser.tabs.create({ url: "https://ko-fi.com/quantizedvision" }).catch(() => undefined);
});

(async function load() {
  try {
    const settings = await readSettings();
    enabledEl.checked = Boolean(settings.enabled);
    syncEnabledUi(Boolean(settings.enabled));
    setLimitValue(settings.messageLimit || 50);
    setStatus(settings.enabled ? "Active" : "Disabled");
    await refreshMetrics();
    await refreshOpStatus();
    opStatusTimer = setInterval(() => {
      refreshOpStatus().catch(() => undefined);
    }, 500);
  } catch (error) {
    setStatus("Open a supported ChatGPT tab");
    metricsEl.textContent = "Metrics unavailable";
  }
})();

window.addEventListener("unload", () => {
  if (opStatusTimer) {
    clearInterval(opStatusTimer);
    opStatusTimer = null;
  }
});
