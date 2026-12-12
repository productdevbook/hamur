import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E5601: {
    title: "devtools.enabled is not a boolean",
    messages: ["devtools.enabled must be a boolean (got <show>)"],
    cause: "`devtools.enabled` turns the dev panel on or off and takes only `true` or `false`.",
    fix: "Use `true` or `false`.",
  },
  HAMUR_E5602: {
    title: "devtools.shortcut is not a key combination",
    messages: ['devtools.shortcut must be a key combination such as "shift+alt+d", or false (got <show>)'],
    cause: "`devtools.shortcut` is not a key combination or `false`.",
    fix: 'Write a combination such as `"shift+alt+d"`, or `false`.',
  },
  HAMUR_E5603: {
    title: "devtools.placement is not a known placement",
    messages: ["devtools.placement must be one of <PLACEMENTS> (got <show>)"],
    cause: "`devtools.placement` is not one of the placements the message lists.",
    fix: "Use one of them.",
  },
} as const satisfies Record<string, DiagnosticRow>
