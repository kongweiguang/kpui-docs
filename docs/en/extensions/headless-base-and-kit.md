<!-- @author kongweiguang -->
# Style Layer, Headless Base & Theme Kit

Two architectural traps plague native UI widget libraries: **dependency cycles** (placing `StyleTable` inside a high-level widget kit forces the low-level layout engine to depend on the kit) and **visual lock-in** (hardcoding colors and radii inside button state machines forces downstream teams to fork the toolkit to build a custom design system).

KPUI eliminates both hazards through a **strictly acyclic four-tier separation**: Tier-1 `kpui_style` → headless `kpui_base` → themed `kpui_kit` → three zero-feature generic widget families (`kpui_dock`, `kpui_data`, `kpui_canvas`).

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: `StyleId`, idempotent `StateMask::with`, `KeyContextFlags(u64)`, `StyleTable`, `ThemeTokens`, and core domain records across `kpui_dock`, `kpui_data`, and `kpui_canvas`.
- **`M1–M3` Engine Implementation Target**: Full finite-canonicalized `kpui_style` catalog with `Palette` revisioning, `kpui_base` focus-return stacks and `ChordKeymap`, `kpui_kit` streaming JSONC parser, and complete desktop controls.
:::

## 1. Acyclic Four-Tier Style & Widget Topology

```mermaid
flowchart TD
    Types["kpui_types (StyleId, StateMask, Color)"]
    Style["kpui_style (Tier-1: StyleTable, Palette, ColorVal)"] --> Types
    Kernel["kpui_kernel (Opaque StyleId in 32B Slot)"] --> Types
    Platform["kpui_platform (Normalized Events & Popup Seams)"] --> Types
    Layout["kpui_layout (Resolves LayoutStyle)"] --> Style
    Layout --> Kernel
    Base["kpui_base (Headless Focus, Capture & 32+32 KeyContextFlags)"] --> Kernel
    Base --> Platform
    Kit["kpui_kit (ThemeTokens, JSONC Subset & Styled Controls)"] --> Base
    Kit --> Style
    Kit --> Layout
    Dock["kpui_dock (Zero-Feature Family)"] --> Kit
    Data["kpui_data (Zero-Feature Family)"] --> Kit
    Canvas["kpui_canvas (Zero-Feature Family)"] --> Kit
```

Because `kpui_style` depends solely on `kpui_types` with **zero** third-party crates, an application built with `kit` disabled can still intern full layout and paint styles resolved natively by `kpui_layout` and `kpui_scene`.

## 2. Tier-1 `kpui_style`: `StyleTable`, `Palette` & `ColorVal`

1. **Canonical Flyweight Interning (`StyleTable`)**:
   - Every `Slot` stores only a 4-byte `StyleId(u32)`. Both `StyleTable::new()` and `Default::default()` reserve `StyleId::DEFAULT` at index `0`. Floating-point dimensions are validated as finite and canonicalized (`-0.0` normalized to `+0.0`, `NaN`/`Inf` rejected) before content-addressed hashing, keeping a 10,000-node workspace within 40–90 unique `StyleEntry` records (`< 16 KiB`).
2. **O(1) Theme Switching via `ColorVal` & `Palette`**:
   - Paint properties store `ColorVal`—either a direct premultiplied `Color` or an indirect `PaletteSlot(u16)` token index.
   - Switching themes publishes a new `Palette` snapshot revision without re-interning styles. When font metrics and spacing remain identical, the classifier raises only `DirtyFlags::PAINT | DirtyFlags::DAMAGE` (**zero layout passes**).
3. **Idempotent `StateMask` Variants**:
   - Each `StyleEntry` carries prioritized pseudo-state overrides (`DISABLED > ACTIVE > FOCUS_VISIBLE > SELECTED > HOVER`).
   - Hover and press handlers use idempotent `state.with(StateMask::HOVER, enabled)` updates rather than fragile XOR toggling, preventing stuck hover states when duplicate pointer enter/leave notifications arrive. Paint-only variants take the scene fast path; geometry-changing variants enter normal `DirtyFlags::MEASURE` invalidation.

## 3. Headless `kpui_base`: Zero Visual Bias & `32 + 32` `KeyContextFlags`

`kpui_base` contains **zero hardcoded colors, corner radii, border thicknesses, or font sizes**. It encapsulates four tricky interaction state machines once and for all:

1. **Pointer Capture & Accessibility Semantics**: Handles press capture, release-inside hitbox rechecks, disabled-state action blocking (while preserving tooltip reachability), and emits platform-neutral accessibility roles/names bridged to Windows UIA by `kpui_platform_windows`.
2. **Multi-Layer Overlay Unwinding & Persistent Focus Return**:
   - Opening a modal dialog, command palette, or context menu pushes the currently focused live `NodeId` / `ReconcileKey` onto the focus stack.
   - Pressing `Esc` unwinds strictly one topmost layer at a time (e.g., closing an open dropdown inside a modal without dismissing the modal itself) and restores exact cursor and `TextSession` IME state upon final dismissal.
