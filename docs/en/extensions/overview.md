<!-- @author kongweiguang -->
# Eight Open Seams & SOLID Patterns

KPUI enforces strict **Open-Closed Principle (OCP)** discipline: kernel internals remain sealed while downstream applications (such as [Kode](https://github.com/kongweiguang/kode)) extend capabilities exclusively through eight open contracts: `ComponentDriver`, `LayoutAlgorithm`, `TextBackend`, `CanvasPainter`, `RenderPass`, `ExternalSurface`, `PlatformPopupHost`, and 9-gate validated `SpecChunk v1` plugins.

Cross-seam configuration and snapshot structs use private fields with `with_*` value builders, while growing token records and enums carry `#[non_exhaustive]` for non-breaking Semantic Versioning evolution.
