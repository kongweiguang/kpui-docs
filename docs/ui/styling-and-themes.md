<!-- @author kongweiguang -->
# 样式、渐变与阴影主题

KPUI 的样式系统由零第三方依赖的 **`kpui_style`**（享元 `StyleTable`、调色板、垂直渐变、6 档语义阴影 `Elevation` 与交互变体 `VariantSet`）以及 **`kpui_kit`**（`ThemeTokens` 与 VS Code JSONC 主题解析）共同组成。

## 1. 享元样式表 `StyleTable`

相同的 `StyleEntry` 经规范化去重后存入 `StyleTable`，每个 `Slot` 只存一个 4 字节的 `StyleId`。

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
    assert_eq!(id, same_id);
    Ok(())
}
```

> 使用 `ColorVal::token(ThemeTokenId::SURFACE)` 而非写死 RGBA 时，切换深浅主题只需要更新 `Palette` 槽位，内核自动只触发 `PAINT` 而跳过昂贵的布局重算。

## 2. `PaintStyle`：垂直渐变、圆角、边框与透明

| 构建器方法 | 参数 | 作用 |
| --- | --- | --- |
| `.with_background(color)` | `ColorVal` | 纯色背景（自动同步顶部与底部颜色） |
| `.with_vertical_gradient(top, bottom)` | `ColorVal, ColorVal` | 双色垂直线性渐变（零额外着色器开销） |
| `.with_foreground(color)` | `ColorVal` | 文字 / 前景色 |
| `.with_border_color(color)` | `ColorVal` | 边框颜色 |
| `.with_border_widths(edges)` | `Edges<Px>` | 四边边框宽度 |
| `.with_corner_radii(corners)` | `Corners<Px>` | 四角圆角半径 |
| `.with_font_size(px)` | `Px` | 逻辑字号（默认 `14.0`） |
| `.with_opacity(alpha)` | `f32` | 节点透明度（`0.0..=1.0`） |
| `.with_elevation(level)` | `Elevation` | 选择主题托管的语义阴影层级 |

## 3. 语义海拔与 9-Slice 高斯阴影缓存（`Elevation` & `ShadowSpec`）

渲染层内置 **256 KiB 9-slice 高斯阴影遮罩缓存**，通过 6 档语义海拔统一管理卡片、菜单、浮层与模态窗的层级深度：

| 等级 | 语义用途 |
| --- | --- |
| `Elevation::Flat` | 无阴影（默认平面元素） |
| `Elevation::Low` | 按钮与普通卡片的轻微抬升 |
| `Elevation::Medium` | 面板与下拉菜单 |
| `Elevation::High` | 浮动工具提示与瞬态面板 |
| `Elevation::Overlay` | 大型浮层容器 |
| `Elevation::Modal` | 模态对话框（最高层） |

```rust
use kpui::kit::Elevation;
use kpui::prelude::*;

fn main() -> Result<(), kpui::style::StyleError> {
    let mut styles = StyleTable::new();
    let card = PaintStyle::new()
        .with_vertical_gradient(
            ColorVal::token(ThemeTokenId::SURFACE),
            ColorVal::token(ThemeTokenId::BACKGROUND),
        )
        .with_border_color(ColorVal::token(ThemeTokenId::BORDER))
        .with_border_widths(Edges::all(Px(1.0)))
        .with_corner_radii(Corners::all(Px(12.0)))
        .with_elevation(Elevation::Medium)
        .with_opacity(0.98);

    let _id = styles.intern(StyleEntry::new().with_paint(card))?;
    Ok(())
}
```

## 4. 内置语义令牌 `ThemeTokens`

```rust
use kpui::prelude::*;

fn main() {
    let bg = Color::from_rgba8_unpremultiplied(10, 11, 13, 255);
    let custom = ThemeTokens::dark()
        .with_background(bg)
        .with_surface(Color::from_rgba8_unpremultiplied(17, 19, 24, 255))
        .with_accent(Color::from_rgba8_unpremultiplied(96, 165, 250, 255))
        .with_radius_md(Px(8.0));

    let palette = custom.to_palette();
    assert_eq!(custom.background(), bg);
    assert!(palette.get(ThemeTokenId::ACCENT).is_some());
}
```

常用令牌：`BACKGROUND`、`SURFACE`、`FOREGROUND`、`PRIMARY`、`BORDER`、`ACCENT`、`DANGER`、`MUTED_TOKEN`、`WARNING_TOKEN`、`SELECTION_BACKGROUND_TOKEN`。

## 5. 交互状态变体（`VariantSet`）与 VS Code JSONC 主题

悬停、按下、禁用、选中状态可通过 `VariantSet::new().with_rule(mask, paint_override)` 叠加在基础样式上，无需重跑 `emit`；也可以直接通过 `kpui_kit::parse_vscode_theme` 导入 `.jsonc` 主题文件：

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

下一步：[布局与虚拟列表](/ui/layout-and-lists/)。
