import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E5001: {
    title: "alpine.entrypoint is not a string",
    messages: ["alpine.entrypoint must be a string (got <show>)"],
    cause: "`alpine.entrypoint` is set to something that is not a string.",
    fix: "Set it to the path of a file, or remove it.",
  },
  HAMUR_E5002: {
    title: "alpine.entrypoint names a file that does not exist",
    messages: ["alpine.entrypoint <show> does not exist"],
    cause:
      "`@hamur/alpine` imports the file of `alpine.entrypoint` in the client when the app mounts, and no file is at that path.",
    fix: "Fix the path, or create the file.",
  },
} as const satisfies Record<string, DiagnosticRow>
