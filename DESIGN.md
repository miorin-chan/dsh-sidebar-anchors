# dsh-sidebar-anchors 设计

本文记录 `@miorin/dsh-sidebar-anchors` 的定位、协调约定与不变量。

## 动机

DSH `0.2.3-alpha.4` 尚未开放收起态侧栏顶栏按钮列表槽，
也没有为 `sidebar.footer.action` 折叠列表提供内置的剩余高度测算工具。
工作区中 `dsh-acp-agents`、`dsh-collapsed-sidebar-status` 与 `dsh-background-jobs-sidebar` 原本各自维护独
立的 `MutationObserver` DOM 锚点定位器与侧栏底栏空间观测器，并在源码中硬编码彼此的 DOM 属性以排布先后顺序。

将这两类宿主 DOM 适配收敛到单一构建期内联包后：

- 所有依赖宿主私有侧栏 DOM 标记（`[data-shell-leading]`、`html[data-windows-titlebar]`、
  `[data-sidebar-scrollport]`、`--dsh-frame-leading-clearance`、`--dsh-windows-menu-start`）的代码只有一处维护入口；
- 多个收起态插件通过统一的 `data-dsh-collapsed-anchor-order` 数值顺序自动排队并协同恢复标题栏留白变量，不再互相覆盖。

## 定位与边界

| 提供 | 不提供 |
| --- | --- |
| `useCollapsedAnchor` 与 `isRelevantFrameMutation`（支持左侧 `header-seat` / `windows-caption` / `rail` 三形态及多插件按 `order` 排队） | 具体按钮、气泡、胶囊的 React 渲染与样式 |
| `useSidebarCollapsed`、`useBlankHeaderAnchor`、`findBlankCornerInsertionTarget` 与 `isRelevantBlankHeaderMutation`（供右侧标题栏公开槽位感知左侧栏折叠态，并在空白新会话页 `[data-conversation-header-corner]` 按 `order` 排队且避开右侧栏内嵌会话与全局面板） | 弹窗/浮窗状态管理与业务数据统计 |
| `observeSidebarFooterSpace`（自适应测算 `sidebar.footer.action` 折叠区可用纵向高度并写入 CSS 自定义属性） | 侧栏列表自身的折叠动画、快捷键与业务状态 |

## 分发：构建期内联

消费者插件将本包列为 `devDependencies`，由 esbuild 构建时内联进各自 `client.js`，
`react` 保持外置（`peerDependencies`），产物零运行时依赖且 `.d.ts` 不泄漏 `@deepseek-ai/*` 或 `node:*` 声明。
工作区联调期间可使用 `link:`，公开发布前须改钉为已发布的 npm 版本。

## 成功标准

| 场景 | 可观察结果 |
| --- | --- |
| 多插件共驻收起态顶栏与窄栏 | 不同 `order` 的插件在 `header-seat`、`windows-caption` 与 `rail` 中按既定顺序排列；任一插件卸载时若仍有同辈锚点存在则按剩余锚点重算留白，否则恢复宿主原始 CSS 变量。 |
| 过滤会话流噪声 | 聊天流或排除子树内的 DOM 变更不触发同步布局测算；侧栏折叠状态与标题栏属性变更及时触发重算。 |
| 侧栏底栏空间自适应 | 根据左侧栏剩余高度动态写入 `limitProperty`，低于单行标签阈值时上报 `clipped: true` 并在卸载时清理属性与观察器。 |
| 零宿主类型泄漏 | 编译产物与 `.d.ts` 不含 `@deepseek-ai/*` 与 Node 环境类型依赖。 |
