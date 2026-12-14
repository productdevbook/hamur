import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5701: {
    title: "A fonts option has an invalid value",
    message: "{text}",
    cause: "A `fonts` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5702: {
    title: "A font provider cannot be reached and no cached copy exists",
    message: "[fonts] cannot reach {host} and no cached copy of {written} exists",
    cause: "A font provider cannot be reached and the font is not in the cache.",
    fix: "Check the network, or build once with the network so the font is cached.",
  },
  HAMUR_E5703: {
    title: "A font problem is an error under fonts.throwOnError",
    message: "{text}",
    cause: "`fonts.throwOnError` is on and a font problem occurred. The message gives the problem.",
    fix: "Fix the problem, or turn `fonts.throwOnError` off.",
  },
  HAMUR_W5704: {
    title: "A font problem is a warning",
    message: "{text}",
    cause: "A font problem occurred and `fonts.throwOnError` is off. The message gives the problem.",
    fix: "Fix the problem the message names.",
  },
  HAMUR_E5705: {
    title: "A stylesheet has an unterminated string",
    message: "unterminated string on line {line}",
    cause: "The font scan reads a stylesheet that has a string with no closing quote.",
    fix: "Close the string.",
  },
  HAMUR_E5706: {
    title: "getFontData names a family that is not resolved",
    message: 'fonts: "{family}" is not a resolved family ({families})',
    cause: "`getFontData` was asked for a family that `fonts.families` did not resolve.",
    fix: "Name a family of `fonts.families`.",
  },
} as const satisfies Record<string, DiagnosticRow>
