<!-- @author kongweiguang -->
# Eight Open Extension Families & Sandboxed Plugins

Contents: Exact signatures and compiling examples for `LayoutAlgorithm`, `ComponentDriver`, `CanvasPainter`, `RenderPass`, `ExternalSurface`, `TextBackend` (`ParagraphLayout::build_checked`), `PlatformHost`/`PlatformPopupHost` + `RenderBackend`, and `PluginTransport` + host-owned `validate_spec_chunk` (`SpecChunk v1`).

KPUI keeps its core closed and minimal. Never edit `kpui_kernel` or `kpui_scene` to add domain-specific widget branches; mount everything through the eight open extension families. All extension context structs (`MeasureCtx`, `ArrangeCtx`, `MountCtx`, `PrepareCtx`, `ImportCtx`, etc.) keep private fields.

| # | Trait | Crate | Bound / Purpose |
| --- | --- | --- | --- |
| 1 | `LayoutAlgorithm` (+ `RowSource`) | `kpui_layout` | Custom 2D constraint solvers (`measure`, `arrange`) |
| 2 | `ComponentDriver` | `kpui_kernel` | Stateful lifecycle components (7 methods, prop diffing, IME anchor) |
| 3 | `CanvasPainter` | `kpui_render` | Bounded vector drawing inside `paint_bounds` |
| 4 | `RenderPass` | `kpui_render` | Offline-compiled AOT `.cso` shader passes (`kpui_shader_build`) |
| 5 | `ExternalSurface` | `kpui_render` | Imported video/web/GPU surfaces via non-`Clone` `SurfaceLease` |
| 6 | `TextBackend` | `kpui_text` | Custom shaping/rasterization using `ParagraphLayout::build_checked` |
| 7 | `PlatformHost` + `PlatformPopupHost` (+ `RenderBackend`) | `kpui_platform` / `kpui_render` | Native windowing, popups, and graphics backends |
| 8 | `PluginTransport` | `kpui_ext` | Byte transport for child-process / Wasm plugins (`validate_spec_chunk` is host-owned) |

## 1. Families 1–5: Layout, Component, Canvas, Pass & Surface

