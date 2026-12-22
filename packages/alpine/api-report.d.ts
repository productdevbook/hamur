// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/alpine
declare module "@hamur/alpine" {
  export interface AlpineOptions {
    entrypoint?: string
  }
  const _default: import("hamur/kit").HamurModule<AlpineOptions, AlpineOptions>
  export { _default as default }
}

// @hamur/alpine/client
declare module "@hamur/alpine/client" {
  const _default: import("hamur/app").AppPlugin<{}>
  export { _default as default }
}

// @hamur/alpine/diagnostics
declare module "@hamur/alpine/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5001: {
      readonly title: "alpine.entrypoint is not a string"
      readonly message: "alpine.entrypoint must be a string (got {show})"
      readonly cause: "`alpine.entrypoint` is set to something that is not a string."
      readonly fix: "Set it to the path of a file, or remove it."
    }
    readonly HAMUR_E5002: {
      readonly title: "alpine.entrypoint names a file that does not exist"
      readonly message: "alpine.entrypoint {show} does not exist"
      readonly cause: "`@hamur/alpine` imports the file of `alpine.entrypoint` in the client when the app mounts, and no file is at that path."
      readonly fix: "Fix the path, or create the file."
    }
  }
}
