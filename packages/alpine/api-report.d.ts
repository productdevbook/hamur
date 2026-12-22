// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/alpine
declare module "@hamur/alpine" {
  export interface AlpineOptions {
    entrypoint?: string
  }
  const _default: import("hamur/kit").HamurModule<AlpineOptions, AlpineOptions>
  export { _default as default }
}
