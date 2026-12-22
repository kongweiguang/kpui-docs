<!-- @author kongweiguang -->
# Changelog & Versioning

KPUI adheres to Cargo's `0.minor.patch` Semantic Versioning conventions: patch releases remain strictly backwards-compatible, while breaking API changes appear only in minor version bumps with explicit migration notes.

## v0.1.0 (Foundation Baseline)

- Established the 24-crate workspace, strict `#![deny(unsafe_code)]` + Linebender/Egui Clippy baseline, 32-byte integer `Slot` ABI, `PhaseGuard`, 61 KiB virtual block index, non-overlapping damage merger, `GpuResourceLedger`, and `KUI001–KUI015` causal geometric diagnostics.
