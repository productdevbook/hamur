// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/cms
declare module "@hamur/cms" {
  export interface CmsEntry {
    id: string
    collection: string
    path?: string
    locale?: string
    body?: unknown
    [field: string]: unknown
  }
  export interface CmsEntryEvent {
    tenant: string
    collection: string
    id: string
    version: number
    path: string | null
    previousPaths: string[]
  }
  type CmsIsolation = "rows" | "database"
  export interface CmsMedia {
    url: string
    alt: string
    width?: number
    height?: number
    type: string
    position: string
  }
  export interface CmsMenuItem {
    label: string
    entry?: string
    url?: string
    children?: CmsMenuItem[]
  }
  export interface CmsOptions {
    connection?: string
    admin?: {
      path?: string
      deployment?: "same" | "separate"
    }
    users?: string
    rebuildHook?: Secret
    tenancy?: false | CmsTenancy
    mixed?: {
      maxRows?: number
    }
    search?: {
      collections?: string[]
      maxBytes?: number
    }
    plans?: Record<string, CmsPlan>
    extensions?: string[]
    themes?: string[]
    retentionDays?: number
  }
  interface CmsPlan {
    entries?: number
    mediaBytes?: number
    users?: number
    locales?: number
    requests?: number
    isolation?: CmsIsolation
  }
  interface CmsTenancy {
    baseDomain: string
    isolation?: CmsIsolation
    dataDir?: string
    signup?: boolean
    graceDays?: number
    dnsResolver?: string
  }
  export interface CmsTenant {
    id: string
    slug: string
    name: string
    plan: string
    status: "provisioning" | "active" | "suspended" | "deleting"
    settings: Record<string, unknown>
  }
  export interface CmsUsageEvent {
    tenant: string
    metric: string
    value: number
    limit: number
  }
  const _default: import("hamur/kit").HamurModule<CmsOptions, CmsOptions>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "cms:extensions": (files: string[]) => void | Promise<void>
  }
}

