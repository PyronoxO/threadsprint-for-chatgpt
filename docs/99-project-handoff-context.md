# ThreadSprint for ChatGPT: Full Handoff Context

## 1) Project Snapshot

- Project path: `firefox-addon-speedup/`
- Product name: **ThreadSprint for ChatGPT**
- Current extension version: **1.0.6**
- AMO status: **Submitted, awaiting review**
- Scope: Firefox add-on that improves performance on long ChatGPT conversations by trimming the rendered thread to a configurable visible message count.

## 2) Why This Exists

Long ChatGPT threads can cause lag, jank, and memory pressure in Firefox. ThreadSprint reduces active DOM/rendered load while preserving user flow by limiting visible turns and reapplying trim after reload.

## 3) High-Level Architecture

- `extension/src/background.js`
  - Source of truth for enabled state and operation state.
  - Orchestrates tab messaging and reload/trim flow.
  - Handles popup close/reopen lifecycle safely.
- `extension/src/content-bridge.js`
  - Content-script bridge injected in supported pages.
  - Relays commands between popup/background and main-world logic.
- `extension/src/main-world.js`
  - Runs in page context for direct DOM/session behavior.
  - Applies trim/restore logic and returns metrics.
- `extension/popup/*`
  - Main user controls and status.
- `extension/options/*`
  - Minimal options shell.

## 4) Critical Product Decisions

1. **State control moved to background**
   - Earlier popup-only control caused toggle desync when popup closed during long page reloads.
   - Background now persists workflow and allows eventual completion.
2. **Enable/disable is asynchronous by design**
   - Long threads can stall page reload; UI now reflects requested/applying state.
3. **Reload after trim is effectively required**
   - Optional reload produced inconsistent behavior; stable model is apply trim + reload to normalize page state.
4. **“Restore all” removed from UI**
   - User flow simplified: disable feature to restore full thread.
5. **Debug/log UI removed for release**
   - Kept release UX clean; internal logic hardened instead.
6. **No paid gating, no telemetry**
   - Donation-only support link via Ko-fi.

## 5) Permissions and Privacy Decisions

- Host permissions only for:
  - `https://chatgpt.com/*`
  - `https://chat.openai.com/*`
- No analytics, no remote tracking, no external license SDK.
- Manifest includes Firefox data-collection declaration:
  - `browser_specific_settings.gecko.data_collection_permissions.required = ["none"]`
- Current min versions:
  - `gecko.strict_min_version = 140.0`
  - `gecko_android.strict_min_version = 142.0`

## 6) Manifest/Build Notes

- Manifest format is currently **MV2** for Firefox compatibility in this project branch.
- Build script: `scripts/package.sh`
  - Clears old zips in `dist/`
  - Produces a single artifact:
    - `dist/threadsprint-firefox-latest.zip`
- Requested workflow for testing:
  - Reload extension in Firefox dev mode after changes.
  - Reload active ChatGPT tab after extension updates.

## 7) Major Bug History and Resolution Summary

### A) “background.service_worker is disabled. Add background.scripts.”
- Cause: MV3 service-worker style in Firefox flow.
- Fix: switched to background script declaration compatible with current target.

### B) “Stats unavailable / content script did not respond”
- Cause: bridge attach timing/race on tab lifecycle.
- Fix: hardened injection and readiness handshake between popup/background/content/main-world.

### C) Trim works until disable/enable cycle, then appears broken
- Cause: popup lifecycle + long reload lag + state races.
- Fix:
  - Background-owned operations.
  - Requested/applying style workflow.
  - Reapply trim after reload path.

### D) Popup state appears reverted after close/open
- Cause: old immediate UI optimism before durable state write + delayed operation completion.
- Fix: state now tied to persisted background status and synchronized messaging.

## 8) Current UX Surface (Release-Oriented)

- Enable control
- Message count slider + quick presets
- Trim action
- Ko-fi support button copy
- Status line / operation state
- Logs and debug controls intentionally removed from release UI

## 9) AMO Listing Assets and Metadata

### Screenshots (final selected set)

- `extension/assets/screenshots/threadsprint-shot-v5-1-hero.png`
- `extension/assets/screenshots/threadsprint-shot-v5-2-features.png`
- `extension/assets/screenshots/threadsprint-shot-v5-3-control.png`

### Suggested captions

1. Speed up long ChatGPT conversations by trimming older messages while keeping current context visible.
2. ThreadSprint runs locally in Firefox, reduces chat lag, and gives one-click control over visible message depth.
3. Set how many messages stay visible and trim instantly from the popup for a smoother ChatGPT experience.

### Other listing values used

- Name: `ThreadSprint for ChatGPT`
- Summary: lag reduction in long ChatGPT threads
- Contributions URL: `https://ko-fi.com/quantizedvision`

## 10) Copyright/Originality Position

- Logic was independently implemented and iterated through direct testing.
- No third-party paid/licensing modules integrated.
- Branding/assets/copy are ThreadSprint-specific.
- Similar problem domain to other add-ons is expected; implementation and UX are original to this project.

## 11) Repository/Release Operational Notes

- Keep repo focused on `firefox-addon-speedup/` contents only.
- Exclude `.DS_Store` and transient build artifacts from commits when possible.
- Update these per release:
  - `extension/manifest.json` version
  - `RELEASE_NOTES.md`
  - `dist/threadsprint-firefox-latest.zip` (rebuild)

## 12) Resume Checklist for a New Chat

1. Open this file first: `docs/99-project-handoff-context.md`
2. Confirm current manifest version and AMO review status.
3. Rebuild package:
   - `cd firefox-addon-speedup && ./scripts/package.sh`
4. If modifying behavior, verify on:
   - regular chat thread
   - GPT-based chat thread
   - disable -> enable during slow long-thread reload
5. If AMO reviewer returns feedback, patch and increment version immediately.

## 13) Files Worth Reading First

- `README.md`
- `RELEASE_NOTES.md`
- `docs/07-privacy-policy.md`
- `docs/08-amo-listing-copy.md`
- `docs/09-release-checklist.md`
- `extension/manifest.json`
- `extension/src/background.js`
- `extension/src/content-bridge.js`
- `extension/src/main-world.js`
