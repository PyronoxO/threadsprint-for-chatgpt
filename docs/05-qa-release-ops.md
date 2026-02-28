# 05 QA, Release, and Operations

## QA test matrix
- Firefox stable and beta
- macOS + Windows
- short thread (<50 msgs), medium (50-200), long (>500)
- text-heavy, code-heavy, and mixed markdown threads

## Core test cases
1. Typing remains responsive while assistant streams long output.
2. Scroll up and down repeatedly with no missing messages.
3. Copy code from restored messages behaves normally.
4. Disable extension restores original full DOM behavior.
5. SPA route changes reinitialize engine correctly.
6. Network offline mode does not break extension logic.

## Performance test protocol
- capture baseline and post-extension profiles
- metrics: input delay, FPS, heap, long tasks
- 3 runs per scenario; report median and p95

## AMO submission checklist
1. Minimal permissions justified in listing text.
2. Data collection disclosure accurate and explicit.
3. Source is readable, non-obfuscated, reproducible.
4. Privacy policy included even for local-only processing.
5. Trademark-safe naming and "unofficial" wording where needed.

## Operational playbook
- classify incidents: functional break, perf regression, policy complaint
- SLA targets:
  - P0 breakage: hotfix within 24h
  - P1 regression: patch within 72h
- maintain selector compatibility table by site revision

## Post-launch roadmap
- v1.1 adaptive window sizing by device memory
- v1.2 optional cross-browser packaging
- v1.3 per-thread pin/lock controls
