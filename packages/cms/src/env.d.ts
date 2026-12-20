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
  /** `cms.retentionDays`. */
  export const retentionDays: number
  /** `cms.rebuildHook` in a build with `cms.admin.deployment: "separate"`, else `undefined`. */
  export const rebuildHook: import("hamur/server").Secret | undefined
}

declare module "#hamur/cms/databases" {
  /** `true` when the server brings its databases to the last migration itself: under `hamur dev` and with `db.migrate: "start"`. */
  export const apply: boolean
  /** Whether a plan or `cms.tenancy` gives sites a database of their own. */
  export const isolated: boolean
  /** Where those databases are; `undefined` on a preset that opens none. */
  export const target: import("./server/databases.ts").SiteTarget | undefined
  /** The CMS's migrations in the dialect of `target`; set with it. */
  export const loadMigrations: (() => Promise<typeof import("#hamur/cms/site-migrations")>) | undefined
  /** What looks for a SQLite file and deletes it; set where the sites have one each. */
  export const loadFiles: (() => Promise<typeof import("./site-file.ts")>) | undefined
}

declare module "#hamur/cms/site-migrations" {
  export const migrations: import("@hamur/db/server").Migration[]
}

declare module "#hamur/cms/webhooks" {
  /** `@hamur/notifications/server`; `undefined` without the module. */
  export const loadNotify:
    | undefined
    | (() => Promise<{
        notify: import("./server/webhooks.ts").Notify & import("./server/review-notice.ts").NotifyReview
      }>)
}

declare module "#hamur/cms/reviews" {
  /** Whether `@hamur/notifications` has `cms:review`: the module's, which mails it, or a file of the app. */
  export const tellsReviews: boolean
}

declare module "#hamur/cms/media" {
  /** Whether the blob driver signs upload URLs of its own. */
  export const presigns: boolean
  /** Whether the build writes the site as files, the media its pages show among them. */
  export const isStatic: boolean
  /** The image endpoint, where it runs; called at a request, once its module is loaded. */
  export const images: (() => import("./server/media-url.ts").MediaImages) | undefined
}

declare module "#hamur/cms/outputs" {
  /** The page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
  export const pages: string[]
  /** The decoded paths of the files of `public/`; a directory of many is `/<dir>/**`. */
  export const publicFiles: readonly string[]
  /** `#hamur/content/llms`, under a name of its own: the published types of `@hamur/content` do not declare its module. */
  export const llms: import("./server/outputs.ts").LlmsTemplate
  /** `#hamur/content/llms-full`. */
  export const llmsFull: Readonly<Record<string, string>>
}

declare module "#hamur/cms/blocks" {
  /** The components of `components/content/` that export a `propsSchema`, by Markdown name, each with the JSON Schema of its props. */
  export const blocks: import("./server/admin/types.ts").AdminBlock[]
  /** The `propsSchema` itself of each, by Markdown name. */
  export const schemas: import("./server/props.ts").AppBlocks["schemas"]
  /** The SHA-256 of the blocks' JSON Schemas and of the files that export them, in hex. */
  export const blocksFingerprint: string
}

declare module "#hamur/cms/admin" {
  /** What the build tells the admin's answers. */
  export const admin: import("./server/admin/types.ts").AdminConfig
  /** `cms.connection`: the connection that holds the CMS tables. */
  export const connection: string
  /** `auth.redirect.login`: the app path of the app's sign-in page. */
  export const login: string
  /** Whether the app has `auth.accessTokens`. */
  export const takesTokens: boolean
  /** `cms.mixed.maxRows`: the rows one tenant may hold in a collection of files and rows. */
  export const maxRows: number
  /** `@hamur/mail/server`; `undefined` without the module. */
  export const loadMail:
    (() => Promise<{ sendMail: NonNullable<import("./server/admin/types.ts").AdminDeps["mail"]> }>) | undefined
  /** The file of `cms.users`; `undefined` without the option. */
  export const loadUsers: (() => Promise<{ default: import("./types.ts").CmsUsers }>) | undefined
  /** What reads the Markdown source of a document; `undefined` in a build whose server does not run on Bun. */
  export const markdown:
    | {
        syntax: import("./server/admin/markdown.ts").MarkdownSyntax
        load(): Promise<typeof import("./server/admin/markdown.ts")>
      }
    | undefined
  /** The Standard Schema of each collection the admin edits that has one. */
  export const schemas: Readonly<Record<string, import("hamur/server").StandardSchemaV1>>
}

declare module "#hamur/cms/locales" {
  /** `i18n.locales`, `i18n.defaultLocale` and `localePath` of `@hamur/i18n/server`; `undefined` without the module. */
  export const locales: import("./server/locales.ts").SiteLocales | undefined
}

declare module "#hamur/cms/search" {
  /** `cms.search.collections`; none on a static preset, whose build writes the indexes. */
  export const collections: readonly string[]
  /** `cms.search.maxBytes`. */
  export const maxBytes: number
  /** `accessFingerprint(hamur)` of `hamur/kit`: which paths the build's access rules protect. */
  export const accessFingerprint: string
  /** The ids of `site.tenants`. */
  export const siteTenants: readonly string[]
  /** Whether the app has `cms.tenancy`. */
  export const tenancy: boolean
}

declare module "#hamur/cms/files" {
  /** The store of `content.config.ts`, under a name of its own: the published types of `@hamur/content` do not declare its module. */
  export const store: {
    readonly collections: Readonly<
      Record<
        string,
        {
          type: "page" | "data"
          expose: boolean
          order?: [field: string, direction: "ASC" | "DESC"]
          store?: "db"
          mixed?: true
          read?: import("@hamur/content").CollectionDefinition["read"]
        }
      >
    >
    entries(grant: import("@hamur/content/db").ReadGrant): Promise<import("@hamur/content").ContentEntry[]>
  }
  /** The `markdown` options of the app a row's body is read with, and its `site.url`. */
  export const markdown: import("hamur/markdown").ParseMarkdownOptions
}

declare module "#hamur/cms/tenancy" {
  /** `app.baseURL`. */
  export const baseURL: string
  /** `app.trailingSlash`. */
  export const trailingSlash: string
  /** `cms.admin.path`. */
  export const adminPath: string
  /** `app.buildAssetsDir`. */
  export const buildAssetsDir: string
  /** The admin's path with `app.baseURL` before it. */
  export const admin: string
  /** `cms.tenancy`, or `undefined` when it is `false`. */
  export const tenancy: import("./types.ts").AdminTenancy | undefined
  /** The limits of `cms.plans`, by plan. */
  export const limits: import("./server/usage.ts").PlanLimits
  /** `cms.themes`. */
  export const themes: readonly string[]
  /** `auth.redirect.login`: the app path of the app's sign-in page. */
  export const login: string
}

interface ImportMeta {
  /** `true` under `hamur dev`. */
  readonly dev?: boolean
  /** `true` in the server bundle while the build prerenders. */
  readonly prerender?: boolean
}
