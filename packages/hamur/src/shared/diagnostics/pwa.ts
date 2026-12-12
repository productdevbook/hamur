import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E6201: {
    title: "A pwa option has an invalid value",
    cause: "A `pwa` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E6202: {
    title: "A pwa icon source file does not exist",
    messages: ["<at> does not exist"],
    cause: "The source file of a pwa icon does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E6203: {
    title: "A pwa icon source is not a PNG, JPEG or WebP file",
    messages: ["<at> is not a PNG, JPEG or WebP file"],
    cause: "The source file of a pwa icon is not a PNG, JPEG or WebP image.",
    fix: "Use one of those.",
  },
  HAMUR_E6204: {
    title: "A pwa icon source is not square",
    messages: ["<at> is <size>x<size>; an app icon is square"],
    cause: "The source of a pwa icon is not square.",
    fix: "Use a square image.",
  },
  HAMUR_E6205: {
    title: "A pwa icon source is smaller than its largest size",
    messages: ["<at> is <size>x<size>; the largest size, <largest>, needs a source at least that large"],
    cause: "The source of a pwa icon is smaller than the largest icon size.",
    fix: "Use a larger image.",
  },
} as const satisfies Record<string, DiagnosticRow>
