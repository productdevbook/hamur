import type { Secret } from "hamur/server"

export type CmsIsolation = "rows" | "database"

/** What a plan limits; a limit left out is no limit. */
export interface CmsPlan {
  entries?: number
  mediaBytes?: number
  users?: number
  locales?: number
  requests?: number
  isolation?: CmsIsolation
}

export interface CmsTenancy {
  /** A signup's first host is `<slug>.<baseDomain>`. */
  baseDomain: string
  isolation?: CmsIsolation
  /** Where `isolation: "database"` keeps a tenant's SQLite file; default `".data/tenants"`. */
  dataDir?: string
  /** Whether the base host offers signup; default `true`. */
  signup?: boolean
  /** Days between a tenant's delete and the removal of its rows and media; default `30`. */
  graceDays?: number
  /** The DNS-over-HTTPS resolver that verifies a custom domain; without it, no custom domains. */
  dnsResolver?: string
}

export interface CmsOptions {
  /** The `@hamur/db` connection that holds the CMS tables; default `"default"`. */
  connection?: string
  admin?: {
    /** Where the admin is mounted, on every tenant's own host; default `"/admin"`. */
    path?: string
    /** `"separate"`: this deployment is the admin of a site built on the static preset; default `"same"`. */
    deployment?: "same" | "separate"
  }
  /** `POST`ed by `cms:announce` on the admin deployment of a static site. */
  rebuildHook?: Secret
  /** `false`: one site, the base site, id `"base"`. */
  tenancy?: false | CmsTenancy
  mixed?: {
    /** Rows one tenant may hold in one mixed collection; default `5000`. */
    maxRows?: number
  }
  search?: {
    /** Db collections whose search index `cms:search` builds at run time; default `[]`. */
    collections?: string[]
    /** The largest index stored; default 8 MiB. */
    maxBytes?: number
  }
  /** The plans and their limits; default `{ free: {} }`. */
  plans?: Record<string, CmsPlan>
  /** Files that default-export `defineCmsExtension`. */
  extensions?: string[]
  /** Theme names a tenant may choose. */
  themes?: string[]
  /** Days a deleted entry's revisions are kept; default `30`. */
  retentionDays?: number
}

export interface ResolvedCmsOptions {
  connection: string
  admin: { path: string; deployment: "same" | "separate" }
  rebuildHook?: Secret
  tenancy: false | (Required<Omit<CmsTenancy, "dnsResolver">> & { dnsResolver?: string })
  mixed: { maxRows: number }
  search: { collections: string[]; maxBytes: number }
  plans: Record<string, CmsPlan>
  extensions: string[]
  themes: string[]
  retentionDays: number
}

/**
 * An entry of a collection made in the admin as a query returns it: the fields of its `data`, checked against the collection's schema when it
 * was saved, beside its own. The columns of publishing (status, dates, version) are not fields of it.
 */
export interface CmsEntry {
  id: string
  /** Unset for an entry without a page. */
  path?: string
  /** `""` without i18n. */
  locale?: string
  /** The Markdown AST of the entry's document. */
  body?: unknown
  [field: string]: unknown
}

/** An item of a menu, as it is stored and as `useMenu` returns it. */
export interface CmsMenuItem {
  label: string
  /** The entry the item links to, `"<collection>/<id>"`. */
  entry?: string
  /** A path of the site or a URL; `useMenu` sets it to the current path of `entry`. */
  url?: string
  children?: CmsMenuItem[]
}

export interface CmsTenant {
  id: string
  slug: string
  name: string
  plan: string
  status: "provisioning" | "active" | "suspended" | "deleting"
  /** Without the key `webhooks`, whose items hold a secret. */
  settings: Record<string, unknown>
}
