# Changelog

All notable changes to `@miorin/dsh-sidebar-anchors` will be documented in this file.

## 0.1.1 — 2026-12-21

- Added right-side collapsed header anchor helpers (`useSidebarCollapsed`, `useBlankHeaderAnchor`,
  `findBlankCornerInsertionTarget`, `isRelevantBlankHeaderMutation`) with `ownerDocument` observer resolution
  and non-DOM guards.

## 0.1.0 — 2026-12-10

- Initial shared collapsed-sidebar anchor coordinator (`useCollapsedAnchor`, `isRelevantFrameMutation`)
  and footer vertical-space observer (`observeSidebarFooterSpace`) extracted from `dsh-acp-agents`,
  `dsh-collapsed-sidebar-status`, and `dsh-background-jobs-sidebar`.
