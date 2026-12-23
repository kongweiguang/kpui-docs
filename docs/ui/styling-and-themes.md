<!-- @author kongweiguang -->
# 样式与主题系统

KPUI 的样式系统由两层组成，既保证了极小的内存开销，又能做到 O(1) 实时切换深浅主题和导入 VS Code 主题：

- **`kpui_style`（共享享元样式层）**：零第三方依赖，包含 `StyleTable`、`Palette`、`ColorVal`、`LayoutStyle`、`PaintStyle` 与 `VariantSet`；
- **`kpui_kit`（桌面语义主题）**：提供开箱即用的 `ThemeTokens::dark()` / `light()` 以及 `parse_vscode_theme` JSONC 解析器。

## 1. 享元样式表 `StyleTable`

上千个按钮和列表行不需要各自存一份几百字节的样式结构体。KPUI 把相同的样式规范化去重后存入 `StyleTable`，每个 `Slot` 只保存一个 4 字节的 `StyleId`。

```rust
use kpui::prelude::*;

fn main() -> Result<(), kpui::style::StyleError> {
    let mut styles = StyleTable::new();
    let palette = ThemeTokens::dark().to_palette();

    let surface_bg = ColorVal::token(ThemeTokenId::SURFACE);
    let resolved = surface_bg.resolve(&palette)?;

    assert!(resolved.alpha() > 0);
    assert_eq!(styles.len(), 1); // Includes StyleId::DEFAULT
    let entry = StyleEntry::new();
    let id = styles.intern(entry.clone())?;
    let same_id = styles.intern(entry)?;
    assert_eq!(id, same_id); // Identical styles deduplicate to the same StyleId
    Ok(())
}
```

### 为什么把颜色写成 `ColorVal::token(...)`？

如果直接写死 RGBA 色值，切换深浅主题就要重跑整棵树；而写成 `ColorVal::token(ThemeTokenId::SURFACE)` 时，切换调色板只需要更新 `Palette` 中的对应槽位，内核会根据样式差异自动计算最小 `DirtyFlags`——纯颜色变化只触发 `PAINT`，不会误触发昂贵的布局重算！

## 2. 内置语义令牌 `ThemeTokens`

`ThemeTokens` 提供了完整的桌面应用色彩与圆角配置，采用链式 `with_*` 构建器：

```rust
use kpui::prelude::*;

fn main() {
    let custom = ThemeTokens::dark()
        .with_background(Color::from_rgba8_unpremultiplied(10, 11, 13, 255))
        .with_surface(Color::from_rgba8_unpremultiplied(17, 19, 24, 255))
        .with_accent(Color::from_rgba8_unpremultiplied(96, 165, 250, 255))
        .with_radius_md(Px(8.0));

    let palette = custom.to_palette();
    assert_eq!(
        custom.background(),
        Color::from_rgba8_unpremultiplied(10, 11, 13, 255)
    );
    assert!(palette.get(ThemeTokenId::ACCENT).is_some());
}
```

常用令牌：`BACKGROUND`、`SURFACE`、`FOREGROUND`、`PRIMARY`、`BORDER`、`ACCENT`、`DANGER`、`MUTED_TOKEN`、`WARNING_TOKEN`、`SELECTION_BACKGROUND_TOKEN`。

## 3. 交互状态变体（`VariantSet`）

悬停、按下、禁用、选中等交互外观通过 `VariantSet` 的 `PaintOverride` 叠加在基础样式上，无需为了一个 hover 效果把整块子树重新 `emit`。切换状态时，`StyleTable::classify_state_transition` 会精确判定需要触发 `PAINT` 还是 `MEASURE`。

## 4. 导入 VS Code JSONC 主题

`kpui_kit::parse_vscode_theme` 可以直接读取 VS Code 的 `.json` / `.jsonc` 主题文件（支持注释、尾逗号和语法高亮 Scope 槽位映射），并返回带结构化告警的 `ThemeLoadReport`：

```rust
use kpui::kit::parse_vscode_theme;

fn main() {
    let jsonc = r##"{
        // Demo dark theme
        "name": "KPUI Slate",
        "type": "dark",
        "colors": {
            "editor.background": "#0a0b0d",
            "editor.foreground": "#e5e7eb",
            "focusBorder": "#60a5fa",
        },
        "tokenColors": []
    }"##;
    if let Ok(report) = parse_vscode_theme(jsonc) {
        let _palette = report.to_palette();
        assert!(report.warnings().is_empty());
    }
}
```

> 所有色彩在跨层接口中保持私有字段 + `with_*` + C-Getter 设计，方便后续版本平滑新增令牌而不破坏旧代码。

下一步：[布局与虚拟列表](/ui/layout-and-lists/)。
