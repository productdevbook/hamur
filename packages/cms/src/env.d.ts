declare module "#hamur/cms/tag-index" {
  /** What the start reads to warn of a tag index in one process. */
  export const tagIndex: {
    /** The driver of the `cache:tags` mount (else `cache`) when it keeps its counters in one process of the bun or node preset. */
    inProcess?: string
  }
}

declare module "#hamur/cms/publish" {
  /** `cms.connection`: the connection `cms:announce` and `cms:due` write to. */
  export const connection: string
}

declare module "#hamur/cms/admin" {
  /** What the build tells the admin's answers. */
  export const admin: import("./server/admin/types.ts").AdminConfig
  /** `cms.connection`: the connection that holds the CMS tables. */
  export const connection: string
  /** `auth.redirect.login`: the app path of the app's sign-in page. */
  export const login: string
  /** The Standard Schema of each collection the admin edits that has one. */
  export const schemas: Readonly<Record<string, import("hamur/server").StandardSchemaV1>>
}

interface ImportMeta {
  /** `true` in the server bundle while the build prerenders. */
  readonly prerender?: boolean
}
