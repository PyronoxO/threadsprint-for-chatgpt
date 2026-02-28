# 03 Architecture

## Runtime components
- `background.js`: settings state, commands, per-tab control.
- `content-script.js`: DOM discovery, virtualization engine, restore logic.
- `popup/`: quick controls and status.
- `options/`: persistent settings.
- `shared/config.js`: schema and defaults.

## Data model

```ts
interface VirtualMessage {
  id: string;
  index: number;
  height: number;
  state: "active" | "trimmed";
  nodeRef?: Element;
  htmlSnapshot?: string;
}
```

## Core algorithm
1. Scan chat container and map message nodes.
2. Compute active index window around viewport + tail bias.
3. For nodes outside window:
   - snapshot minimal HTML
   - measure height
   - detach node
   - insert placeholder div with fixed height
4. On scroll/resize/intersection events, restore nodes crossing threshold.
5. Periodically compact stale snapshots to control memory.

## Event handling
- `MutationObserver`: detect new assistant/user messages.
- `IntersectionObserver`: trigger near-viewport restore.
- `ResizeObserver`: update placeholder heights when layout changes.
- Debounced scheduler (16-32ms) to avoid thrash.

## Safe-mode fallback
Trigger fallback if:
- message identity cannot be maintained
- repeated restore errors > N threshold
- container signature mismatch after site update

Fallback action:
- restore all trimmed nodes
- suspend virtualization
- surface warning in popup

## Performance budgets
- max trim/restore work per frame: 4ms
- max mutation processing batch: 50 nodes
- snapshot cap: 20MB then oldest snapshot eviction

## Permissions
- `storage`
- `activeTab`
- `scripting`
- host permissions for selected chat domains

## Testability hooks
- debug overlay with counts (active/trimmed/restored)
- deterministic mode flag for automated performance tests
- console namespace `TSPRINT_*` for diagnostics
