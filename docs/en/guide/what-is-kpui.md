<!-- @author kongweiguang -->
# Architecture & Philosophy

KPUI distills source-level lessons from 12 Rust UI toolkits (`GPUI`, `GPUI Fast`, `GPUI Kit`, `CPUI`, `Makepad`, `Slint`, `Xilem`, `Floem`, `Iced`, `Blitz`, `Ribir`, `Egui`) alongside C `Clay`, Jetpack Compose `SlotTable`, and Flutter `Impeller`.

## First Principle

**The total CPU and GPU work triggered by a localized state transition must scale strictly with its visual and semantic impact—never total tree size.**

## Four Structural Pillars

1. **Scoped Monomorphic Slot Tables (`SlotPagePool`)**: 32-byte pure-integer `Slot` slices per `ScopeId` eliminate `'a` lifetime tangles, monomorphization bloat, and cross-subtree splice shifting.
2. **Thin Native HAL + Impeller-Style AOT Shaders**: Offline `.cso` shader compilation in `build.rs` drives `Direct3D 11 + DirectComposition` directly without shipping a 10+ MB runtime shader compiler (`naga`).
3. **Dual-Profile Zero-Blob Typography**: Production desktop builds leverage OS-resident `DirectWrite` (`0 KB` bundled dictionaries), while headless CI runs `PinnedPortable` behind one immutable `ParagraphMetrics` contract.
4. **Open-Closed Extensibility & Causal Verification**: Eight open extension seams plus built-in `KUI001–KUI015` geometric diagnostics and `Incremental == FullRebuild` differential checks.
