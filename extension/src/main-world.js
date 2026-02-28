(() => {
  if (window.__threadSprintMainWorld) {
    return;
  }
  window.__threadSprintMainWorld = true;

  const DEFAULT_SETTINGS = {
    enabled: true,
    mode: "balanced",
    messageLimit: 50,
    extraMessages: 0
  };

  const MODE_LIMITS = {
    balanced: 50,
    aggressive: 30
  };

  const state = {
    settings: { ...DEFAULT_SETTINGS },
    stats: {
      totalMessages: 0,
      renderedMessages: 0,
      trimmedMessages: 0,
      domHidden: 0,
      lastTrimReason: "none"
    },
    fetchPatched: false
  };

  function send(type, payload = {}) {
    window.postMessage({ source: "threadsprint-page", type, payload }, "*");
  }

  function normalizeSettings(input) {
    const merged = { ...DEFAULT_SETTINGS, ...(input || {}) };
    if (!MODE_LIMITS[merged.mode]) {
      merged.mode = "balanced";
    }
    const modeLimit = MODE_LIMITS[merged.mode];
    if (typeof merged.messageLimit !== "number" || Number.isNaN(merged.messageLimit)) {
      merged.messageLimit = modeLimit;
    }
    merged.messageLimit = Math.max(10, Math.min(300, Math.round(merged.messageLimit)));
    merged.extraMessages = Math.max(0, Math.min(1000, Math.round(Number(merged.extraMessages || 0))));
    merged.enabled = Boolean(merged.enabled);
    return merged;
  }

  function safeClone(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (error) {
      return value;
    }
  }

  function extractConversationChain(mapping, currentNode) {
    const chain = [];
    const seen = new Set();
    let cursor = currentNode;

    while (cursor && mapping[cursor] && !seen.has(cursor) && chain.length < 20000) {
      seen.add(cursor);
      chain.push(cursor);
      cursor = mapping[cursor].parent || null;
    }

    chain.reverse();
    return chain;
  }

  function isRenderableMessageNode(node) {
    return Boolean(node && node.message && node.message.author && node.message.content);
  }

  function trimConversationPayload(payload) {
    if (!payload || !state.settings.enabled) {
      return payload;
    }

    const keepMessages = state.settings.messageLimit + state.settings.extraMessages;

    // Standard ChatGPT thread shape: mapping + current_node
    if (!payload.mapping || !payload.current_node) {
      return trimArrayPayloadFallback(payload, keepMessages);
    }

    const mapping = payload.mapping;
    const chain = extractConversationChain(mapping, payload.current_node);
    if (!chain.length) {
      return payload;
    }

    const messageIds = chain.filter((id) => isRenderableMessageNode(mapping[id]));
    state.stats.totalMessages = messageIds.length;

    if (messageIds.length <= keepMessages) {
      state.stats.renderedMessages = messageIds.length;
      state.stats.trimmedMessages = 0;
      state.stats.lastTrimReason = "not_needed";
      send("STATS", { ...state.stats });
      return payload;
    }

    const firstKeptMessageId = messageIds[messageIds.length - keepMessages];
    const firstKeptIndex = chain.indexOf(firstKeptMessageId);
    if (firstKeptIndex < 0) {
      return payload;
    }

    const keptChain = chain.slice(firstKeptIndex);
    const keptSet = new Set(keptChain);
    const newMapping = {};

    for (const id of keptChain) {
      const cloned = safeClone(mapping[id]);
      if (!cloned) {
        continue;
      }

      if (Array.isArray(cloned.children)) {
        cloned.children = cloned.children.filter((childId) => keptSet.has(childId));
      }

      if (!keptSet.has(cloned.parent)) {
        cloned.parent = null;
      }

      newMapping[id] = cloned;
    }

    const newCurrentNode = keptSet.has(payload.current_node) ? payload.current_node : keptChain[keptChain.length - 1];

    const nextPayload = {
      ...payload,
      mapping: newMapping,
      current_node: newCurrentNode,
      root: keptChain[0]
    };

    const renderedMessages = keptChain.filter((id) => isRenderableMessageNode(newMapping[id])).length;

    state.stats.renderedMessages = renderedMessages;
    state.stats.trimmedMessages = Math.max(0, messageIds.length - renderedMessages);
    state.stats.lastTrimReason = "fetch_trim";
    send("STATS", { ...state.stats });

    return nextPayload;
  }

  function looksLikeMessageEntry(value) {
    if (!value || typeof value !== "object") {
      return false;
    }
    if (typeof value.role === "string") {
      return true;
    }
    if (value.author && typeof value.author === "object") {
      return true;
    }
    if (value.message && typeof value.message === "object") {
      return true;
    }
    return false;
  }

  function trimArrayPayloadFallback(payload, keepMessages) {
    if (!payload || typeof payload !== "object") {
      return payload;
    }

    const keysToCheck = ["messages", "items", "turns"];
    for (const key of keysToCheck) {
      const array = payload[key];
      if (!Array.isArray(array)) {
        continue;
      }
      if (!array.length || !array.every(looksLikeMessageEntry)) {
        continue;
      }

      state.stats.totalMessages = array.length;
      if (array.length <= keepMessages) {
        state.stats.renderedMessages = array.length;
        state.stats.trimmedMessages = 0;
        state.stats.lastTrimReason = "not_needed";
        send("STATS", { ...state.stats });
        return payload;
      }

      const trimmed = array.slice(-keepMessages);
      state.stats.renderedMessages = trimmed.length;
      state.stats.trimmedMessages = Math.max(0, array.length - trimmed.length);
      state.stats.lastTrimReason = "fetch_trim_array";
      send("STATS", { ...state.stats });
      return { ...payload, [key]: trimmed };
    }

    return payload;
  }

  function runDomTrimNow() {
    const nodeMap = new Map();
    const selectors = [
      'article[data-testid^="conversation-turn-"]',
      '[data-testid^="conversation-turn-"]',
      "[data-message-author-role]"
    ];

    for (const selector of selectors) {
      for (const candidate of document.querySelectorAll(selector)) {
        if (!(candidate instanceof HTMLElement)) {
          continue;
        }
        const container =
          candidate.closest('article[data-testid^="conversation-turn-"]') ||
          candidate.closest('[data-testid^="conversation-turn-"]') ||
          candidate;
        if (container instanceof HTMLElement && !nodeMap.has(container)) {
          nodeMap.set(container, true);
        }
      }
    }

    const nodes = Array.from(nodeMap.keys());

    for (const placeholder of document.querySelectorAll(".ts-dom-placeholder")) {
      placeholder.remove();
    }

    for (const node of document.querySelectorAll("[data-ts-dom-hidden='1']")) {
      if (node instanceof HTMLElement) {
        node.style.display = "";
        node.dataset.tsDomHidden = "0";
      }
    }

    const keep = Math.max(10, state.settings.messageLimit);
    const hideCount = Math.max(0, nodes.length - keep);
    state.stats.totalMessages = Math.max(state.stats.totalMessages, nodes.length);
    state.stats.renderedMessages = Math.max(0, nodes.length - hideCount);
    state.stats.trimmedMessages = Math.max(state.stats.trimmedMessages, hideCount);

    for (let i = 0; i < hideCount; i += 1) {
      const node = nodes[i];
      const marker = `ts-dom-${Date.now()}-${i}`;
      const ph = document.createElement("div");
      ph.className = "ts-dom-placeholder";
      ph.dataset.tsDomPlaceholderFor = marker;
      ph.textContent = "ThreadSprint collapsed older message";
      node.dataset.tsDomMarker = marker;
      node.dataset.tsDomHidden = "1";
      node.style.display = "none";
      node.parentNode && node.parentNode.insertBefore(ph, node);
    }

    state.stats.domHidden = hideCount;
    state.stats.lastTrimReason = "dom_trim";
    send("STATS", { ...state.stats });
  }

  function restoreDomNow() {
    const hiddenNodes = Array.from(document.querySelectorAll("[data-ts-dom-hidden='1']"));

    for (const placeholder of document.querySelectorAll(".ts-dom-placeholder")) {
      placeholder.remove();
    }

    for (const node of hiddenNodes) {
      if (node instanceof HTMLElement) {
        node.style.display = "";
        node.dataset.tsDomHidden = "0";
      }
    }

    state.stats.domHidden = 0;
    state.stats.lastTrimReason = "restore";
    send("STATS", { ...state.stats });
  }

  function patchFetch() {
    if (state.fetchPatched) {
      return;
    }

    const originalFetch = window.fetch;

    window.fetch = async function threadSprintFetch(input, init) {
      const url = typeof input === "string" ? input : input && input.url ? input.url : "";
      const method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();

      const isConversationFetch =
        method === "GET" &&
        url.includes("/backend-api/") &&
        url.includes("conversation") &&
        !url.includes("/backend-api/conversations");

      const response = await originalFetch.apply(this, arguments);

      if (!isConversationFetch || !state.settings.enabled) {
        return response;
      }

      try {
        const text = await response.clone().text();
        const json = JSON.parse(text);
        const trimmed = trimConversationPayload(json);

        if (trimmed === json) {
          return response;
        }

        const body = JSON.stringify(trimmed);
        return new Response(body, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers
        });
      } catch (error) {
        return response;
      }
    };

    state.fetchPatched = true;
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data || event.data.source !== "threadsprint-bridge") {
      return;
    }

    if (event.data.type === "SETTINGS") {
      state.settings = normalizeSettings(event.data.payload || {});
      if (!state.settings.enabled) {
        restoreDomNow();
        state.stats.lastTrimReason = "disabled";
      }
      send("STATS", { ...state.stats });
      return;
    }

    if (event.data.type === "TRIM_NOW") {
      runDomTrimNow();
      return;
    }

    if (event.data.type === "RESTORE_ALL") {
      restoreDomNow();
      return;
    }

    if (event.data.type === "PING") {
      send("PONG", { ok: true, fetchPatched: state.fetchPatched });
    }
  });

  patchFetch();
  send("PONG", { ok: true, fetchPatched: state.fetchPatched });
})();
