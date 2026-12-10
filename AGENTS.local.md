# AGENTS.local

Project rules for `@miorin/dsh-sidebar-anchors`.
This file supplements [AGENTS.md](AGENTS.md); read that file first.
Where the two conflict, this file wins.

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

## Markdown

- From the workspace root, run `python3 -B tools/reflow/src md <path>` to format edited Markdown.
- Keep the generated `AGENTS.md` byte-for-byte identical to the shared template.