// @hamur/cms/server
declare module "@hamur/cms/server" {
  export interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  export interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export interface CmsEntryInput {
    path?: string | null
    data?: Record<string, unknown>
    body?: unknown
  }
  export interface CmsEntryWriter {
    create(
      entry: CmsEntryInput & {
        id?: string
        locale?: string
        translationOf?: string
        data: Record<string, unknown>
      },
    ): Promise<{
      id: string
      version: number
    }>
    update(
      id: string,
      change: CmsEntryInput & {
        version: number
      },
    ): Promise<{
      version: number
    }>
    publish(
      id: string,
      options: {
        version: number
        at?: Date | string
        until?: Date | string | null
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    unpublish(
      id: string,
      options: {
        version: number
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    schedule(
      id: string,
      options: {
        version: number
        at?: Date | string
        until?: Date | string | null
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
    review(
      id: string,
      options:
        | {
            version: number
            review: "requested"
          }
        | {
            version: number
            review: "changes"
            note: string
          },
    ): Promise<{
      version: number
      review: EntryReview
    }>
    delete(
      id: string,
      options: {
        version: number
        purge?: false
      },
    ): Promise<{
      version: number
    }>
    delete(
      id: string,
      options: {
        version: number
        purge: true
      },
    ): Promise<void>
    restore(
      id: string,
      options: {
        version: number
      },
    ): Promise<{
      version: number
      status: EntryStatus
    }>
  }
  interface CmsMedia {
    url: string
    alt: string
    width?: number
    height?: number
    type: string
    position: string
  }
  interface CmsMenuItem {
    label: string
    entry?: string
    url?: string
    children?: CmsMenuItem[]
  }
  interface CmsTenant {
    id: string
    slug: string
    name: string
    plan: string
    status: "provisioning" | "active" | "suspended" | "deleting"
    settings: Record<string, unknown>
  }
  export interface CmsUser {
    id: string
    name?: string
    email?: string
    emailVerified?: boolean
    platform?: boolean
  }
  export type CmsUsers = (ids: readonly string[]) => Promise<Iterable<CmsUser>> | Iterable<CmsUser>
  export type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  export interface CommentsQuery {
    limit?: number
    cursor?: string | null | undefined
  }
  type EntryReview = "requested" | "changes"
  type EntryStatus = "draft" | "scheduled" | "published" | "archived"
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
  export function cmsEntry(event: HamurEvent, collection: string): CmsEntryWriter
  export function handoffURL(event: HamurEvent, tenant: string): Promise<string>
  export function useComments(
    event: HamurEvent,
    entry: {
      collection: string
      id: string
    },
    options?: CommentsQuery,
  ): Promise<CmsCommentList>
  export function useMedia(event: HamurEvent, id: string | null | undefined): Promise<CmsMedia | null>
  export function useMenu(event: HamurEvent, name: string): Promise<CmsMenuItem[]>
  export function useTenant(
    event: HamurEvent,
  ): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined>
}

// @hamur/cms/client
declare module "@hamur/cms/client" {
  export interface CmsAdminContext {
    readonly base: string
    readonly timeZone: string | undefined
    open(path: string): void
  }
  export type CmsElementLoader<E extends HTMLElement> = () => Promise<{
    default: new () => E
  }>
  export interface CmsExtension {
    name: string
    fields?: Record<string, CmsFieldType>
    pages?: CmsExtensionPage[]
    panels?: CmsExtensionPanel[]
  }
  export interface CmsExtensionPage {
    path: string
    title: string
    can?: CmsExtensionRight
    element: CmsElementLoader<CmsPageElement>
  }
  export interface CmsExtensionPanel {
    title: string
    can?: CmsExtensionRight
    element: CmsElementLoader<CmsPageElement>
  }
  export type CmsExtensionRight =
    "Cms::read" | "Cms::media" | "Cms::menus" | "Cms::redirects" | "Cms::collections" | "Cms::users" | "Cms::settings"
  export interface CmsFieldElement<T = unknown> extends HTMLElement {
    value: T | undefined
    field?: CmsFieldInfo | undefined
  }
  export interface CmsFieldInfo {
    label: string
    required: boolean
    schema: Record<string, unknown>
  }
  export interface CmsFieldType {
    label: string
    schema?: Record<string, unknown>
    element: CmsElementLoader<CmsFieldElement<any>>
  }
  export interface CmsPageElement extends HTMLElement {
    admin?: CmsAdminContext | undefined
  }
  export const defineCmsExtension: (extension: CmsExtension) => CmsExtension
}

// @hamur/cms/cli
declare module "@hamur/cms/cli" {
  export interface CmsCommand extends ExportCommand, ImportCommand {
    command: "init" | "migrate" | "pull" | "export" | "import"
    allTenants?: boolean
  }
  interface ExportCommand {
    to?: string
    site?: string
    token?: string
    out(line: string): void
  }
  interface ImportCommand {
    format?: string
    file?: string
    to?: string
    token?: string
    collection?: string
    map?: string[]
    path?: string[]
    dryRun?: boolean
    out(line: string): void
  }
  export function runCmsCommand(args: CmsCommand, hamur: HamurContext): Promise<number>
}

// @hamur/cms/diagnostics
declare module "@hamur/cms/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E7101: {
      readonly title: "A cms option does not exist"
      readonly message: "cms.{key} is not an option"
      readonly cause: "A `cms` option names a key the module does not have."
      readonly fix: "Remove it, or use a key of the options of `cms()`."
    }
    readonly HAMUR_E7102: {
      readonly title: "cms.connection names a connection db does not set"
      readonly message: 'cms.connection "{name}" is not a connection of db.connections'
      readonly cause: "`cms.connection` is not a connection in `db.connections`."
      readonly fix: "Set `cms.connection` to a connection of `db.connections`, or add the connection."
    }
    readonly HAMUR_E7103: {
      readonly title: "cms.admin.path is not a path"
      readonly message: 'cms.admin.path must start with "/" and not end with "/" (got {shown})'
      readonly cause: "`cms.admin.path` does not start with `/`, or ends with `/`."
      readonly fix: 'Write it as `"/admin"`.'
    }
    readonly HAMUR_E7104: {
      readonly title: "cms.admin.deployment is neither same nor separate"
      readonly message: 'cms.admin.deployment must be "same" or "separate" (got {shown})'
      readonly cause: '`cms.admin.deployment` is not `"same"` or `"separate"`.'
      readonly fix: "Use one of the two."
    }
    readonly HAMUR_E7105: {
      readonly title: "cms.rebuildHook is not an https URL"
      readonly message: "cms.rebuildHook must be an https URL (got {shown})"
      readonly cause: '`cms.rebuildHook` is not an `https:` URL or `env("NAME")`.'
      readonly fix: 'Give an `https:` URL, or read it with `env("NAME")`.'
    }
    readonly HAMUR_E7106: {
      readonly title: "cms.rebuildHook is set on the same deployment"
      readonly message: 'cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site'
      readonly cause: '`cms.rebuildHook` is set and `cms.admin.deployment` is `"same"`.'
      readonly fix: 'Set `cms.admin.deployment` to `"separate"` on the admin deployment, or remove the hook.'
    }
    readonly HAMUR_E7107: {
      readonly title: "cms.tenancy.baseDomain is not a host name"
      readonly message: "cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got {shown})"
      readonly cause: "`cms.tenancy.baseDomain` is missing, or is not a lower-case host name."
      readonly fix: 'Write the domain a tenant\'s address is made under, such as `"sites.example.com"`.'
    }
    readonly HAMUR_E7108: {
      readonly title: "A cms isolation is neither rows nor database"
      readonly message: '{subject} must be "rows" or "database" (got {shown})'
      readonly cause: '`cms.tenancy.isolation` or the `isolation` of a plan is not `"rows"` or `"database"`.'
      readonly fix: "Use one of the two."
    }
    readonly HAMUR_E7109: {
      readonly title: "A cms limit is not a positive integer"
      readonly message: "{subject} must be a positive integer (got {shown})"
      readonly cause: "A numeric `cms` option, or a limit of a plan, is not a positive integer."
      readonly fix: "Give a whole number above 0."
    }
    readonly HAMUR_E7110: {
      readonly title: "cms.search.collections names a collection without store db"
      readonly message: 'cms.search.collections[{index}] {name} is not a collection with store: "db"'
      readonly cause: 'An entry of `cms.search.collections` is not a collection defined with `store: "db"`.'
      readonly fix: 'Name a collection with `store: "db"`, or remove the entry.'
    }
    readonly HAMUR_E7111: {
      readonly title: "cms.plans names no plan"
      readonly message: "cms.plans must name at least one plan"
      readonly cause: "`cms.plans` is an empty object."
      readonly fix: "Name a plan, such as `{ free: {} }`, or leave `plans` out."
    }
    readonly HAMUR_E7112: {
      readonly title: "A cms option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `cms` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E7113: {
      readonly title: "@hamur/cms needs a module that is not in use"
      readonly message: "@hamur/cms needs @hamur/{name} in use; add {name}() to use"
      readonly cause: "`cms()` is in `use`, and one of `content()`, `db()`, `auth()` or `blob()` is not."
      readonly fix: "Add the module to `use`."
    }
    readonly HAMUR_E7114: {
      readonly title: "hamur cms runs in an app without cms() in use"
      readonly message: "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use"
      readonly cause: "`hamur cms` is run, and `@hamur/cms` is not in the app's `use`."
      readonly fix: "Install `@hamur/cms` and add `cms()` to `use`."
    }
    readonly HAMUR_E7115: {
      readonly title: "App SQL names a CMS table"
      readonly message: "{file}: SQL names the CMS table {table}; read CMS content with queryCollection, which scopes it to the request's tenant"
      readonly cause: "A tagged template of a `server` file, outside `@hamur/cms`, names a table that starts with `cms_`. The prefix is the CMS's: SQL written by hand has no tenant scope, so it could read or change another tenant's rows."
      readonly fix: "Read CMS content with `queryCollection`, which scopes it to the request's tenant. Rename a table of your own that starts with `cms_`."
    }
    readonly HAMUR_E7116: {
      readonly title: "@hamur/cms needs a tag index shared by every instance"
      readonly message: '@hamur/cms needs storage "cache:tags" shared by every instance, with an atomic increment; mount it on redis, planetscale or dbStorage (got {driver})'
      readonly cause: "`@hamur/cms` is in use on a preset whose instances share no memory (vercel, netlify or cloudflare), and the `cache:tags` storage mount (else `cache`) is not on a driver whose `increment` is atomic across instances. A publish on one instance would not drop the cached pages of the others."
      readonly fix: 'Mount `storage["cache:tags"]` on `redis`, `planetscale` or `dbStorage(...)` from `@hamur/db/storage`. The entries in `cache:pages` and `cache` may stay per instance.'
    }
    readonly HAMUR_W7117: {
      readonly title: "The tag index of @hamur/cms is in one process"
      readonly message: '@hamur/cms: storage "cache:tags" is {driver}; a publish drops the cached pages of this process only'
      readonly cause: "`@hamur/cms` runs on the bun or node preset, and the `cache:tags` storage mount (else `cache`) is `memory`, and `server.pubsub` is off. A publish in this process drops its own cached pages, and no other process sees it."
      readonly fix: 'Run one process, set `server.pubsub`, or mount `storage["cache:tags"]` on `redis`, `planetscale` or `dbStorage(...)` from `@hamur/db/storage`.'
    }
    readonly HAMUR_E7118: {
      readonly title: "An isr rule on vercel with @hamur/cms"
      readonly message: "routeRules[{pattern}] sets isr, which the vercel preset keeps in its CDN by path and @hamur/cms cannot purge; use swr or cache"
      readonly cause: "A route rule sets `isr` on the vercel preset, in an app without tenants. Vercel keeps ISR pages by path and `cache.allowQuery`, ignores `Vary` and reads no tag, so a publish cannot drop them."
      readonly fix: "Use `swr` or `cache` in the rule."
    }
    readonly HAMUR_E7119: {
      readonly title: "An isr rule on netlify with tenants and @hamur/cms"
      readonly cause: "A route rule set `isr` on the netlify preset while the app had tenants. The core refuses `isr` with tenants now, for every app, on vercel and netlify."
      readonly fix: "Use `swr` or `cache` in the rule."
      readonly retired: true
    }
    readonly HAMUR_W7120: {
      readonly title: "The admin of @hamur/cms is not built"
      readonly message: "@hamur/cms: admin-dist/manifest.json is missing, so the admin's pages have no script; bun scripts/build-admin.ts builds it"
      readonly cause: "`@hamur/cms` runs from its repository, where `admin-dist/` is not committed, and `scripts/build-admin.ts` has not run. A released `@hamur/cms` always holds it."
      readonly fix: "Run `bun scripts/build-admin.ts` in the repository, then build or start the app again."
    }
    readonly HAMUR_E7121: {
      readonly title: "cms.search.collections names a data collection"
      readonly message: "cms.search.collections[{index}] {name} is not a page collection; only pages have sections"
      readonly cause: 'An entry of `cms.search.collections` is a collection of `type: "data"`, whose entries have no page.'
      readonly fix: "Remove the entry, or make the collection a page collection."
    }
    readonly HAMUR_E7122: {
      readonly title: "cms.search.collections names a collection with expose false"
      readonly message: "cms.search.collections[{index}] {name} is not exposed to the client (expose: false); the search index is served to the browser"
      readonly cause: "An entry of `cms.search.collections` is a collection with `expose: false`, and the index is a public file."
      readonly fix: "Remove the entry, or remove `expose: false` from the collection."
    }
    readonly HAMUR_E7123: {
      readonly title: "useSearchCollection on a page without a search index"
      readonly message: "useSearchCollection({name}): this page names no search index; a prerendered page has none, and neither has a page whose index could not be read (see the server log)"
      readonly cause: "The server writes the hash of each site's search index into the payload of a page it renders for a request. A prerendered page is one file for every site and time, so it has no hash."
      readonly fix: "Render the page on request, with `swr` or `cache` in its route rule instead of `prerender`. When the page is rendered on request, read the server's log: the data storage did not answer."
    }
    readonly HAMUR_E7124: {
      readonly title: "hamur cms pull runs in an app with tenants"
      readonly message: "hamur cms pull needs cms.tenancy: false; with tenants the collections made in the admin belong to each site"
      readonly cause: "`hamur cms pull` writes one type per collection made in the admin, and `cms.tenancy` is set. Two sites may each have a collection of one name with other fields, so no one type holds for both."
      readonly fix: "Read the entries as `CmsEntry`, the type `queryCollection(event, name)` gives them without the command."
    }
    readonly HAMUR_E7125: {
      readonly title: "The file of cms.users is missing"
      readonly message: "Cannot find cms.users {file}"
      readonly cause: "`cms.users` names a file that does not exist under the app's root."
      readonly fix: 'Set `cms.users` to the path of the file that default-exports `CmsUsers`, such as `"server/cms-users.ts"`.'
    }
    readonly HAMUR_E7126: {
      readonly title: "A static build whose admin has no server"
      readonly message: '@hamur/cms on the static preset needs cms.admin.deployment "separate" and a server deployment of the same app for the admin'
      readonly cause: 'The app is built on a static preset, whose output is files, and `cms.admin.deployment` is `"same"`. The admin needs a server to write with, so this site could never be edited.'
      readonly fix: 'Set `cms.admin.deployment` to `"separate"` and deploy the same app a second time on a server preset with the same database. Set `cms.rebuildHook` to the URL that builds the site again.'
    }
    readonly HAMUR_E7127: {
      readonly title: "The propsSchema of a block is not a Standard Schema"
      readonly message: "propsSchema of {file} must be a Standard Schema; the CMS admin builds the form of the block from it"
      readonly cause: "A component of `components/content/` exports a `propsSchema` without a `~standard.validate` function. The CMS checks the props of the block with it at every save and read."
      readonly fix: "Export a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType, or rename the export."
    }
    readonly HAMUR_E7128: {
      readonly title: "A collection of rows is named media"
      readonly message: 'collection "media" has store: "db", but /api/_cms/media is the media library; give it another name'
      readonly cause: 'A collection of `content.config.ts` with `store: "db"` is named `media`. Its entries would answer at `/api/_cms/media`, where the media library answers.'
      readonly fix: "Rename the collection."
    }
    readonly HAMUR_W7129: {
      readonly title: "A media file is left out of a static build"
      readonly message: "@hamur/cms: left out of the output: {files}; a browser could run them as pages of the site, and the {preset} preset cannot have its host send them as downloads"
      readonly cause: "A page of a static build names an SVG file of the media library, or one of a type the CMS does not know. Either can carry script, so a server sends it with `content-disposition: attachment`. The host of this preset reads no header from the build and would show the file as a page of the site."
      readonly fix: "Build with `vercel-static`, `netlify-static`, `cloudflare-static` or `cloudflare-pages-static`, whose hosts read the header, or with a server preset, or name another file in the page."
    }
    readonly HAMUR_E7130: {
      readonly title: "hamur cms export lacks an option"
      readonly message: "hamur cms export needs --to <file>, --site <site URL> and --token <access token>"
      readonly cause: "`hamur cms export` was run without `--to`, `--site` or `--token`, or `--site` is not an `http:` or `https:` URL."
      readonly fix: "Name the file to write, the URL of the site and an access token of a user who may change its settings."
    }
    readonly HAMUR_E7131: {
      readonly title: "hamur cms export could not fetch the export"
      readonly message: "hamur cms export: {site} {problem}"
      readonly cause: "The site refused the request, its export failed, the archive was not there after an hour, or `--site` is a plain `http:` URL of another machine, to which no token is sent. The message says which."
      readonly fix: "Use the `https:` URL of the site, and check that the token is of an admin of the site whose token may be used there. For a failed export read the log of the site's server."
    }
    readonly HAMUR_E7132: {
      readonly title: "hamur cms import lacks an option"
      readonly message: "hamur cms import needs wxr <file>, markdown <folder> or archive <file>, --to <site URL> and --token <access token>; with --dry-run the file or the folder alone"
      readonly cause: "`hamur cms import` was run without one of the formats `wxr`, `markdown` and `archive`, without a file or a folder, or without `--to` or `--token`, or `--to` is not an `http:` or `https:` URL."
      readonly fix: "Name what is read, such as the export of WordPress, the URL of the site and an access token of a user who may publish there. Add `--dry-run` to see what would be imported first."
    }
    readonly HAMUR_E7133: {
      readonly title: "hamur cms import cannot read the file"
      readonly message: "hamur cms import: {file} {problem}"
      readonly cause: "The file is not there, is not the export WordPress writes (WXR) or the archive `hamur cms export` writes, is cut off or damaged, was made by a later version, or holds what an export does not: a document type declaration, a link, or a path outside the archive. Or the folder holds no `.md` file. The message says which. Nothing was sent to the site."
      readonly fix: "Export the site again in WordPress under Tools, Export, All content, and give the `.xml` file. An export in several files is imported one file at a time. Download an archive again with `hamur cms export`."
    }
    readonly HAMUR_E7134: {
      readonly title: "hamur cms import was stopped by the site"
      readonly message: "hamur cms import: {site} {problem}"
      readonly cause: "The site refused the token, has no collection for what is imported, did not answer, or `--to` is a plain `http:` URL of another machine, to which no token is sent. The message says which."
      readonly fix: "Correct what the message names and run the same command again: what is on the site already is passed over, and an entry that was left half written is finished."
    }
    readonly HAMUR_E7135: {
      readonly title: "An option of hamur cms import has another form"
      readonly message: "hamur cms import --{option} takes {form} (got {value})"
      readonly cause: "`--map` or `--path` of `hamur cms import` got a value that is no pair of the two names it connects, `--collection` got no name of a collection, or the option is not for this format."
      readonly fix: "Write `--map <type>=<collection>`, with a folder in the place of the type for `markdown`, or `--path <collection>=<path>`; repeat the option for another pair. An archive takes neither."
    }
    readonly HAMUR_E7136: {
      readonly title: "A file of cms.extensions is no extension"
      readonly message: "{subject} does not default-export defineCmsExtension(…)"
      readonly cause: "A file of `cms.extensions`, or one a module added in `cms:extensions`, has no default export, or one that `defineCmsExtension` did not make."
      readonly fix: "Write `export default defineCmsExtension({ name: … })` in the file, with `defineCmsExtension` from `@hamur/cms/client`."
    }
    readonly HAMUR_E7137: {
      readonly title: "A file of cms.extensions cannot be read"
      readonly message: "{subject} could not be read: {problem}"
      readonly cause: "A file of `cms.extensions`, or one a module added in `cms:extensions`, does not exist or throws when the build runs it. The build has no DOM, so `HTMLElement is not defined` means that the file holds the class of an element."
      readonly fix: 'Correct the path, which starts at the app\'s root. Put the class of an element in a module of its own and load it with `element: () => import("./my-element.ts")`.'
    }
    readonly HAMUR_E7138: {
      readonly title: "An extension of the CMS admin is not valid"
      readonly message: "{subject} is not valid: {problem}"
      readonly cause: "A name, a page path, a right or a schema of the extension has another form than the admin takes, is taken by the admin itself, or is claimed by another extension too. The message names it, and both files where two claim it."
      readonly fix: "Rename what the message names, or remove one of the two extensions. The name of a field type and the path of a page have a hyphen, such as `acme-color`."
    }
    readonly HAMUR_E7139: {
      readonly title: "The extensions of the CMS admin do not bundle"
      readonly message: "The extensions of the CMS admin could not be bundled:\n{result}"
      readonly cause: "An import of an extension does not resolve for the browser, a file has a syntax error, or an extension imports a file that is neither script nor CSS, such as a picture."
      readonly fix: "Correct the import the message names. Serve a picture from `public/`, or write it in the code as an SVG."
    }
    readonly HAMUR_E7140: {
      readonly title: 'cms.tenancy.isolation "database" is set on Cloudflare'
      readonly message: '{subject} "database" needs the bun or node preset; on cloudflare a D1 database is a binding fixed at deploy, so every tenant shares the d1 connection'
      readonly cause: '`isolation: "database"` makes a database at each signup, and a Worker opens only the databases its `wrangler` config names when it is deployed.'
      readonly fix: 'Leave `isolation` out, or set it to `"rows"`: every site then shares the `d1` connection, its rows kept apart by site. For a database per site, deploy with the `bun` or the `node` preset.'
    }
    readonly HAMUR_E7141: {
      readonly title: "The preset has no local file for a database per site"
      readonly message: '{subject} "database" needs the bun or node preset; the {preset} preset has no local file for a database per tenant'
      readonly cause: '`isolation: "database"` keeps a database for each site, which needs a server with a disk that stays. A function host gives each instance its own, and loses it.'
      readonly fix: 'Leave `isolation` out, or set it to `"rows"`, or deploy with the `bun` or the `node` preset.'
    }
    readonly HAMUR_E7142: {
      readonly title: "A database per site needs the url of the Postgres connection"
      readonly message: '{subject} "database" needs a url on db.connections.{name}: each site gets a schema of its own in that Postgres database'
      readonly cause: "The connection the CMS uses is a `bun-sql` one without a `url`, which Bun fills from its environment, so the CMS cannot open the same database a second time for a site."
      readonly fix: 'Give the connection its `url`, such as `url: env("DATABASE_URL")`.'
    }
    readonly HAMUR_E7143: {
      readonly title: "The database of a site cannot be used"
      readonly message: "the database of site {tenant} cannot be used: {problem}"
      readonly cause: 'The site has a database of its own, from `isolation: "database"`, and it is missing, empty, behind the migrations of this build or not reachable. Its visitors and its admin get a 503 until it can be used; the other sites are not touched.'
      readonly fix: "Do what the message says. Migrations that are not applied are applied by `hamur cms migrate --all-tenants`. A database without tables was lost: put its file or its schema back from a backup. The cause in the log says why one cannot be opened."
    }
    readonly HAMUR_E7144: {
      readonly title: "cms.search.collections names a collection that not everyone reads"
      readonly message: "cms.search.collections[{index}] {name} has read {read}; a search index is one file for every visitor"
      readonly cause: 'An entry of `cms.search.collections` is a collection whose `read` is `"signedIn"` or `"policy"`, and its index would show what the entries say to everyone.'
      readonly fix: 'Remove the entry, or set `read: "everyone"` on the collection. A route of the app can search it for the one who asks.'
    }
  }
}

// @hamur/cms/html
declare module "@hamur/cms/html" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): string
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): string
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/react
declare module "@hamur/cms/react" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): ReactNode
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): ReactNode
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/preact
declare module "@hamur/cms/preact" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): ComponentChild
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): ComponentChild
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/vue
declare module "@hamur/cms/vue" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export const CmsComments: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      comments: {
        type: PropType<CmsCommentList>
        required: true
      }
    }>,
    () =>
      | string
      | VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        comments: {
          type: PropType<CmsCommentList>
          required: true
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export const CmsForm: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      form: {
        type: StringConstructor
        required: true
      }
      action: {
        type: StringConstructor
      }
      fields: {
        type: PropType<readonly FormField[]>
      }
    }>,
    () =>
      | string
      | VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        form: {
          type: StringConstructor
          required: true
        }
        action: {
          type: StringConstructor
        }
        fields: {
          type: PropType<readonly FormField[]>
        }
      }>
    > &
      Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/svelte
