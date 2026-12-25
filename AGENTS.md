# Agent Guidelines

Package-specific rules for `@miorin/dsh-sidebar-anchors`, supplementing the enclosing workspace `AGENTS.md`,
`AGENTS.local.md`, and `packages/AGENTS.md`.

## Scope

- This package is a build-time client library for DeepSeek Harness sidebar layout coordination, not a DSH plugin.
  Keep it within the scope and invariants recorded in [DESIGN.md](DESIGN.md).
- Isolate all host DOM marker assumptions (`[data-shell-leading]`, `[data-windows-titlebar]`,
  `[data-sidebar-scrollport]`, `--dsh-frame-leading-clearance`, `--dsh-windows-menu-start`) inside this single package
  so DSH layout upgrades only require updating one home.

## Project documentation

- `README.md` is for consumers and prefers English; `README.zh.md` is its Chinese version.
- [DESIGN.md](DESIGN.md) is the product design entry point in Chinese.
- `CHANGELOG.md` records changes for each release.

## Implementation

- Use TypeScript and keep `react` external (`peerDependencies`); never bundle `react` or depend on `@deepseek-ai/*`.
- Published type declarations must not leak `@deepseek-ai/*` or Node ambient declarations to consumers.
