# @miorin/dsh-sidebar-anchors

English | [中文](README.zh.md)

Shared collapsed-sidebar anchor coordination and `sidebar.footer.action` vertical-space observation
for DeepSeek Harness client plugins.

See [DESIGN.md](DESIGN.md) for scope, layout coordination rules, and invariants.

## Installation

Add this package to `devDependencies` so esbuild inlines it into your plugin's `client.js` bundle
while keeping `react` external.

```sh
pnpm add -D @miorin/dsh-sidebar-anchors
```

## Exports

- `useCollapsedAnchor(overlayRef, active, options?)`: resolves adaptive collapsed-sidebar portal targets
  across macOS/drawer `header-seat`, Windows `windows-caption`, and 56 px Web `rail` layouts
  while cooperatively ordering sibling plugins and restoring host clearance CSS variables.
- `useSidebarCollapsed(ref?)`: observes `[data-sidebar-collapsed]` on `AppFrame` without subtree churn
  and returns `false` for embedded conversations inside `[data-rightbar-col]`.
- `useBlankHeaderAnchor(active, options?)`: resolves an ordered portal span inside `[data-conversation-header-corner]`
  on blank Hero conversations while the left sidebar is collapsed, returning `null`
  on active conversations (use `conversation.session.header.utilities`) and global panels.
- `isRelevantFrameMutation` / `isRelevantBlankHeaderMutation` / `findBlankCornerInsertionTarget`:
  helpers filtering frame `MutationObserver` noise and ordering blank-header anchors.
- `observeSidebarFooterSpace(section, setClipped, options)`:
  observes remaining left-sidebar height above footer controls
  and writes a CSS custom property capping expandable list height.