```rust
use core::num::NonZeroU32;
use kpui::kernel::{
    ComponentError, ComponentPaintCtx, ImeCursorArea, ImeQueryCtx, MountCtx, UnmountCtx,
};
use kpui::layout::{ArrangeCtx, Constraints, LayoutError, MeasureCtx, MeasuredSize};
use kpui::prelude::*;
use kpui::render::{
    CanvasCtx, CanvasError, CanvasPainter, DeviceGeneration, ExternalSurface, ImportCtx,
    PassEncoder, PassRequirements, PrepareCtx, RenderError, RenderPass, SurfaceError, SurfaceLease,
};

// 1. LayoutAlgorithm
#[derive(Debug)]
struct HorizontalRow;

impl LayoutAlgorithm for HorizontalRow {
    fn measure(&self, cx: &mut MeasureCtx<'_>, c: Constraints) -> Result<MeasuredSize, LayoutError> {
        let mut w = 0.0_f32;
        let mut h = 0.0_f32;
        for idx in 0..cx.child_count() {
            let child = cx.measure_child(idx, c)?;
            w += child.size().width.0;
            h = h.max(child.size().height.0);
        }
        MeasuredSize::new(
            Size::new(
                Px(w.clamp(c.min().width.0, c.max().width.0)),
                Px(h.clamp(c.min().height.0, c.max().height.0)),
            ),
            None,
        )
    }

    fn arrange(&self, cx: &mut ArrangeCtx, assigned: Size<Px>) -> Result<(), LayoutError> {
        let count = cx.child_count();
        if count == 0 {
            return Ok(());
        }
        let cell_w = assigned.width.0 / (count as f32);
        for idx in 0..count {
            cx.place_child_at(
                idx,
                Point::new(Px((idx as f32) * cell_w), Px(0.0)),
                Size::new(Px(cell_w), assigned.height),
            )?;
        }
        Ok(())
    }
}

// 2. ComponentDriver (all 7 lifecycle methods)
struct StatusBadge;

impl ComponentDriver for StatusBadge {
    type Props = u16;
    type State = ValueState<u64>;
    type Msg = u64;

    fn mount(props: &Self::Props, _cx: &mut MountCtx) -> Result<Self::State, ComponentError> {
        Ok(ValueState(u64::from(*props)))
    }

    fn on_props_changed(
        state: &mut Self::State,
        old_props: &Self::Props,
        new_props: &Self::Props,
        tx: &mut Tx,
    ) -> Result<PropsChangeOutcome, ComponentError> {
        if new_props != old_props {
            state.0 = u64::from(*new_props);
            tx.changed(TopicId(2));
            Ok(PropsChangeOutcome::ReEmit)
        } else {
            Ok(PropsChangeOutcome::KeepCurrentChunk)
        }
    }

    fn update(
        state: &mut Self::State,
        _props: &Self::Props,
        msg: Self::Msg,
        tx: &mut Tx,
    ) -> Result<(), ComponentError> {
        state.0 = state.0.saturating_add(msg);
        tx.changed(TopicId(1));
        Ok(())
    }

    fn emit(state: &Self::State, _props: &Self::Props, _cx: &ReadCtx, ui: &mut SlotWriter) {
        ui.text_fmt(NodeKey::from_str("badge/count"), format_args!("{}", state.0));
    }

    fn paint_scene(_state: &Self::State, _props: &Self::Props, cx: &mut ComponentPaintCtx) {
        let _ = cx.push_colored_rect(Rect::from_xywh(0.0, 0.0, 2.0, 16.0), Color::WHITE);
    }

    fn ime_cursor_area(_state: &Self::State, _props: &Self::Props, cx: &ImeQueryCtx) -> Option<ImeCursorArea> {
        Some(ImeCursorArea::new(Rect::from_xywh(0.0, 0.0, 2.0, 16.0), cx.revision()))
    }

    fn unmount(_state: Self::State, _cx: &mut UnmountCtx) {}
}

// 3. CanvasPainter
#[derive(Debug)]
struct BoxPainter;

impl CanvasPainter for BoxPainter {
    fn paint(&self, cx: &mut CanvasCtx) -> Result<(), CanvasError> {
        cx.fill_rect(Rect::from_xywh(0.0, 0.0, 64.0, 32.0), Color::WHITE)
    }
    fn paint_bounds(&self) -> Rect<Px> {
        Rect::from_xywh(0.0, 0.0, 64.0, 32.0)
    }
}

// 4. RenderPass
#[derive(Debug, Default)]
struct CustomPass(Option<DeviceGeneration>);

impl RenderPass for CustomPass {
    fn requirements(&self) -> PassRequirements {
        PassRequirements::new().with_damage_padding_px(2).with_cpu_fallback(true)
    }
    fn prepare(&mut self, cx: &mut PrepareCtx) -> Result<(), RenderError> {
        self.0 = Some(cx.device_generation());
        Ok(())
    }
    fn encode(&self, cx: &mut PassEncoder) -> Result<(), RenderError> {
        cx.record_draw(1);
        Ok(())
    }
    fn on_device_lost(&mut self) {
        self.0 = None;
    }
}

// 5. ExternalSurface
#[derive(Debug)]
struct VideoSurface(Revision);

impl ExternalSurface for VideoSurface {
    fn acquire(&mut self, cx: &mut ImportCtx) -> Result<SurfaceLease, SurfaceError> {
        if cx.device_generation().0 == 0 {
            return Err(SurfaceError::Unavailable);
        }
        Ok(SurfaceLease::new(
            SurfaceId::new(1, NonZeroU32::MIN),
            Size::new(DevicePx(1920), DevicePx(1080)),
            self.0,
        ))
    }
    fn content_version(&self) -> Revision { self.0 }
    fn is_opaque(&self) -> bool { true }
}

fn main() {
    let _ = (HorizontalRow, StatusBadge, BoxPainter, CustomPass::default(), VideoSurface(Revision(1)));
}
```

Conformance helpers:
- `kpui::layout::run_layout_algorithm_conformance` validates `LayoutAlgorithm` implementations.
- `kpui::text::run_text_backend_conformance` validates `TextBackend` implementations.
- `ResourceLease` (in `kpui_render`) and `SurfaceLease` are intentionally non-`Clone`: pin atlas pages immediately via `FrameResources::pin_lease(&lease)?` during `RenderBackend::prepare`.

