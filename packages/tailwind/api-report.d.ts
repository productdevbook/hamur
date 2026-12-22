// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/tailwind
declare module "@hamur/tailwind" {
  const _default: import("hamur/kit").HamurModule<Record<string, never>, Record<string, never>>
  export { _default as default }
}
