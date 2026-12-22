<!-- @author kongweiguang -->
# Dual-Profile Text & CJK IME

KPUI abstracts typography behind the open `TextBackend` strategy contract:

- **`TextProfile::Native`**: Zero-dictionary production backend powered by OS-resident `DirectWrite` (and future `CoreText`).
- **`TextProfile::PinnedPortable`**: Deterministic shaper for bit-exact cross-OS `TestHost` verification.

All consumers—intrinsic measurement, line wrapping, glyph rendering, pointer hit-testing, IME candidate placement, and `KUI004` clipping lints—share one immutable `ParagraphMetrics` contract strictly separating `advance_bounds` from overhang-safe `ink_bounds`.
