import type { CollectionDefinition } from "@hamur/content"
import type { Database } from "@hamur/db"
import type { MdRoot } from "hamur/markdown"
import type { HamurEvent, StandardSchemaV1 } from "hamur/server"
import type { Answered } from "../feeds.ts"
import type { SiteExports } from "../export.ts"
import type { MediaSite } from "../media.ts"
import type { MediaAnnouncement } from "../media-writes.ts"
import type { MenuAnnouncement } from "../menus.ts"
import type { MixedFiles } from "../mixed-files.ts"
import type { AppBlocks } from "../props.ts"
import type { Announcement } from "../publish.ts"
import type { Rebuild } from "../rebuild.ts"
import type { SiteDatabases } from "../databases.ts"
import type { TellReview } from "../review-notice.ts"
import type { PlanLimits } from "../usage.ts"
import type { DnsFetch } from "../dns.ts"
import type { SiteLocales } from "../locales.ts"
import type { CmsExtensionRight } from "../../client/index.ts"
import type { AdminTenancy, CmsUsers } from "../../types.ts"

/** A collection the admin edits, and the JSON Schema its form is built from. */
export interface AdminCollection {
  name: string
  type: "page" | "data"
  schema: Record<string, unknown>
  /** Who reads its published entries; everyone when it is left out. */
  read?: CollectionDefinition["read"]
  /** Set for a collection the site made in the admin. */
  singleton?: boolean
}

/** A component the editor inserts as a block: its Markdown name and the JSON Schema of its props, `{}` when its schema has none. */
export interface AdminBlock {
  name: string
  schema: Record<string, unknown>
  /** The names the JSON Schema declares, the only props a block of it carries; `null` without a JSON Schema, when no save can check them. */
  props: string[] | null
}

/** An extension as the server and the page of the admin know it; its elements are in the bundle. */
export interface AdminExtension {
  name: string
  fields: Array<{ name: string; label: string; schema: Record<string, unknown> }>
  pages: Array<{ path: string; title: string; can: CmsExtensionRight }>
  panels: Array<{ title: string; can: CmsExtensionRight }>
}

/** What the build tells the admin: where it is mounted, its prebuilt files and the collections it edits. */
export interface AdminConfig {
  /** `cms.admin.path`, an app path. */
  path: string
  /** `app.baseURL`, which every URL the admin writes starts with. */
  baseURL: string
  /** `app.trailingSlash`, the form of a page's address the app answers without a redirect. */
  trailingSlash: "ignore" | "redirect" | "always" | "strict"
  /** The URLs of the prebuilt entry, its styles and the script of a page in the live preview; no script when `admin-dist/` was not built. */
  assets: { script?: string; live?: string; styles: string[] }
  collections: AdminCollection[]
  /** The extensions of the app and the URL of their bundle; unset without one. */
  extensions?: { script?: string; list: AdminExtension[] } | undefined
  /** `cms.themes`; unset when it lists none. */
  themes?: string[]
  /** On the admin deployment of a static site, which renders no page, so no preview link opens one. */
  separate?: boolean
}

/** What the admin's answers read of the request and the app; the door gives the app's own. */
export interface AdminDeps {
  admin: AdminConfig
  /** The Standard Schema of each collection of `content.config.ts` that has one, which a save's `data` must pass. */
  schemas: Readonly<Record<string, StandardSchemaV1>>
  /** The components that are blocks, and the `propsSchema` of each, which the props of a save must pass; none when it is not set. */
  blocks?: AppBlocks
  /** Every collection of `content.config.ts`, whose names no site can take. */
  appCollections: readonly string[]
  db(): Database
  /** The id of the signed-in user, `undefined` without a session. */
  user(event: HamurEvent): Promise<string | undefined>
  tenant(event: HamurEvent): string
  /** The databases of the sites that have one of their own; unset where no site does. */
  databases?: Pick<SiteDatabases, "isTaken" | "prepare" | "use">
  /** The request's site as an invite names and links it; no `origin` when only the request's Host tells it. */
  site(event: HamurEvent): { origin?: string; name: string }
  /** `sendMail` of `@hamur/mail`; unset without the module, when no one can be invited. */
  mail?(
    message: { to: { address: string }; from?: string; subject: string; html: string },
    options: { queue: false },
  ): Promise<unknown>
  /** The file of `cms.users`; unset without the option, when no one can be invited. */
  users?: CmsUsers
  /** `auth.redirect.login`, the app path of the app's sign-in page. */
  login: string
  /** The locales of `@hamur/i18n`; unset without the module, when no entry is linked as a translation. */
  locales?: SiteLocales | undefined
  /** How a committed write is announced; default `enqueue("cms:announce", …)`. */
  announce?(announcement: Announcement | MenuAnnouncement | MediaAnnouncement): Promise<void>
  /** The collections of a site whose search index the last run could not store; none when it is not set. */
  searchIndex?(tenant: string): Promise<Array<{ collection: string; message: string }>>
  /** The collections of files and rows, whose file entries a save writes rows over, and `cms.mixed.maxRows`. */
  mixed?: MixedFiles & { maxRows: number }
  /** The output of the request's site at a path, such as `a feed`, which no redirect hides. */
  outputAt?(event: HamurEvent, path: string): Promise<string | undefined>
  /** Whether the app answers a path itself, which no feed takes. */
  answered?: Answered
  /** Called once the feeds of a site are saved. */
  feedsSaved?(tenant: string): void
  /** `cms.rebuildHook`, for a theme that was chosen; set on the admin deployment of a static site. */
  rebuild?: Rebuild | undefined
  /** `readMarkdown` with the blocks and the Markdown options of the app; unset where the server does not run on Bun, which alone parses Markdown. */
  markdown?(markdown: string, stored: () => Promise<{ data: unknown; body: unknown } | undefined>): Promise<MdRoot>
  /** Whether the app has `@hamur/notifications`, which sends the webhooks of a site. */
  webhooks?: boolean
  /** Tells members of the reviews of an entry; unset in an app without the notification `cms:review`. */
  tellReview?: TellReview
  /** The media library's store, limits and URLs. */
  media?(): Pick<MediaSite, "store" | "limits" | "urls" | "uploadURL">
  /** The limits of the plans of `cms.plans`; no write is refused for one without them. */
  limits?: PlanLimits
  /** The archives of the sites and how one is asked for. */
  exports?: SiteExports
  /** The code the setup wizard asks for, the same on every instance; unset under `hamur dev`, which asks for none. */
  setupCode?(): Promise<string>
  /** `cms.tenancy`; unset without it, when there is no signup and no site has domains. */
  tenancy?: AdminTenancy
  /** The site of `site.tenants` or the base site with id `tenant`, for the list of the user's sites and the link to it. */
  siteOf?(
    event: HamurEvent,
    tenant: string,
  ): Promise<{ name?: string | undefined; url?: string | undefined } | undefined>
  /** The address that signs the session's user in to the admin of `tenant`, for a signup and the list of the user's sites; made on the base host only. */
  handoff?(event: HamurEvent, tenant: string): Promise<string>
  /** How `cms.tenancy.dnsResolver` is asked; default `fetch`. */
  fetch?: DnsFetch
}

export type AdminRole = "admin" | "editor" | "author" | "contributor"
