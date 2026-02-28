const fields = {
  enabled: document.getElementById("enabled"),
  mode: document.getElementById("mode"),
  activeWindowSize: document.getElementById("activeWindowSize"),
  restoreBuffer: document.getElementById("restoreBuffer")
};

const statusEl = document.getElementById("status");
const saveEl = document.getElementById("save");

function normalize(input) {
  const mode = input && (input.mode === "aggressive" ? "aggressive" : "balanced");
  const defaultLimit = mode === "aggressive" ? 30 : 50;
  return {
    enabled: input && typeof input.enabled === "boolean" ? input.enabled : true,
    mode,
    messageLimit: input && typeof input.messageLimit === "number" ? input.messageLimit : defaultLimit,
    extraMessages: input && typeof input.extraMessages === "number" ? input.extraMessages : 0
  };
}

async function loadSettings() {
  const raw = await browser.storage.local.get("settings").catch(() => ({}));
  const settings = normalize(raw.settings || {});

  fields.enabled.checked = settings.enabled;
  fields.mode.value = settings.mode;
  fields.activeWindowSize.value = settings.messageLimit;
  fields.restoreBuffer.value = settings.extraMessages;
}

saveEl.addEventListener("click", async () => {
  const patch = normalize({
    enabled: fields.enabled.checked,
    mode: fields.mode.value,
    messageLimit: Number(fields.activeWindowSize.value),
    extraMessages: Number(fields.restoreBuffer.value)
  });

  await browser.storage.local.set({ settings: patch });
  statusEl.textContent = "Saved";
  setTimeout(() => {
    statusEl.textContent = "";
  }, 1000);
});

loadSettings();
