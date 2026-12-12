declare global {
  interface ImportMeta {
    /** Set by the server build's `define`: true when the server's maps are linked and Node is the target. */
    readonly sourcemaps?: boolean
  }
}

if (import.meta.sourcemaps && !process.versions.bun) process.setSourceMapsEnabled(true)

export {}
