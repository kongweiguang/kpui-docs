<!-- @author kongweiguang -->
# 多窗口、标题栏与系统集成

现代桌面应用很少只有一个孤立窗口——IDE 有主窗口、浮动调试窗、辅助工具窗；文档编辑器需要无边框自定义标题栏、原生剪贴板、光标形状切换与实时中文输入法。KPUI 通过 **`DesktopRuntime`** 与 **`PlatformCommand`** 把这些能力统一收敛为可验证的契约。

## 1. 多窗口模型：`DesktopRuntime`

`kpui::DesktopRuntime` 把应用引擎核心 `EngineCore` 与多个窗口实例解耦管理：

- **`WindowRole::Primary`**：主窗口。默认 `ExitPolicy::LastPrimaryWindowClosed` 策略下，最后一个主窗口完成关闭回收后进程自然退出。
- **`WindowRole::Auxiliary`**：辅助窗口（工具板、预览窗等），单独存在时不会阻止进程退出。
- **`ExitPolicy::ExplicitQuit`**：仅在应用显式请求退出时结束进程，适合托盘常驻工具。
- **`transfer_scope(...)`**：支持把一个活体 `ScopeId` 从一个窗口安全迁移到另一个窗口，保留会话与状态。

### 八阶段窗口关闭协议（`WindowCloseState`）

为了杜绝“关闭窗口时后台渲染线程仍在访问已销毁句柄”的经典崩溃，每个窗口都严格按单向状态机回收：

```mermaid
stateDiagram-v2
    [*] --> Alive
    Alive --> CloseRequested: 收到系统或应用关闭请求
    CloseRequested --> AwaitingDecision: 交由业务决定（如未保存提示）
    AwaitingDecision --> Alive: 用户取消关闭
    AwaitingDecision --> Closing: 确认关闭
    Closing --> NativeDestroying: 请求销毁原生句柄
    NativeDestroying --> NativeDestroyed: 原生句柄已释放
    NativeDestroyed --> RetiringResources: 回收逻辑 Scope 与 GPU 资源
    RetiringResources --> Retired: 全部资源安全退役
```

## 2. 窗口配置与自定义无边框标题栏

使用 `WindowConfig` 的链式 `with_*` 构建器配置初始窗口属性（包括无边框自定义标题栏 `with_custom_titlebar(true)`）：

```rust
use kpui::prelude::*;

fn main() {
    let config = WindowConfig::new("KPUI Workbench", Size::new(Px(1280.0), Px(720.0)))
        .with_resizable(true)
        .with_custom_titlebar(true);

    let role = WindowRole::Primary;
    let exit_policy = ExitPolicy::LastPrimaryWindowClosed;

    assert!(config.is_resizable());
    assert!(config.has_custom_titlebar());
    assert_eq!(role, WindowRole::Primary);
    assert_eq!(exit_policy, ExitPolicy::LastPrimaryWindowClosed);
}
```

Windows 宿主的 `titlebar.rs` 在无边框模式下会正确处理拖拽区、最大化/最小化/关闭按钮以及缩放边缘 `WM_NCHITTEST`，避免缩放闪烁与 Aero Snap 失效。

## 3. 系统命令：`PlatformCommand`

在调度器的 `Effects` 阶段，运行时通过 `PlatformCommand` 向操作系统发出副作用命令：

| 命令 | 参数 | 用途 |
| --- | --- | --- |
| `SetTitle` | `window`, `title` | 动态更新窗口标题 |
| `SetCursor` | `window`, `cursor: CursorIcon` | 切换 12 种系统鼠标光标 |
| `SetImeCursorArea` | `window`, `area: Rect<Px>` | 更新输入法候选框锚点区域 |
| `SetImeTarget` | `window`, `snapshot: ImeTargetSnapshot` | 发布完整输入法目标快照 |
| `SetClipboardText` | `text: String` | 写入系统 UTF-16 剪贴板（`CF_UNICODETEXT`） |
| `RequestClipboardText` | `window` | 异步请求读取系统剪贴板文本 |
| `RequestRedraw` | `window` | 请求宿主调度下一帧重绘 |

### 示例：构造光标与剪贴板命令

```rust
use kpui::platform::{CursorIcon, PlatformCommand};
use kpui::prelude::*;

fn main() {
    let window = WindowId::from_raw((1_u64 << 32) | 1);
    let set_cursor = PlatformCommand::SetCursor {
        window,
        cursor: CursorIcon::Text,
    };
    let copy = PlatformCommand::SetClipboardText {
        text: "Hello KPUI".to_owned(),
    };

    assert_eq!(set_cursor.window(), Some(window));
    assert_eq!(copy.window(), None);
}
```

## 4. Windows 原生集成亮点

- **UTF-16 剪贴板保护**：原生 `CF_UNICODETEXT` 读写带 `16 MiB` 容量上限、终止符校验与结构化 `ClipboardError`（`Locked` / `Empty` / `UnsupportedFormat` / `AllocationFailed` / `InvalidUtf16`）。
- **实时 IMM32 中文输入法**：完整的组合态开始、更新、取消与提交接线，高分屏与跨屏下候选框坐标准确。
- **逆序命中路由与滚轮**：按视觉叠加逆序派发输入并支持鼠标滚轮，焦点自动恢复。
- **同步 UIA 无障碍桥（`WM_GETOBJECT`）**：为屏幕阅读器与自动化测试工具提供实时语义树。

下一步：[组件总览](/components/kit-controls/)。
