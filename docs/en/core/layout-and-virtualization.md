<!-- @author kongweiguang -->
# 5-Pass Layout & 61KB Virtualization

`kpui_layout` delivers microsecond zero-allocation constraint solving (`Row`, `Column`, `Stack`, `Scroll`, `Overlay` with `Fixed`, `Fit`, `Grow`, `Percent`) plus a `LayoutDeps(u16)` geometric firewall that halts upward invalidation whenever externally subscribed dimensions remain unchanged.

## 61 KiB Million-Row Sparse Index

Instead of allocating multi-megabyte per-row height vectors, `BlockSummary` summarizes 256 rows per 16-byte record (`3,907` blocks ≈ `61 KiB` for 1,000,000 rows). Cumulative scroll offsets run in `DocPx(f64)` and project into viewport-local `Px(f32)` before rendering, preserving subpixel stability beyond 30,000,000 pixels.