## 2. Family 6: Custom `TextBackend` (`ParagraphLayout::build_checked`)

External backends assemble immutable `Arc<ParagraphLayout>` instances through the checked public constructor `ParagraphLayout::build_checked(ParagraphLayoutParts)` (never crate-private helpers):

```rust
use kpui::prelude::*;
use kpui::text::{
    GlyphBitmap, GlyphRasterRequest, LineMetrics, ParagraphLayout, ParagraphLayoutParts,
    ParagraphMetrics, ParagraphRequest, PositionedGlyph, PositionedGlyphRun, TextBackend,
    TextError, TextProfile, TextRange,
};
use std::sync::Arc;

#[derive(Debug)]
struct MonospaceBackend;

impl TextBackend for MonospaceBackend {
    fn profile(&self) -> TextProfile {
        TextProfile::PinnedPortable
    }

    fn layout_paragraph(
        &self,
        request: &ParagraphRequest,
    ) -> Result<Arc<ParagraphLayout>, TextError> {
        let style = request.base_style();
        let line_h = (style.font_size().0 * 1.4).ceil();
        let cell_w = (style.font_size().0 * 0.6).max(1.0);
        let text = request.text();
        let mut glyphs = Vec::new();
        let mut x = 0.0_f32;
        for (rel, ch) in text.char_indices() {
            let Some(cache_id) = GlyphCacheId::new(0x9000 + u64::from(u32::from(ch))) else {
                return Err(TextError::InvalidLayoutMetrics);
            };
            glyphs.push(PositionedGlyph {
                cache_id,
                glyph_id: u32::from(ch),
                byte_offset: rel,
                char_byte_len: ch.len_utf8() as u8,
                x: Px(x),
                baseline_y: Px(line_h * 0.8),
                advance: Px(cell_w),
                ink_rect: Rect::from_xywh(x, 0.0, cell_w + 1.0, line_h),
            });
            x += cell_w;
        }
        let metrics = ParagraphMetrics::new_checked(
            Size::new(Px(x), Px(line_h)),
            Rect::from_xywh(0.0, 0.0, x + 1.0, line_h + 1.0),
            Px(line_h * 0.8),
            Px(line_h * 0.8),
            1,
            false,
        )?;
        let lines = vec![LineMetrics {
            line_index: 0,
            range: TextRange::new(0, text.len()),
            top_y: Px(0.0),
            height: Px(line_h),
            baseline_y: Px(line_h * 0.8),
            advance_width: Px(x),
            ink_bounds: Rect::from_xywh(0.0, 0.0, x, line_h),
        }];
        let runs = vec![PositionedGlyphRun::new(0, style, glyphs)];
        let boundaries: Vec<u32> = (0..=text.len() as u32).collect();
        let layout = ParagraphLayout::build_checked(
            ParagraphLayoutParts::new(Arc::clone(request.shared_text()), metrics, lines, runs)
                .with_source_revision(request.revision())
                .with_scale_factor(request.scale_factor())
                .with_grapheme_boundaries(boundaries)
                .with_bidi_levels(vec![0; text.chars().count()]),
        )?;
        Ok(Arc::new(layout))
    }

    fn rasterize(&self, request: &GlyphRasterRequest) -> Result<GlyphBitmap, TextError> {
        let dim = (request.font_size().0.ceil() as u16).clamp(1, 128);
        GlyphBitmap::new(dim, dim, 0, dim as i16, vec![200_u8; usize::from(dim * dim)])
    }
}

fn main() {
    let _backend = MonospaceBackend;
}
```

## 3. Family 7: `PlatformHost`, `PlatformPopupHost` & `RenderBackend`

- `PlatformHost`: `create_window`, `next_event(Option<Deadline>)`, `request_wakeup`, `apply(PlatformCommand)`, `close_window`.
- `PlatformPopupHost`: cross-window compositor-aware popup placement (`solve_popup_placement`, `MonitorWorkArea`, `PopupFrame`, `PopupPlacementMode`, `PopupPlacementSide`).
- `RenderBackend` (in `kpui_render`): `capabilities`, `prepare(&FramePlan, &mut FrameResources<'_>) -> Result<PreparedFrame, RenderError>`, `submit`, `poll_completed`, `recover`.

