# 02 Requirements

## Functional requirements
1. Detect supported chat pages by host + structural signature.
2. Track message blocks with stable IDs.
3. Keep only a configurable active window (example: last 80 messages) in live DOM.
4. Replace trimmed messages with lightweight placeholders preserving height.
5. Restore trimmed messages when user scrolls near placeholders.
6. Preserve selection, copy, links, and code block controls for restored messages.
7. Provide toolbar popup with:
   - enable/disable on current site
   - performance mode preset (Balanced, Aggressive)
   - active metrics snapshot
8. Provide options page with defaults and debug logging toggle.
9. Support manual "Restore all" and "Trim now" actions.
10. Maintain behavior across navigation within SPA routes.

## Non-functional requirements
1. Input keystroke-to-paint p95 <= 30ms on target benchmark machine.
2. Additional CPU overhead from extension <= 5% average.
3. Memory overhead of add-on itself <= 25MB.
4. No external network requests in runtime logic.
5. Recovery from DOM mutation failures within 2s by safe-mode fallback.

## Security and privacy requirements
1. Host permissions restricted to explicit chat domains configured at install time.
2. No capture/export of message content outside page context.
3. No analytics in v1 unless explicit opt-in.
4. Comply with AMO disclosure requirements for data handling fields.

## Compatibility requirements
1. Firefox Desktop stable current and previous major.
2. Graceful no-op on unsupported page layouts.
3. Handle light and dark themes without style breakage.

## Accessibility requirements
1. Keyboard-only operation for popup controls.
2. Respect reduced motion preferences.
3. Ensure placeholders are screen-reader neutral and do not duplicate content announcements.
