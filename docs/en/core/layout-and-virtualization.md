<!-- @author kongweiguang -->
# 5-Pass Layout, Shared-Edge DPI Snapping & Dynamic Virtualization

`kpui_layout` adapts C `Clay`'s zero-allocation constraint solving philosophy to cover desktop workbench layouts without importing heavy browser CSS engines (zero `taffy`, zero `stylo`), while remaining open to arbitrary 2D grids and million-row variable-height collections via `LayoutAlgorithm: Debug + Send + Sync + 'static` (`ArrangeCtx::place_child(&mut self, child, rect: Rect<Px>)`) and `RowSource`.

::: info Implementation Status
- **M1 + M2 implemented** (compatible baseline `71dfb3415e6b4089062bad8cbf6e2f806b4713c5`): the five-pass breakpoint water-filling solver, cumulative `f64` shared-edge snapping, and the layout pipeline in the shared `AppRuntime`.
- **WP-07a implemented**: `TestHost` and KUI015 Oracle 1; the `WP-29a` scalar reference rasterizer is also available.
- **M3 remains planned**: dynamic B+Tree `VirtualIndex`, `RowChange`-driven updates, and scheduler-owned virtual row realization. M5 `WP-29b` SIMD CPU and the WARP fast path remain planned.
:::

## 1. Five-Pass Solver & Piecewise-Linear Breakpoint Water-Filling

Because wrapped paragraph height depends on resolved inline width and baseline alignment, dirty layout subtrees execute five linear micro-passes:

| Pass | Direction | Computation | Pruning & Convergence |
| --- | --- | --- | --- |
| **1. Intrinsic Inline** | Bottom-up | Aggregates min/max content widths for `Fit` and `Grow(min=auto)` containers (`Percent` children under `Fit` contribute their `min_content` width) | `Fixed` subtrees return in O(1) |
| **2. Inline Allocation** | Top-down | Distributes remaining width across `Grow` children using a **piecewise-linear breakpoint water-filling solver** solving $x_i = \operatorname{clamp}(b_i + \lambda w_i, \min_i, \max_i)$ | Short-circuits when input and output fingerprints match |
| **3. Content Wrap** | Leaf query | Queries `kpui_text` at resolved inline width for an immutable `Arc<ParagraphLayout>` (line heights & first/last baselines) | Skipped for single-line and non-text nodes |
| **4. Block Allocation** | Bottom-up → Top-down | Resolves container heights, vertical `Grow`, `Align::Baseline`, and stateless 1-step `AutoFirstPass` scrollbar width feedback | Cycle detector aborts recursive cycles with `KUI011` |
| **5. Placement & Snap** | Top-down | Emits transforms, clips, **cumulative `f64` shared-edge physical coordinates**, and `KUI002–KUI007` geometric facts | Pure translations update `TransformId` only |

### Why Piecewise-Linear Breakpoint Water-Filling Is Required

Greedily freezing lower-bound violations before upper-bound saturations produces incorrect allocations when siblings mix `min` and `max` bounds:
- Consider 3 equal-weight (`w = 1`, zero base) children splitting `100 px` with constraints **`[min=40, max=10, free]`**:
- Freezing the first child's `min=40` immediately from the unconstrained `33.33 px` trial yields `[40, 10, 50]`. Once the second child saturates at `max=10`, however, the remaining `90 px` splits evenly (`45 >= 40`), so the first child no longer hits its lower bound!
- KPUI solves the monotonic piecewise-linear breakpoint equation $x_i = \operatorname{clamp}(b_i + \lambda w_i, \min_i, \max_i)$ exactly—producing **`[45, 10, 45]`** for **`[min=40, max=10, free]`** and **`[10, 28, 30, 32]`** for multi-tier caps **`[max=10, max=28, max=30, free]`**.

### 16-Byte `LayoutMemo` & `LayoutDeps` Geometric Firewall

Alongside each 32-byte `LayoutBox`, `LayoutStore` maintains a 16-byte `LayoutMemo { input_fingerprint: u64, output_fingerprint: u32, parent_observed: u16, self_deps: u16 }`. Upward `DirtyFlags::MEASURE` propagation halts at a node if and only if every channel set in `parent_observed` (resolved width/height, min/max intrinsic widths, first/last baselines, writing direction, scrollbar state, and custom output) matches the prior committed revision—downgrading localized text edits inside fixed-width cells directly to `DirtyFlags::PAINT | DirtyFlags::DAMAGE`.

## 2. Cumulative `f64` Shared-Edge DPI Snapping (`ScaleFactor::snap_partition_edges`)

On fractional Windows scale factors (`1.25x`, `1.5x`), rounding `(origin, size)` independently tears 1-pixel seams—and **even snapping each `f32` rectangle's `(origin, origin + size)` independently in `f64` still reproduces a 1-pixel seam on decimal widths**!

Verified counterexample (`scale = 1.25`):
- Adjacent panes `A.origin.x = 0.7_f32, A.width = 0.5_f32` and `B.origin.x = 1.2_f32`;
- Reconstructing endpoints independently yields `(0.7_f32 as f64 + 0.5_f32 as f64) * 1.25 = 1.4999999850988388 -> 1`, while `(1.2_f32 as f64) * 1.25 = 1.5000000596046448 -> 2`, **leaving physical pixel `[1, 2)` uncovered!**
- Furthermore, Rust's `.round()` maps `-0.5` to `-1` (breaking translation monotonicity across zero), whereas `floor(v + 0.5)` maps `-0.5` to `0`.

KPUI therefore resolves a partition's shared integer boundaries once from cumulative `f64` coordinates via **`ScaleFactor::snap_partition_edges`** using `snap(v) = floor(v + 0.5)` and passes identical boundary integers to adjacent children:

$$\text{edge}_k = \left\lfloor \left(L_p + \sum_{j=0}^{k-1} w_j\right) \cdot s + 0.5 \right\rfloor, \quad \text{device\_width}_k = \text{edge}_{k+1} - \text{edge}_k$$

Anchoring the final child's outer edge to the parent's snapped outer boundary guarantees **`right[k] == left[k + 1]` with zero gaps and zero overlaps** across all fractional DPI scales and negative/decimal coordinates.

## 3. Inline-Directory B+Tree Virtualization (`VirtualIndex`)

A static `index / 256` array misaligns sparse overrides on row insertion, while allocating a separate 24-byte parent `BranchEntry` per 16-byte leaf would consume `3,907 × 24 = 93,768 B` for immediate parents alone—exceeding a `< 76 KiB` structural gate. The M3 implementation target uses an **inline-directory variable-occupancy B+Tree (`VirtualIndex`)**:

```mermaid
flowchart TD
    Root["Inline Directory Internal Summaries (123 × 16B + 64B Header = 2,032 B)"]
    Root --> L1["Leaves 0..N (128..=256 rows, BlockSummary 16B; 257 rows initialize balanced as [129, 128])"]
    Root --> L2["Splits 256+1 -> 128+129 on insert; borrows or merges below 128 on remove"]
    L1 -.on-demand.-> P1["240-Page Bounded LRU Override Pool ([f32; 256] + 32B bitmap + metadata = 255,360 B < 256 KiB)"]
