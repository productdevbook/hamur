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

declare module "#hamur/cms/outputs" {
  /** The page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
  export const pages: string[]
}

declare module "#hamur/cms/tenancy" {
  /** `app.baseURL`. */
  export const baseURL: string
  /** `cms.admin.path`. */
  export const adminPath: string
  /** The admin's path with `app.baseURL` before it. */
  export const admin: string
}

interface ImportMeta {
  /** `true` under `hamur dev`. */
  readonly dev?: boolean
  /** `true` in the server bundle while the build prerenders. */
  readonly prerender?: boolean
}
