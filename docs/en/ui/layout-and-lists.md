<!-- @author kongweiguang -->
# Layout & Virtual Lists

Inspired by C's `Clay`, KPUI avoids pulling in a heavy CSS engine (zero `taffy`, zero `stylo`). A five-pass monotonic solver covers desktop workbench layouts, alignment, column reflow, flex sizing, and fractional-DPI alignment.

## 1. Five-Pass Constraint Layout

```mermaid
flowchart LR
    P1["1. Intrinsic width (bottom-up)"] --> P2["2. Width distribution (top-down)"]
    P2 --> P3["3. Text wrap & column reflow"]
    P3 --> P4["4. Alignment & shared-edge DPI snap"]
    P4 --> P5["5. World transforms & damage merge"]
```

- **Shared-edge snapping**: snaps cumulative edge coordinates at 125%/150%/175% scaling so adjacent panes never show 1px seams.
- **Deterministic memoization (`LayoutDeps`)**: unchanged subtrees reuse cached `LayoutBox` results.
- **Safe numeric bounds**: capped at `MAX_LAYOUT_EXTENT_PX` (`2^24 Px`).

## 2. Complete `LayoutStyle` Reference

### `DisplayMode` (7 modes)

| Mode | Behavior |
| --- | --- |
| `FlexRow` (default) | Horizontal flex flow |
| `FlexCol` | Vertical flex flow |
| `Stack` | Z-axis stacked container |
| `Absolute` | Parent-local absolute positioning |
| `Overlay` | Same-region overlay container |
| `Scroll` | Viewport-clipped scrolling container |
| `Custom(LayoutAlgoId)` | Registered `LayoutAlgorithm` extension |

### `Sizing` (6 modes)

| Constraint | Behavior |
| --- | --- |
| `Fixed(Px)` | Exact logical pixel size |
| `Percent(f32)` | Fraction of available parent space (`0.5` = 50%) |
| `FitContent` (default) | Fits intrinsic child size |
| `MinMax { min, max }` | Fits content clamped to `min..=max` |
| `Grow { weight, min, max }` | Water-filling free space distribution |
| `AspectRatio(f32)` | Derived from cross axis using `width / height` |

### Alignment & Scroll Gutter Policies

- **`JustifyContent` (6)**: `Start` (default), `End`, `Center`, `SpaceBetween`, `SpaceAround`, `SpaceEvenly`
- **`AlignItems` (5)**: `Start`, `End`, `Center`, `Stretch` (default), `Baseline`
- **`ScrollGutterPolicy` (3)**: `Reserved` (default), `Overlay`, `AutoFirstPass`

```rust
use kpui::kit::{AlignItems, JustifyContent};
use kpui::prelude::*;

fn main() {
    let toolbar = LayoutStyle::new()
        .with_display(DisplayMode::FlexRow)
        .with_width(Sizing::Percent(1.0))
        .with_height(Sizing::Fixed(Px(44.0)))
        .with_padding(Edges::all(Px(8.0)))
        .with_gap(Px(10.0))
        .with_justify_content(JustifyContent::SpaceBetween)
        .with_align_items(AlignItems::Center)
        .with_scroll_gutter(ScrollGutterPolicy::Reserved);

    assert_eq!(toolbar.justify_content(), JustifyContent::SpaceBetween);
    assert_eq!(toolbar.align_items(), AlignItems::Center);
}
```

## 3. Custom Layout Algorithms (`LayoutAlgorithm`)

Implement `kpui_layout::LayoutAlgorithm` (`measure` + `arrange`) and select it with `DisplayMode::Custom(id)`—it automatically gains `LayoutDeps` memoization and shared-edge DPI snapping.

## 4. Million-Row Virtual Lists

Materialize only visible rows plus a small overscan using **`realize_viewport`** and **`RowSource`**:

- Key each row by **`RowKey(NonZeroU64)`** so insertions, deletions, and sorting keep focus and selection intact.
- Incremental height updates flow through monotonic `RowChange` revisions.
- Over-probing beyond `3 × (visible + overscan)` triggers `KUI014`.

For ready-made multi-column tables and virtual trees, see [Dock, Data & Canvas](/en/components/dock-data-canvas/).

Next: [Text Layout & IME](/en/ui/text-input-and-ime/).
