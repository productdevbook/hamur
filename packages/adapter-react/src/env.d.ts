interface ImportMeta {
  readonly dev?: boolean
  /** Defined by the core in an app of this adapter; `strictMode` is `false` in a build. */
  readonly react?: { strictMode: boolean; identifierPrefix?: string }
}
