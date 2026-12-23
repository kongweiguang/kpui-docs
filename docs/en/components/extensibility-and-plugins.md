<!-- @author kongweiguang -->
# Extensions & Plugins

KPUI keeps its core closed and minimal while opening **eight canonical extension families**—so you never need to fork the framework to add custom layouts, rendering, platforms, or plugins.

## 1. The Eight Open Extension Families

| Trait | Crate | Purpose |
| --- | --- | --- |
| `LayoutAlgorithm` | `kpui_layout` | Custom grids, masonry, rulers, and spatial layouts (with `RowSource`) |
| `ComponentDriver` | `kpui_kernel` | Stateful reusable components with prop diffing and lifecycle hooks |
| `CanvasPainter` | `kpui_render` | Custom vector drawing inside bounded rectangles |
| `RenderPass` | `kpui_render` | Offline-compiled AOT `.cso` shader passes |
| `ExternalSurface` | `kpui_render` | Importing video, web, or external GPU textures via `SurfaceLease` |
| `TextBackend` | `kpui_text` | Custom shaping/rasterization (`DirectWrite` & `PinnedPortable` built in) |
| `PlatformHost` / `PlatformPopupHost` | `kpui_platform` | Native OS windows and compositor-aware popup positioning |
| `PluginTransport` | `kpui_ext` | Byte transport for isolated child-process or Wasm plugins |

## 2. Custom Shaders & External Surfaces

- **`CanvasPainter`**: draw inside `paint_bounds(&self) -> Rect<Px>` and let the scene scheduler handle clipping and damage rects.
- **`RenderPass`**: compile HLSL offline via `kpui_shader_build` into tiny stripped `.cso` bytecode (zero runtime compiler dependency) and implement `on_device_lost` for clean recovery.
- **`ExternalSurface`**: expose external textures through non-`Clone` `SurfaceLease` handles and monotonic `content_version()` revisions.

## 3. Sandboxed Plugins: `SpecChunk v1` + `PluginTransport`

KPUI deliberately avoids fragile in-process `.dll` / `.so` plugins and multi-hundred-MB embedded WebViews.

```mermaid
flowchart LR
    Plugin["Plugin (Child Process / Wasm Sandbox)"] -->|"PluginTransport (bytes)"| Gate["Host validate_spec_chunk"]
    Gate -->|All checks pass| Host["ValidatedSpecChunk -> Render safely"]
    Gate -->|Malformed / Unauthorized / Timeout| Reject["Reject with KUI024, host stays intact"]
```

### Wire Format (Little-Endian)

- **40 B `SpecChunkHeader`**: magic, version, mandatory `SPEC_FLAG_FULL_SNAPSHOT (0x0001)`, counts, and string pool length.
- **`N × 32 B SpecNodeRecordV1`**: node tree records (max 4,096 nodes, max depth 16).
- **`A × 16 B SpecActionRecordV1`**: action bindings.
- **UTF-8 string pool**: exact length checked against `40 + N * 32 + A * 16 + string_bytes`.

Every incoming frame must pass the host-owned, non-bypassable **`validate_spec_chunk`** check (length, flags, acyclic tree, limits, and `CapabilityPolicy`) before rendering. Plugin crashes or malformed frames keep the last valid frame on screen without risking unsaved user data.

Next: [Testing & Diagnostics](/en/reference/testing-and-diagnostics/).