3. **`KeyContextFlags(u64)` `32 + 32` Bit Partition & `ChordKeymap`**:
   - **Low 32 bits (`0..32`)**: Reserved for framework-standard states (`TEXT_INPUT_FOCUSED`, `OVERLAY_OPEN`, `MODAL_TRAPPED`, `IME_COMPOSING`, `LIST_FOCUSED`).
   - **High 32 bits (`32..64`)**: Open for downstream application domain flags (for example, [Kode](https://github.com/kongweiguang/kode) editor focus, terminal pane focus, or Vim modal flags), enabling `O(1)` single-instruction bitwise `when`-clause matching alongside multi-stroke key chords (`Ctrl+K Ctrl+S` with timeout and `Esc` cancellation).

```rust
use kpui::base::{KeyContextFlags, KeyContextPredicate};
use kpui::prelude::*;

/// Downstream applications allocate checked domain bits in 32..64 and exclude active IME composition or modal traps.
pub fn matches_editor_shortcut(active: KeyContextFlags) -> Option<bool> {
    let editor_focus = KeyContextFlags::app_bit(0)?;
    let vim_normal = KeyContextFlags::app_bit(1)?;
    let required = KeyContextFlags::TEXT_INPUT_FOCUSED
        .union(editor_focus)
        .union(vim_normal);
    let excluded = KeyContextFlags::IME_COMPOSING.union(KeyContextFlags::MODAL_TRAPPED);
    let predicate = KeyContextPredicate::new(required, excluded);
    Some(predicate.matches(active))
}

pub fn update_hover_idempotent(current: StateMask, hovered: bool) -> StateMask {
    current.with(StateMask::HOVER, hovered)
}

fn main() {
    let styles = StyleTable::new();
    assert_eq!(styles.len(), 1);
    assert!(KeyContextFlags::app_bit(32).is_none());

    let Some(editor_bit) = KeyContextFlags::app_bit(0) else {
        return;
    };
    let Some(vim_bit) = KeyContextFlags::app_bit(1) else {
        return;
    };
    let active = KeyContextFlags::TEXT_INPUT_FOCUSED
        .union(editor_bit)
        .union(vim_bit);
    assert_eq!(matches_editor_shortcut(active), Some(true));
    assert_eq!(
        matches_editor_shortcut(active.union(KeyContextFlags::IME_COMPOSING)),
        Some(false)
    );

    let s1 = update_hover_idempotent(StateMask::NONE, true);
    let s2 = update_hover_idempotent(s1, true);
    assert_eq!(s1, s2);
    assert!(s2.contains(StateMask::HOVER));
}
```

## 4. Styled `kpui_kit`: `ThemeTokens` & Zero-`serde` JSONC Subset

`kpui_kit` layers an opinionated desktop design system onto `kpui_base` and `kpui_style`:

- **`#[non_exhaustive] ThemeTokens`**: Private-field Seam Builder token catalog covering surfaces, borders, interactive accents, semantic Git indicators, 16 ANSI colors, and 24 high-speed syntax token slots.
- **Validated VS Code JSONC Theme Subset**: A compact (~350-line), zero-`serde` streaming parser supporting `//` line comments, `/* */` block comments, and trailing commas to map `colors` and `tokenColors` directly into `Palette` slots, returning structured diagnostics for malformed inputs.

## 5. Three Generic Zero-Feature Sibling Widget Families (`crates/families/*`)

Reusable heavy UI structures live in three parallel sibling crates under `crates/families/`:

| Family Crate | Facade Feature | Generic Domain Responsibilities |
| --- | --- | --- |
| `kpui_dock` | `features = ["dock"]` | `DockTree`, `SplitAxis`, `DockTab`, persistent `PanelId` / `PanelDescriptor`, and atomic live `ScopeId` transfer across splits without remounting |
| `kpui_data` | `features = ["data"]` | `FlatTreeEntry`, `TreeProjection`, `DataTableModel`, virtualized tree/table row projection, and stable column sorting |
| `kpui_canvas` | `features = ["canvas"]` | `RetainedPathId`, `CanvasPath`, infinite-canvas camera transforms, and spatial hit-picking |

::: warning Zero-Feature Family Rule
1. Every crate under `crates/families/` MUST keep its Cargo `[features]` completely empty and avoid cross-family dependencies. This prevents Cargo feature-unification recompilation and guarantees **`0` compile cost and `0` linked bytes** when a family is unselected on `kpui`.
2. Product-specific domains—such as large-file code editors, PTY terminal emulators, and Git diff workflows—belong in standalone downstream repositories like [Kode](https://github.com/kongweiguang/kode), never inside `kpui` widget families.
:::
