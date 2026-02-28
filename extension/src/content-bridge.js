(() => {
  const tokenAttr = "data-threadsprint-bridge-token";
  const bridgeToken = `${browser.runtime.id}:${browser.runtime.getManifest().version}`;
  const root = document.documentElement;
  if (root && root.getAttribute(tokenAttr) === bridgeToken) {
    return;
  }
  if (root) {
    root.setAttribute(tokenAttr, bridgeToken);
  }

  if (window.__threadSprintBridge) {
    return;
  }
  window.__threadSprintBridge = true;

  const DEFAULT_SETTINGS = {
    enabled: true,
    mode: "balanced",
    messageLimit: 50,
    extraMessages: 0,
    reloadAfterTrim: true
  };

  const MODE_LIMITS = {
    balanced: 50,
    aggressive: 30
  };

  const state = {
    stats: {
      totalMessages: 0,
      renderedMessages: 0,
      trimmedMessages: 0,
      domHidden: 0,
      lastTrimReason: "none"
    },
    ping: {
      ok: false,
      fetchPatched: false,
      lastPongAt: 0
    }
  };

  function normalizeSettings(input) {
    const merged = { ...DEFAULT_SETTINGS, ...(input || {}) };
    if (!MODE_LIMITS[merged.mode]) {
      merged.mode = "balanced";
    }
    if (typeof merged.messageLimit !== "number" || Number.isNaN(merged.messageLimit)) {
      merged.messageLimit = MODE_LIMITS[merged.mode];
    }
    merged.messageLimit = Math.max(10, Math.min(300, Math.round(merged.messageLimit)));
    merged.extraMessages = Math.max(0, Math.min(1000, Math.round(Number(merged.extraMessages || 0))));
    merged.enabled = Boolean(merged.enabled);
    merged.reloadAfterTrim = true;
    return merged;
  }

  function postToPage(type, payload = {}) {
    window.postMessage({ source: "threadsprint-bridge", type, payload }, "*");
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function injectMainWorldScript() {
    const scriptId = "threadsprint-main-world-script";
    const existing = document.getElementById(scriptId);
    if (existing && existing.dataset.tsLoaded === "1") {
      return;
    }
    if (existing) {
      existing.remove();
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = browser.runtime.getURL("src/main-world.js");
    script.async = false;
    script.dataset.tsLoaded = "0";
    script.onload = () => {
      script.dataset.tsLoaded = "1";
      setTimeout(() => {
        if (script.parentNode) {
          script.remove();
        }
      }, 0);
    };
    (document.documentElement || document.head || document.body).appendChild(script);
  }

  async function loadSettings() {
    const result = await browser.storage.local.get("settings").catch(() => ({}));
    const settings = normalizeSettings(result.settings);
    return settings;
  }

  async function saveSettings(patch) {
    const current = await loadSettings();
    const nextPatch = { ...(patch || {}) };

    if (
      typeof nextPatch.mode === "string" &&
      MODE_LIMITS[nextPatch.mode] &&
      (typeof nextPatch.messageLimit !== "number" || Number.isNaN(nextPatch.messageLimit))
    ) {
      nextPatch.messageLimit = MODE_LIMITS[nextPatch.mode];
    }

    const next = normalizeSettings({ ...current, ...nextPatch });
    await browser.storage.local.set({ settings: next });
    postToPage("SETTINGS", next);
    return next;
  }

  async function forceSetAndTrim(patch) {
    const settings = await saveSettings(patch || {});
    postToPage("SETTINGS", settings);
    postToPage("TRIM_NOW");
    await sleep(140);
    return { ok: true, settings, stats: { ...state.stats } };
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || event.data.source !== "threadsprint-page") {
      return;
    }

    if (event.data.type === "STATS") {
      state.stats = { ...state.stats, ...(event.data.payload || {}) };
      return;
    }

    if (event.data.type === "PONG") {
      state.ping = {
        ok: Boolean(event.data.payload && event.data.payload.ok),
        fetchPatched: Boolean(event.data.payload && event.data.payload.fetchPatched),
        lastPongAt: Date.now()
      };
    }
  });

  const onRuntimeMessage = (message) => {
    if (!message || !message.type) {
      return undefined;
    }

    if (message.type === "THREADSPRINT_PING") {
      postToPage("PING");
      return Promise.resolve({ ok: true, fetchPatched: state.ping.fetchPatched, fresh: true });
    }

    if (message.type === "GET_THREADSPRINT_STATS") {
      return Promise.resolve({ ...state.stats, ping: state.ping });
    }

    if (message.type === "TRIM_NOW") {
      return loadSettings().then(async (settings) => {
        postToPage("SETTINGS", settings);
        postToPage("TRIM_NOW");
        await sleep(120);
        return { ok: true, stats: { ...state.stats }, enabled: settings.enabled };
      });
    }

    if (message.type === "TRIM_NOW_FORCE") {
      return forceSetAndTrim(message.patch || {});
    }

    if (message.type === "RESTORE_ALL") {
      return loadSettings().then(async (settings) => {
        postToPage("SETTINGS", settings);
        postToPage("RESTORE_ALL");
        await sleep(80);
        return { ok: true, stats: { ...state.stats } };
      });
    }

    if (message.type === "SETTINGS_UPDATED") {
      postToPage("SETTINGS", normalizeSettings(message.settings || {}));
      return Promise.resolve({ ok: true });
    }

    if (message.type === "GET_SETTINGS") {
      return loadSettings();
    }

    if (message.type === "SET_SETTINGS") {
      return saveSettings(message.patch || {});
    }

    return undefined;
  };

  if (window.__threadSprintRuntimeListener) {
    try {
      browser.runtime.onMessage.removeListener(window.__threadSprintRuntimeListener);
    } catch (error) {
      // no-op
    }
  }

  window.__threadSprintRuntimeListener = onRuntimeMessage;
  browser.runtime.onMessage.addListener(onRuntimeMessage);

  (async () => {
    injectMainWorldScript();
    const settings = await loadSettings();
    postToPage("SETTINGS", settings);
    if (settings.enabled) {
      setTimeout(() => {
        postToPage("TRIM_NOW");
      }, 1200);
    }
    postToPage("PING");
  })();
})();
