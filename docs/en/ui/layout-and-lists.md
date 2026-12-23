<!-- @author kongweiguang -->
# Layout & Virtual Lists

Inspired by C's `Clay`, KPUI avoids pulling in a heavy CSS engine (zero `taffy`, zero `stylo`). A five-pass monotonic solver covers desktop workbench layouts, wrapping text, flex sizing, and fractional-DPI alignment with minimal overhead.

## 1. Five-Pass Constraint Layout

When wrapping text inside a horizontal row determines the parent's height, a single pass isn't enough. KPUI converges in five clean passes:

```mermaid
flowchart LR
    P1["1. Intrinsic width (bottom-up)"] --> P2["2. Width distribution (top-down)"]
    P2 --> P3["3. Text wrap & height pass"]
    P3 --> P4["4. Placement & shared-edge DPI snap"]
    P4 --> P5["5. World transforms & damage merge"]
```

- **Shared-edge snapping**: At 125%, 150%, or 175% Windows display scaling, rounding each child's width independently leaves 1px gaps. KPUI snaps cumulative edge coordinates so adjacent panes always meet cleanly.
- **Deterministic memoization (`LayoutDeps`)**: Subtrees whose constraints and inputs haven't changed reuse their cached `LayoutBox`.
- **Safe numeric bounds**: Coordinates are capped at `MAX_LAYOUT_EXTENT_PX` (`2^24 Px`) to prevent `f32` precision collapse inside huge scroll regions.

## 2. Custom Layout Algorithms (`LayoutAlgorithm`)

For masonry grids, dashboard layouts, node graphs, or editor gutters, implement `kpui_layout::LayoutAlgorithm`:

- `measure(&self, ctx: &mut MeasureCtx, constraints: Constraints) -> Result<MeasuredSize, LayoutError>`
- `arrange(&self, ctx: &mut ArrangeCtx, size: Size<Px>) -> Result<(), LayoutError>` via `ctx.place_child(child, rect)`

Custom algorithms automatically participate in `LayoutDeps` caching and DPI snapping without modifying the kernel.

## 3. Million-Row Virtual Lists

For long logs, large files, or huge tables, materialize only visible rows plus a small overscan using **`realize_viewport`** and **`RowSource`**:

- Each row is keyed by **`RowKey(NonZeroU64)`**, keeping scroll position, selection, and focus stable across insertions, deletions, and sorting.
- Incremental updates flow through monotonic `RowChange` revisions.
- Headless diagnostics flag `KUI014` whenever probing exceeds `3 × (visible + overscan)` rows.

For ready-made multi-column tables and virtual trees, see `kpui_data` in [Dock, Data & Canvas](/en/components/dock-data-canvas/).

Next: [Text Layout & IME](/en/ui/text-input-and-ime/).
