<!-- @author kongweiguang -->
# 核心概念

只需理解四个概念，就能顺畅地用 KPUI 构建任意复杂度的桌面界面：

1. **无生命周期的 `SlotWriter`**：像写普通函数一样描述界面
2. **稳定身份（`NodeKey` / `RowKey` / `NodeId`）**：重排、插入节点绝不丢焦点
3. **无闭包的强类型 `Route`**：点击事件零堆分配、自动防过期误投递
4. **单向相位调度与 `DirtyFlags`**：改什么只算什么，杜绝重入崩溃

## 1. 声明界面 vs 存活节点

传统框架常把“本帧数组下标”当作控件身份——在容器前面插一个图标，后面所有节点下标偏移，焦点和悬停状态全乱。

KPUI 把两者彻底分开：

| 概念 | 大小 | 职责 |
| --- | --- | --- |
| **`Slot`** | 32 Bytes | 本帧声明的纯整型快照，只描述类型、样式、局部载荷与父子指针 |
| **`NodeKey`** | 8 Bytes | 同一父节点下兄弟之间的稳定逻辑键（`NodeKey::from_str("toolbar/save")`） |
| **`RowKey`** | 8 Bytes | 列表/树行的非零业务主键（`RowKey::new(id)`），重排与分页时绝不串台 |
| **`NodeId`** | 8 Bytes | 对账后分配给存活节点的代际句柄，节点卸载后旧句柄立即失效 |
| **`ScopeId`** | 8 Bytes | 增量更新的最小单元（组件或已挂载的虚拟行） |

同一个父容器下如果出现重复的 `NodeKey`，KPUI **不会**悄悄加盐掩盖错误，而是直接拒收本次候选块并报告 `KUI001`（附带两个冲突位置），同时保留上一帧完好画面。

## 2. 为什么不用 `Box<dyn Fn>` 回调？

在万行列表或高频刷新的工作台里，给每个按钮分配闭包会带来大量堆内存分配和生命周期约束。KPUI 改用 **16 字节 `ActionBinding`**：

- 启动时通过 `setup.route(decoder)` 注册一次纯函数解码器，拿到 `Route<P>`；
- 发射界面时写 `writer.on_click(route.bind(item_id))`，没有闭包捕获，没有堆分配；
- 每个路由句柄都带有独立代际与注册表归属校验：组件卸载后，延迟到达的点击事件会被 O(1) 拦截，绝不会投递到新组件上。

## 3. 单向防重入相位周期

KPUI 运行时由单一调度器控制，任何时刻只处于静止态 `Idle` 或 7 个活跃相位之一：

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Dispatch: 输入 / 定时器 / 异步回执
    Dispatch --> Reduce: 解码强类型 Message
    Reduce --> Commit: 校验并提交事务，失败则自动回滚
    Commit --> Emit: 需要重发射受影响 Scope
    Commit --> Layout: 仅几何变化
    Commit --> PaintAndSemantics: 仅颜色或语义变化
    Emit --> Layout: 结构或尺寸改变
    Emit --> PaintAndSemantics: 仅内容或视觉变化
    Layout --> PaintAndSemantics: 几何收敛 & 物理像素对齐
    PaintAndSemantics --> Effects: 提交渲染帧 & 发布快照
    Effects --> Reduce: 同步后续消息（最多 4 轮）
    Effects --> Idle: 队列排空，进入零唤醒休眠
```

当渲染或布局过程中 Windows 触发同步回调（例如 `WM_NCHITTEST` 或输入法查询），宿主只会无锁读取上一帧的不可变快照并把事件排队，从根源上消灭 `RefCell` 双重借用 Panic。

## 4. `DirtyFlags`：改什么只算什么

无论是状态变更、调色板换肤，还是绕过重发射的动画信号，最终都会收敛成同一个 `DirtyFlags` 位集合：

| 标志位 | 触发的最小工作 | 典型场景 |
| --- | --- | --- |
| `EMIT` | 只重跑脏 `Scope` 的 `emit` 和对账 | 订阅的业务状态变化 |
| `MEASURE` | 重算相关子树的内在尺寸与折行 | 字号、内边距、折行文本改变 |
| `PLACE` | 更新节点位置与变换矩阵 | 平移动画、拖拽分割条 |
| `SPATIAL` | 刷新命中测试与遮挡索引 | 节点移动或缩放 |
| `SEMANTICS` | 刷新无障碍树、焦点与输入法锚点 | 文本编辑、焦点切换 |
| `COMPOSITE` | 重建离屏隔离层 | 组透明度变化、裁剪遮罩切换 |
| `PAINT` | 修补或重建绘制图元 | 背景色、文字色、悬停态变化 |
| `DAMAGE` | 合并物理像素脏区 | 任何可见像素改变 |

## 5. 小例子：验证稳定键与零分配槽位

```rust
use kpui::prelude::*;

const KEY_BAR: NodeKey = NodeKey::from_str("status/bar");
const KEY_POS: NodeKey = NodeKey::from_str("status/cursor");

fn build_status(line: u64, col: u32) -> Option<kpui::kernel::StagedChunk> {
    let row = RowKey::new(line)?;
    let _row_key = NodeKey::from_row(row);

    let mut ui = SlotWriter::new();
    ui.container(KEY_BAR, StyleId::DEFAULT, |ui| {
        ui.text_fmt(KEY_POS, format_args!("Ln {line}, Col {col}"));
    });
    ui.finish().ok()
}

fn main() {
    let Some(a) = build_status(10, 1) else { return };
    let Some(b) = build_status(10, 2) else { return };
    assert_eq!(core::mem::size_of::<Slot>(), 32);
    assert!(!a.is_identical_to(&b));
}
```

> 即使两帧 `Slot` 的 32 字节下标完全相同，KPUI 的差分器也会连同作用域里的动态文本字节一起比较，绝不会漏刷 `"Col 1" -> "Col 2"`。

下一步：[视图、事件与状态](/ui/views-and-state/)。
