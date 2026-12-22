<!-- @author kongweiguang -->
# Deterministic TestHost & Geo Linter

`kpui_test::TestHost` and `kpui_diagnostics` provide millisecond headless verification with manual clocks, `Incremental == FullRebuild` shadow comparison (`KUI015`), and source-attributed causal geometric diagnostics (`KUI001–KUI014`) via `#[track_caller]`, enabling text-only AI Agents to detect clipped text, overlapping hitboxes, zero-area targets, and idle wakeup leaks without screenshots.
