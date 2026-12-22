# @miorin/dsh-sidebar-anchors

[English](README.md) | 中文

供 DeepSeek Harness 客户端插件复用的收起态侧栏锚点协同定位与 `sidebar.footer.action` 纵向剩余空间观测工具包。

定位、协调规则与不变量见 [DESIGN.md](DESIGN.md)。

## 安装与用法

插件将本包列为 `devDependencies`，由 esbuild 在构建时内联进 `client.js`，`react` 保持外置。

- `useCollapsedAnchor(overlayRef, active, options?)`：统一适配左侧 macOS/抽屉 `header-seat`、
  Windows `windows-caption` 与 56 px Web 窄栏 `rail`，按 `order` 协调多插件顺序并协同维护宿主留白 CSS 变量。
- `useSidebarCollapsed(ref?)`：仅观测 `AppFrame` 自身的 `data-sidebar-collapsed` 属性（无子树噪声），
  自动排除右侧栏内嵌会话（`[data-rightbar-col]`）。
- `useBlankHeaderAnchor(active, options?)`：在空白新会话页（Hero，
  无 `header.utilities`）于 `[data-conversation-header-corner]` 左侧按 `order` 排队挂载收起态锚点，
  在常规对话页与全局面板自动返回 `null`。
- `isRelevantFrameMutation` / `isRelevantBlankHeaderMutation` / `findBlankCornerInsertionTarget`：
  过滤流式对话 DOM 变更与计算空白页锚点插入顺序的纯辅助函数。
- `observeSidebarFooterSpace(section, setClipped, options)`：动态测算侧栏底栏可展开列表的可用高度并写入 CSS 自定义属性。
