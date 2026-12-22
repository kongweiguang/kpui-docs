<!-- @author kongweiguang -->
# 变更日志与版本规范

KPUI 遵循 Cargo `0.minor.patch` 语义化版本规范：
- **补丁版本（`0.1.x -> 0.1.y`）**：仅包含向后兼容的缺陷修复、性能优化及 `#[non_exhaustive]` 类型上的增量扩展，下游代码无需修改即可直接编译通过。
- **次版本（`0.1.x -> 0.2.0`）**：允许包含已在变更日志明确标注迁移路径的公开契约调整。

## v0.1.0（规划基线）

- 建立 24-Crate 模块化开源工作区与严格 Linebender/Egui 静态检查基线（默认 `#![deny(unsafe_code)]`）。
- 锁定四重 64 位身份句柄、32 字节纯整型 `Slot`、七阶段 `PhaseGuard`、61 KiB 百万行稀疏块摘要、无重叠脏区合并器、`GpuResourceLedger` 显存账本与 `KUI001–KUI015` 因果诊断体系。
