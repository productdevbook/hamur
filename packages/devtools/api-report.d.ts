// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/devtools
declare module "@hamur/devtools" {
  export interface DevtoolsOptions {
    enabled?: boolean
    shortcut?: string | false
    placement?: Placement
  }
  const PLACEMENTS: readonly ["bottom-center", "bottom-left", "bottom-right", "top-center", "top-left", "top-right"]
  type Placement = (typeof PLACEMENTS)[number]
  const _default: import("hamur/kit").HamurModule<DevtoolsOptions, DevtoolsOptions>
  export { _default as default }
}
