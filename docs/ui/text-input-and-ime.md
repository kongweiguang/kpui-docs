<!-- @author kongweiguang -->
# 文本排版与中文输入法

文本渲染和中文 IME 是很多跨平台 UI 框架最容易翻车的地方。KPUI 从底层设计上就围绕**单一排版事实源**和**原生 IME 会话保护**来避免这些问题。

## 1. 双轨排版后端

KPUI 把排版能力抽象在 `kpui_text::TextBackend` 背后，按场景切换两种实现：

| 后端 | 适用场景 | 特点 |
| --- | --- | --- |
| **`DirectWrite`（`kpui_text_windows`）** | Windows 桌面生产态（默认） | 直连系统字体回退与 ClearType，**0 KB** 捆绑字库与 ICU 字典 |
| **`PinnedPortable`（`kpui_text_portable`）** | 无头测试、CI、跨平台便携态 | 基于固定字体清单与确定性 `Q6`（`1/64 px`）度量，Windows 与 Linux 输出比特级一致 |

## 2. 单一事实源：`Arc<ParagraphLayout>`

文本测量、断行、绘制、光标命中、选区高亮、IME 候选框定位以及 `KUI004` 截断检查，全部共享同一个不可变的 **`Arc<ParagraphLayout>`**：

- 不再出现“测量时宽度 120px、绘制时换行变成两行”的经典不一致；
- 严格区分**排版步进框 `advance_bounds`** 和**真实笔墨框 `ink_bounds`**，斜体字外伸和中文标点下沉不会被错误裁切；
- 完整保存双向文本（Bidi）光标亲和力映射，混排中英文、Emoji 和 RTL 文本时上下左右移动光标依然准确。

## 3. 安全可回滚的 `TextSession` 与 `TextInput`

`kpui_kit::TextInput` 底层封装了 `kpui_text::session::TextSession`，专门处理中文拼音、五笔、日韩输入法的复杂组合态：

```rust
use kpui::kit::{InputFlags, TextInput};

fn main() {
    let mut password = TextInput::new("initial-secret")
        .with_flags(InputFlags::SENSITIVE);

    assert!(password.is_sensitive());
    assert!(password.is_sensitive() && password.session().text().len() > 0);
}
```

### 输入法保护细节

- **取消组合不丢原选区**：当你选中了一段文字开始打拼音、随后按 `Esc` 取消时，`TextSession` 会完整恢复原本被替换的选中文本；
- **会话 ID 防串台**：每次组合输入都带有单调 `ImeSessionId`，延迟或过期的系统消息会被直接丢弃并报 `KUI022`，不会误改别的输入框；
- **候选框精准贴合光标**：宿主通过只读 `ImeTargetSnapshot` 获取物理屏幕像素坐标，高分屏与跨显示器拖拽时候选框依然准确贴在输入点下方；
- **敏感字段自动脱敏**：标记了 `InputFlags::SENSITIVE` 的密码框或令牌框，在日志、`kpui_inspect` 和 `kpui_mcp` 输出中都会自动隐藏明文。

下一步：[内置桌面控件](/components/kit-controls/)。
