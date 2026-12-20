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
  /** The path of the file that default-exports `CmsUsers`, such as `"server/cms-users.ts"`; without it nobody can be invited. */
  users?: string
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
  /** The app's files that default-export `defineCmsExtension`, such as `"./cms/color.ts"`. */
  extensions?: string[]
  /** The names of the themes a site may choose, which `useTenant(event).settings.theme` gives the app's layouts. */
  themes?: string[]
  /** Days a deleted entry's revisions are kept; default `30`. */
  retentionDays?: number
}

export interface ResolvedCmsOptions {
  connection: string
  admin: { path: string; deployment: "same" | "separate" }
  users?: string
  rebuildHook?: Secret
  tenancy: false | (Required<Omit<CmsTenancy, "dnsResolver">> & { dnsResolver?: string })
  mixed: { maxRows: number }
  search: { collections: string[]; maxBytes: number }
  plans: Record<string, CmsPlan>
  extensions: string[]
  themes: string[]
  retentionDays: number
}

/** What the admin reads of `cms.tenancy` at run time. */
export interface AdminTenancy {
  baseDomain: string
  /** Whether the base host offers signup. */
  signup: boolean
  /** The first plan of `cms.plans`, the one of a new site; `free` when there is none. */
  plan: string
  /** The isolation of each plan of `cms.plans`, `free` alone when there is none. */
  plans: Record<string, CmsIsolation>
  /** Where a new site's rows are: the isolation of its plan, else `cms.tenancy.isolation`. */
  isolation: CmsIsolation
  /** Days between a site's delete and the removal of its rows and media. */
  graceDays: number
  dnsResolver?: string
}

/** A user of the app, as the file of `cms.users` gives it. */
export interface CmsUser {
  id: string
  name?: string
  email?: string
  /** Whether the app has made sure that the email is the user's: a mailed link or code, or a provider that says so. */
  emailVerified?: boolean
  /** The platform role: on the base host the user manages the sites at `<admin.path>/platform`. It is no right on a site. */
  platform?: boolean
}

/** The default export of the file of `cms.users`: the users with `ids`; one it leaves out has no email. */
export type CmsUsers = (ids: readonly string[]) => Promise<Iterable<CmsUser>> | Iterable<CmsUser>

/**
 * An entry of a collection made in the admin as a query returns it: the fields of its `data`, checked against the collection's schema when it
 * was saved, beside its own. The columns of publishing (status, dates, version) are not fields of it.
 */
export interface CmsEntry {
  id: string
  collection: string
  /** Unset for an entry without a page. */
  path?: string
  /** `""` without i18n. */
  locale?: string
  /** The Markdown AST of the entry's document. */
  body?: unknown
  [field: string]: unknown
}

/** A file of the media library as `useMedia` gives it to a page. */
export interface CmsMedia {
  /** Where the file is, for `<img src>`, `Img`, `<video src>` or a link; another one after a replace. */
  url: string
  /** The alternative text of the library, `""` without one. */
  alt: string
  /** The size in pixels, of an image whose size is known. */
  width?: number
  height?: number
  /** The media type, such as `"image/jpeg"`. */
  type: string
  /** The focal point as a CSS `object-position`, such as `"30% 70%"`; `"50% 50%"` without one. */
  position: string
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
  /** Without the keys `webhooks`, whose items hold a secret, and `formsTo`, an address. */
  settings: Record<string, unknown>
}

declare module "hamur" {
  interface HamurHooks {
    /** A module adds the absolute path of each of its files that default-export `defineCmsExtension`. */
    "cms:extensions": (files: string[]) => void | Promise<void>
  }
}