```

### Exact Byte Accounting & Dynamic Update Invariants

1. **Exact 1,000,000-Row Structural & Override Memory**:
   - **Packed leaf summaries**: `3,907 × 16 B = 62,512 B` (**`~61.0 KiB`**);
   - **Inline internal directory**: `123 × 16 B + 64 B = 2,032 B`, bringing the **complete initial 1,000,000-row B+Tree to `64,544 B` (`~63.0 KiB < 76 KiB`)**!
   - **Bounded LRU `f32` override pool**: **`240` pages** (`1,024 B` `[f32; 256]` heights + `32 B` measured bitmap + epoch metadata per page = **`255,360 B < 256 KiB`** total).
2. **Balanced Tail Leaves & Post-Removal `RowChange::Move`**:
   - Initial construction distributes tail rows evenly to uphold `MIN_LEAF_ROWS = 128` whenever `total_rows >= 128`: for example, **`257` rows initialize as `[129, 128]`** (never `[256, 1]`).
   - `RowChange::Move { from, to, count }` uses **post-removal** target coordinates (`to` indexes into the sequence after removing `[from .. from + count)`, `0 <= to <= old_len - count`); discontinuous revisions or out-of-bounds spans emit `KUI023` and recover via `Reset`.
   - Evicting an override page from the `240`-page LRU pool atomically resets that leaf's `BlockSummary.total_height`, updates ancestor directory prefix sums, and compensates `ScrollAnchor` so tree prefix sums and leaf-local offsets agree to `0.0 px`.
3. **Bounded Row Realization & `DocPx(f64)` Projection**:
   - The scheduler realizes `[scroll_top - overscan .. scroll_bottom + overscan]` rows inside a bounded internal `Phase::Layout` step (max 2 rounds; overruns emit `KUI014`), projecting `f64` document offsets via `(row_doc_y - scroll_top) as f32` with `< 0.0001 px` subpixel precision past 30 million pixels.
