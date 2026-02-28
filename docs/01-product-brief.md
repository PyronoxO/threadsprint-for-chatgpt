# 01 Product Brief

## Objective
Build a Firefox add-on that keeps chat interfaces responsive in long threads by reducing active DOM size while preserving full conversation access.

## Problem
Long chat sessions accumulate thousands of nodes, causing typing lag, scroll jitter, delayed code block interactions, and high memory usage.

## Target users
- Power users with long technical conversations
- Users on lower-memory devices
- Users with many pinned/open chat tabs

## Value proposition
- Faster input latency in long threads
- Smoother scrolling
- Lower browser memory pressure
- No server dependency; local-only behavior

## Success metrics
- p95 input delay reduced by >= 40% in threads with >= 200 messages
- JS heap usage reduced by >= 30% at steady state
- Scroll FPS improved to >= 50 on mid-tier laptops
- Crash/freezing reports < 0.5% active users per week

## Scope
In scope:
- Render-window virtualization
- Configurable performance mode
- On-demand restore of older messages
- Per-site toggles and quick disable

Out of scope (v1):
- Message summarization
- Cloud sync
- Cross-browser store deployment
- AI-assisted auto-archival

## Principles
- Preserve message correctness over aggressive optimization
- Fail safe: if uncertain, restore full DOM
- Local processing only
- Minimal permissions and transparent controls
