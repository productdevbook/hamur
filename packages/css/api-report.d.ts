// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/css
declare module "@hamur/css" {
  export interface CssCompilers {
    sass?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    less?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    stylus?: {
      additionalData?: StyleData
      loadPaths?: string[]
    }
    postcss?:
      | boolean
      | {
          config?: string
          plugins?: unknown[]
        }
  }
  export type StyleData = string | ((source: string, file: string) => string | Promise<string>)
  const _default: import("hamur/kit").HamurModule<CssCompilers, CssCompilers>
  export { _default as default }
}