declare module "@hamur/cms/svelte" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export { default as CmsComments } from "./src/adapters/CmsComments.svelte"
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export { default as CmsForm } from "./src/adapters/CmsForm.svelte"
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/solid
declare module "@hamur/cms/solid" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): JSX.Element
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): JSX.Element
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/qwik
declare module "@hamur/cms/qwik" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export function CmsComments(props: CmsCommentsProps): JSXOutput
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export function CmsForm(props: CmsFormProps): JSXOutput
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}

// @hamur/cms/angular
declare module "@hamur/cms/angular" {
  interface CmsComment {
    id: string
    name: string
    at: string
    body: CommentNode[]
    deleted?: true
    replies?: CmsComment[]
  }
  interface CmsCommentList {
    count: number
    items: CmsComment[]
    next?: string
    form?: {
      action: string
      fields: FormField[]
      signIn?: string
    }
  }
  export class CmsComments {
    readonly comments: import("@angular/core/types/core.js").InputSignal<CmsCommentList>
    private readonly host
    private readonly renderer
    constructor()
  }
  export interface CmsCommentsProps {
    comments: CmsCommentList
  }
  export class CmsForm {
    readonly form: import("@angular/core/types/core.js").InputSignal<string>
    readonly action: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly fields: import("@angular/core/types/core.js").InputSignal<readonly FormField[] | undefined>
    private readonly host
    private readonly renderer
    constructor()
  }
  export interface CmsFormProps {
    form: string
    action?: string
    fields?: readonly FormField[]
  }
  type CommentNode =
    string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
  interface FormField {
    name: string
    label: string
    control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
    hint?: string
    required?: boolean
    options?: string[]
    min?: number
    max?: number
    step?: number | "any"
    minLength?: number
    maxLength?: number
  }
}
