# @miorin/dsh-sidebar-anchors

[English](README.md) | 中文

供 DeepSeek Harness 客户端插件复用的收起态侧栏锚点协同定位与 `sidebar.footer.action` 纵向剩余空间观测工具包。

定位、协调规则与不变量见 [DESIGN.md](DESIGN.md)。

## 安装与用法

插件将本包列为 `devDependencies`，由 esbuild 在构建时内联进 `client.js`，`react` 保持外置。

- `useCollapsedAnchor(overlayRef, active, options?)`：统一适配 macOS/抽屉 `header-seat`、
  Windows `windows-caption` 与 56 px Web 窄栏 `rail`，按 `order` 协调多插件顺序并协同维护宿主留白 CSS 变量。
- `isRelevantFrameMutation`：过滤流式对话 DOM 变更，避免无意义的布局回流。
- `observeSidebarFooterSpace(section, setClipped, options)`：动态测算侧栏底栏折叠列表可用高度并写入 CSS 自定义属性。
