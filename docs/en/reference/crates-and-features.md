<!-- @author kongweiguang -->
# Crates, Features & Size Budgets

KPUI organizes 24 focused crates into zero-dependency types (`kpui_types`), deterministic engine cores (`kpui_kernel`, `kpui_layout`, `kpui_text`, `kpui_scene`), abstract host seams (`kpui_platform`, `kpui_render`), native backends (`kpui_platform_windows`, `kpui_hal_d3d11`, `kpui_text_windows`, `kpui_renderer_cpu`), headless behaviors (`kpui_base`), flyweight themes (`kpui_kit`), zero-feature optional widget families (`kpui_dock`, `kpui_data`, `kpui_canvas`), and external Agent tooling (`kpui_test`, `kpui_bench`, `kpui_mcp`).

Hard release gates: `desktop-gpu` stripped Windows binary `<= 2.5 MB`, 10,000-node framework heap `<= 3.0 MB`, `0` idle wakeups, and `p95 <= 1.15 ms` active CPU frame work at 240Hz.
