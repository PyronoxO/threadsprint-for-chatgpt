# Release Notes

## v1.0.0 (February 28, 2026)

### Highlights
- Stable trimming for long ChatGPT conversations.
- Supports both regular chats and GPT-based chats.
- Persistent background orchestration for reliable enable/disable while popup opens/closes.
- Simplified popup UX: enable toggle, message limit slider, trim now, restore all.
- Always reloads after trim for consistent state.
- Custom ThreadSprint icon added.

### Hardening
- Removed popup debug/log controls.
- Removed user-facing debug mode paths.
- Added safer background operation states (`queued`, `applying`, `enabled`, `disabled`, `failed`).
- Improved failure messaging for edge cases (loading tab/no active chat tab).

### Privacy
- No analytics.
- No external telemetry.
- No third-party licensing integration.
