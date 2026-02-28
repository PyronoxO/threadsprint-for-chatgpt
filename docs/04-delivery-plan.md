# 04 Delivery Plan

## Team
- 1 Extension engineer
- 1 QA engineer (part-time)
- 1 Product/compliance owner (part-time)

## Timeline (8 weeks)

## Milestone 0 (Week 1): Foundation
- finalize requirements and target domains
- implement repository structure and CI
- define benchmark scripts and baseline metrics
Exit criteria: baseline lag profile captured for 3 representative threads.

## Milestone 1 (Week 2-3): Core engine MVP
- implement message discovery and window trimming
- implement placeholder insertion + manual restore
- local settings persistence
Exit criteria: works on target site with no data loss; measurable lag reduction.

## Milestone 2 (Week 4): Adaptive restore and stability
- add intersection-based restore
- add mutation handling for streaming responses
- safe-mode fallback and error instrumentation
Exit criteria: stable during 30-minute stress run.

## Milestone 3 (Week 5): UX surfaces
- popup controls and status panel
- options page and presets
- keyboard and accessibility checks
Exit criteria: full control loop usable without devtools.

## Milestone 4 (Week 6): QA and hardening
- regression matrix execution
- memory leak and CPU profiling
- failure-path tests for layout changes
Exit criteria: all P0/P1 issues closed.

## Milestone 5 (Week 7): AMO readiness
- policy review (permissions, disclosure)
- listing assets and copy
- prepare source package for review
Exit criteria: package passes internal compliance checklist.

## Milestone 6 (Week 8): Launch + monitoring
- publish v1.0.0
- triage incoming issues
- patch releases v1.0.1+ as needed
Exit criteria: first-week crash-free target met.

## Delivery artifacts
- signed extension package
- release notes
- support playbook
- rollback plan

## Risks and mitigations
1. DOM changes on target site
Mitigation: signature versioning + safe-mode fallback + rapid selector patch policy.
2. Over-trimming causes UX confusion
Mitigation: conservative default window + clear "Restore all" control.
3. Review delays in store process
Mitigation: preflight policy checklist and clean source mapping.

## Definition of done
- Meets performance targets on benchmark set
- Zero known P0/P1 defects
- Approved listing and documentation complete
