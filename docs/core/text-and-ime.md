<!-- @author kongweiguang -->
# 双轨字体排版与中文 IME 会话

文字渲染与中日韩（CJK）输入法是原生桌面框架品质的分水岭，同时也是二进制包体积膨胀的重灾区（捆绑全套 ICU 断行与归一化字典动辄增加 3～5 MB）。

## `TextBackend` 双轨策略架构

KPUI 通过开放的 `TextBackend` 策略契约支持两套正交配置：

| 维度 | `TextProfile::Native`（生产桌面默认） | `TextProfile::PinnedPortable`（无头测试与便携构建） |
| --- | --- | --- |
| **底层驱动** | Windows `DirectWrite`（后续 macOS `CoreText`） | `HarfRust` + `Skrifa` + 固定测试字体清单 |
| **内置字典/字库体积** | **0 KB**（完全复用操作系统常驻服务与全球字库回退） | 仅在 `kpui_test` 或显式开启 `text-portable` 时编译 |
| **核心优势** | 原生级 ClearType/灰度观感、并发乐观读锁共享塑形 | 跨开发机与 Linux CI 容器 100% 比特级确定性折行 |

## 唯一事实源 `ParagraphMetrics` 与 `Ink Bounds`

框架严禁“测量算一套、绘制画一套、点击猜一套”。所有模块共享不可变排版结果，并严格区分：
- **`advance_bounds`**：供布局引擎排布相邻控件；
- **`ink_bounds`**：包含斜体悬挑与编程连字外溢的真实笔墨框，专供脏矩形（Damage）裁剪使用，根除斜体移动残影。

## 生产级中文 IME 防护

内部统一采用 UTF-8 权威偏移，跨系统输入法边界通过 `utf16_offset_to_utf8_clamped` 安全吸附高低代理对异常输入；拼音预编辑（`Preedit`）全程与 `Undo` 撤销栈隔离，仅在最终上屏提交时生成单条原子撤销事务。
