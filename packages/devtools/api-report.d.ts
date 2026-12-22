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

// @hamur/devtools/client
declare module "@hamur/devtools/client" {
  const _default: import("hamur/app").AppPlugin<{}>
  export { _default as default }
}

// @hamur/devtools/diagnostics
declare module "@hamur/devtools/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5601: {
      readonly title: "devtools.enabled is not a boolean"
      readonly message: "devtools.enabled must be a boolean (got {show})"
      readonly cause: "`devtools.enabled` turns the dev panel on or off and takes only `true` or `false`."
      readonly fix: "Use `true` or `false`."
    }
    readonly HAMUR_E5602: {
      readonly title: "devtools.shortcut is not a key combination"
      readonly message: 'devtools.shortcut must be a key combination such as "shift+alt+d", or false (got {show})'
      readonly cause: "`devtools.shortcut` is not a key combination or `false`."
      readonly fix: 'Write a combination such as `"shift+alt+d"`, or `false`.'
    }
    readonly HAMUR_E5603: {
      readonly title: "devtools.placement is not a known placement"
      readonly message: "devtools.placement must be one of {placements} (got {show})"
      readonly cause: "`devtools.placement` is not one of the placements the message lists."
      readonly fix: "Use one of them."
    }
  }
}