## 4. Family 8: `PluginTransport` & `SpecChunk v1` (feature: `ext`)

**Host-owned validation rule**: Plugins only send raw bytes over `PluginTransport` (`send`, `try_receive`, `shutdown`). Never invent a custom validator trait replacing `kpui::ext::validate_spec_chunk`.

Little-endian wire format (`40 + node_count * 32 + action_count * 16 + string_bytes`, exact byte length enforced):
- **40 B `SpecChunkHeader`**: `magic` (`KPSP`), `version` (`1`), `flags` (`0` for standard full snapshot under default `CapabilityPolicy::new()`, where `allowed_flags == 0`; `SPEC_FLAG_DELTA_PATCH` when enabled), `plugin_generation`, `node_count` (`<= 4,096`), `base_revision`, `new_revision` (strictly `> base_revision`), `string_bytes`, `action_count`, `reserved` (`0`).
- **`N × 32 B SpecNodeRecordV1`**: forward single-parent rooted tree (root `parent_index == u32::MAX`), computed depth `<= 16`, unique sibling `NodeKey`, allowlisted `SpecPrimKind`.
- **`A × 16 B SpecActionRecordV1`**: local action records checked against `action_count`.
- **UTF-8 string pool**: slice boundaries validated on UTF-8 char boundaries. Any failure returns `SpecValidationError` (`KUI024`) while preserving the last valid frame.

```rust
use kpui::ext::{
    CapabilityPolicy, PluginSession, PluginTransport, ReceiveStatus, SPEC_CHUNK_MAGIC,
    SPEC_CHUNK_VERSION, SpecActionRecordV1, SpecChunkHeader, SpecNodeRecordV1, SpecPrimKind,
    SpecValidationError, TransportError, encode_spec_chunk_v1, validate_spec_chunk,
};
use kpui::prelude::*;

#[derive(Debug, Default)]
struct MemTransport(Vec<u8>);

impl PluginTransport for MemTransport {
    fn send(&mut self, frame: &[u8]) -> Result<(), TransportError> {
        self.0.clear();
        self.0.extend_from_slice(frame);
        Ok(())
    }
    fn try_receive(&mut self, output: &mut Vec<u8>) -> Result<ReceiveStatus, TransportError> {
        if self.0.is_empty() {
            return Ok(ReceiveStatus::Empty);
        }
        output.clear();
        output.extend_from_slice(&self.0);
        let len = self.0.len();
        self.0.clear();
        Ok(ReceiveStatus::Frame(len))
    }
    fn shutdown(&mut self) -> Result<(), TransportError> {
        self.0.clear();
        Ok(())
    }
}

fn main() -> Result<(), SpecValidationError> {
    let root = SpecNodeRecordV1::root_container(NodeKey::from_str("ext/root"));
    let btn = SpecNodeRecordV1::child(NodeKey::from_str("ext/btn"), 0, SpecPrimKind::Button)
        .with_text_slice(0, 2)
        .with_action_slot(0);
    let act = SpecActionRecordV1::new(1, 99);
    let hdr = SpecChunkHeader {
        magic: SPEC_CHUNK_MAGIC,
        version: SPEC_CHUNK_VERSION,
        flags: 0,
        plugin_generation: 1,
        node_count: 2,
        base_revision: Revision(0),
        new_revision: Revision(1),
        string_bytes: 2,
        action_count: 1,
        reserved: 0,
    };
    let bytes = encode_spec_chunk_v1(&hdr, &[root, btn], &[act], b"OK");

    let mut transport = MemTransport::default();
    let _ = transport.send(&bytes);
    let mut recv = Vec::new();
    let _ = transport.try_receive(&mut recv);

    let session = PluginSession::new(1, Revision(0));
    let validated = validate_spec_chunk(&recv, &session, &CapabilityPolicy::new())?;
    assert_eq!(validated.nodes().len(), 2);
    assert_eq!(validated.actions().len(), 1);
    assert_eq!(validated.string_pool(), "OK");
    Ok(())
}
```
