# `@hamur/cms`

The first-party CMS module: pages, posts, menus and media edited while the site runs. Add it to `use` after `content()`, `db()`, `auth()` and `blob()`, which it needs, and pass its options to its call, `cms({ … })`. `@hamur/image` is used when it is in `use` too.

@include samples/cms/config.ts

New to it? Start with the [CMS guide](/cms). This page is the reference.

A new site starts from the `cms` starter: pages and posts in a layout with the main menu, an RSS feed, accounts with a sign-up and sign-in page, and one config for a server with SQLite and for Cloudflare with D1 and R2. Its `README.md` has the commands for both. On Cloudflare it needs the Workers Paid plan, since its accounts have a password: Workers Free stops a request after 10 ms of CPU time, and [one password hash takes about 0.6 s](/auth):

@include samples/cms/starter.sh

In an app you have, add the module with the ones it needs, in this order:

@include samples/cms/add.sh

### `default`

The module, as `defineModule({ meta: { name: "cms" } })`. Its setup checks the options (a wrong value is a build error naming the option), fails the build when one of the modules it needs is not in `use`, and adds its SQL migrations to the folders `@hamur/db` applies to `cms.connection`.

`@hamur/cms` needs `@hamur/content`, `@hamur/db`, `@hamur/auth` and `@hamur/blob` in `use`; a missing one fails the build, one message per module: `@hamur/cms needs @hamur/db in use; add db() to use` (the same with `content()`, `auth()` and `blob()`). A `cms.connection` that `db.connections` does not set fails with `cms.connection "x" is not a connection of db.connections`.

### The tag index and `isr`

A publish drops the cached pages that read the collection through the tag index, the counters `revalidateTag` writes to the `cache:tags` storage mount (else `cache`). Every instance has to read the same counters, so with `@hamur/cms` in `use` that mount needs an `increment` that is atomic across instances: `redis`, `planetscale` (its increment runs in a transaction over `fetch`, so it works on every preset), `dbStorage(...)` from `@hamur/db/storage`, or `sqlite` on one host. The entries (`cache:pages`, `cache`) may stay in each instance: every read checks the shared counters, so an entry of any instance misses after a revalidation on any other.

| Preset                            | A tag index that is not shared                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel`, `netlify`, `cloudflare` | the build fails: `@hamur/cms needs storage "cache:tags" shared by every instance, with an atomic increment; mount it on redis, planetscale or dbStorage (got memory)`; the driver's name is in the parentheses (a driver from a path or a package by the path from the app root or the specifier), `redis with encrypt` for a mount that seals its values                                    |
| `bun`, `node`                     | the server warns once at start, for a `memory` mount while `server.pubsub` is off: `@hamur/cms: storage "cache:tags" is memory; a publish drops the cached pages of this process only`; one process is a valid deployment, and `server.pubsub` carries a revalidation to the other processes. No warning for `fs`: processes on one host share its files, though its increment is not atomic |

`sqlite` counts for a tag index on `bun` and `node` only: a file is not shared by the instances of a serverless preset.

On `vercel` a route rule with `isr` fails the build, since Vercel's ISR cache reads no tag and `@hamur/cms` cannot purge it: `routeRules["/blog/**"] sets isr, which the vercel preset keeps in its CDN by path and @hamur/cms cannot purge; use swr or cache`, for the first rule that sets it. `netlify` answers `isr` with the tags, so a rule is allowed there. With tenants, from `site.tenants` or a tenant source such as the one `cms.tenancy` adds, both presets refuse `isr` in every app, with the messages in [Caching and ISR](/caching-and-isr#isr). The checks run in a build, not in `hamur dev`.

### `CmsOptions`

```ts
interface CmsOptions {
  connection?: string // default "default": the db connection that holds the CMS tables
  admin?: { path?: string; deployment?: "same" | "separate" } // "/admin", "same"
  users?: string // the file that gives each user's email, "server/cms-users.ts"; without it nobody can be invited
  rebuildHook?: string | EnvRef // an https URL; only with admin.deployment "separate"
  tenancy?:
    | false // default: one site, the base site, id "base"
    | {
        baseDomain: string
        isolation?: "rows" | "database" // "rows"
        dataDir?: string // ".data/tenants"
        signup?: boolean // true
        graceDays?: number // 30
        dnsResolver?: string // an https URL
      }
  mixed?: { maxRows?: number } // 5000
  search?: { collections?: string[]; maxBytes?: number } // [], 8 MiB
  plans?: Record<
    string,
    {
      entries?: number
      mediaBytes?: number
      users?: number
      locales?: number
      requests?: number
      isolation?: "rows" | "database"
    }
  > // { free: {} }
  extensions?: string[] // []: files that add to the admin, see "Extensions of the admin"
  themes?: string[] // []: the themes a site may choose, see "Themes"
  retentionDays?: number // 30: how long the revisions of an entry deleted for good are kept
}
```

A key the module does not have fails with `cms.tenants is not an option` (a nested one with its path, `cms.admin.mount is not an option`). The other messages, each with the value it got:

| Option                                                                                         | Message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin.path`                                                                                   | `cms.admin.path must start with "/" and not end with "/" (got "admin/")`                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `admin.deployment`                                                                             | `cms.admin.deployment must be "same" or "separate" (got "x")`                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `rebuildHook`                                                                                  | `cms.rebuildHook must be an https URL (got "x")`; with `admin.deployment` `"same"`: `cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site`                                                                                                                                                                                                                                                                                      |
| `tenancy.baseDomain`                                                                           | `cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got "*.a.com")`                                                                                                                                                                                                                                                                                                                                                                                              |
| `tenancy.isolation`, `plans.<name>.isolation`                                                  | `cms.tenancy.isolation must be "rows" or "database" (got "x")`                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `mixed.maxRows`, `search.maxBytes`, `tenancy.graceDays`, `retentionDays`, each limit of a plan | `cms.mixed.maxRows must be a positive integer (got 0)`                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `tenancy.graceDays` over 3650                                                                  | `cms.tenancy.graceDays must be at most 3650 (got 30000)`                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `plans`                                                                                        | `cms.plans must name at least one plan`                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `search.collections`                                                                           | `cms.search.collections[0] "x" is not a collection with store: "db"`; a data collection: `cms.search.collections[0] "x" is not a page collection; only pages have sections`; one with `expose: false`: `cms.search.collections[0] "x" is not exposed to the client (expose: false); the search index is served to the browser`; one that not everyone reads: `cms.search.collections[0] "x" has read "signedIn"; a search index is one file for every visitor` ([HAMUR_E7144](/errors/HAMUR_E7144)) |
| any other value of the wrong type                                                              | `cms.tenancy.signup must be a boolean (got "yes")`                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Tables and app SQL

The tables of the CMS start with `cms_`, and the prefix is the module's. The build refuses a tagged template (`.sql`, `.first` or `.run`) of a server file outside `@hamur/cms` that names a table starting with `cms_`, one of the app's own too, since SQL written by hand has no tenant scope:

```
server/api/stats.ts: SQL names the CMS table cms_entries; read CMS content with queryCollection, which scopes it to the request's tenant
```

A template whose text the build cannot read, such as a table name given by `${value}`, is not checked. Scope an app's own tables with `useSiteConfig(event).tenant`.

### Themes

`cms.themes` lists the names of the themes the app has. A site chooses one, or none, in its settings, and [`useTenant(event)`](#usetenant) gives it as `settings.theme`: the app's layouts and styles do the rest. Each site has its own choice. A save of it revalidates `cms:<tenant>:settings`, so the cached pages of that site that read the theme are rendered again, and those of other sites stay. On a [static site](#the-admin-of-a-static-site) it posts `cms.rebuildHook`, and the theme shows once that build is live.

Without `cms.themes` the settings offer no theme, and `useTenant` gives a `settings.theme` you stored yourself as it is. When the app no longer lists the theme a site chose, `useTenant` leaves `settings.theme` out, so the site looks as one that chose none. The choice stays stored: the settings show it as `paper (not in the app)`, and it holds again once the app lists the name again.

### The hook `cms:extensions`

A build hook, typed on `HamurHooks` when the module is installed: `"cms:extensions": (files: string[]) => void | Promise<void>`. It runs once the modules are set up, and a module adds the absolute path of each of its [extension files](#extensions-of-the-admin). Their order is the app's `cms.extensions`, then the files of the modules. A message names a file added here by its place, `cms:extensions[0] "/app/node_modules/acme-shop/extension.ts"`.

@include samples/cms/extensions-module.ts

### `CmsEntry`

```ts
interface CmsEntry {
  id: string
  collection: string // the name of its collection
  path?: string
  locale?: string // "" without i18n
  body?: unknown // the Markdown AST of the document
  [field: string]: unknown // the collection's own fields, and the page fields of an entry of a page collection
}
```

An entry of a collection made in the admin, as `queryCollection(event, name)` returns it; `hamur cms pull` gives each collection its own type in its place. The columns of publishing (status, dates, version) are not fields of it.

### `CmsEntryEvent`

```ts
interface CmsEntryEvent {
  tenant: string
  collection: string
  id: string
  version: number
  path: string | null // null for an entry without a page
  previousPaths: string[]
}
```

The payload of the app events `cms.published` and `cms.unpublished`: see [Publishing](#publishing).

### `CmsUsageEvent`

```ts
interface CmsUsageEvent {
  tenant: string
  metric: string // "entries", "media_bytes", "users" or "requests"
  value: number
  limit: number
}
```

The payload of `cms.usage`: the metric that reached 80 % or 100 % of the limit of the site's plan. See [Plans and usage](#plans-and-usage).

### `CmsMedia`

```ts
interface CmsMedia {
  url: string // for <img src>, Img, <video src> or a link; another one after a replace
  alt: string // "" without one
  width?: number // of an image whose size is known, with `height`
  height?: number
  type: string // "image/jpeg"
  position: string // the focal point as a CSS object-position, "50% 50%" without one
}
```

A file of the [media library](#the-media-library) as [`useMedia`](#usemedia) gives it.

### `CmsMenuItem`

The type is exported from both `@hamur/cms` and `@hamur/cms/server`, so layouts generated by 0.6.0 keep their import.

```ts
interface CmsMenuItem {
  label: string // 200 characters at most
  entry?: string // "<collection>/<id>", such as "posts/a"
  url?: string // a path of the site or a URL
  children?: CmsMenuItem[]
}
```

An item of a menu, as a `cms_menus` row holds it and as `useMenu` returns it. It links to an `entry` or to a `url`, not both; with neither it is a heading.

### `CmsTenant`

```ts
interface CmsTenant {
  id: string
  slug: string
  name: string
  plan: string
  status: "provisioning" | "active" | "suspended" | "deleting"
  settings: Record<string, unknown> // without `webhooks` from useTenant
}
```

### Tables

The module adds `migrations/<dialect>/` of `@hamur/cms`, for the dialect of `cms.connection` (`sqlite`, `postgres` or `mysql`), in the `db:migrations:dirs` hook of `@hamur/db`, under the namespace `cms`: files numbered from `0001`, `0001_tenants`, `0002_content`, `0003_media`, `0004_site`, `0005_redirect_target`, `0006_redirect_rules`, `0007_menu_writes`, `0008_search_asks`, `0009_retries`, `0010_settings_version`, `0011_end_announced`, `0012_domain_claims`, `0013_media_uploads`, `0014_removed_tenants`, `0015_usage_counts`, `0016_translations`, `0017_submissions_age`, `0018_comments`, `0019_site_databases`, `0020_collection_read` and `0021_typing`, the same on every connector (`bun-sql`, `bun-sqlite`, `node-sqlite`, `d1`, `client`). They are recorded as `cms:0001`, `cms:0002` and so on, and apply before the app's own files, so an app migration may refer to a `cms_*` table, and the app's own `0001_init.sql` keeps its number.

Every table but `cms_tenants` and `cms_removed_tenants`, both keyed by `id`, the tenant id, has `tenant_id`, first in its primary key and in each unique index, so a path, a slug or a media name is unique per tenant. One index has no tenant: several tenants may hold a row of one `host` in `cms_domains`, and `cms_domains_verified`, unique on `host` over the verified rows, gives it to one of them. `cms_entries` is keyed by `tenant_id`, `collection` and `id`, so two collections of one site may each hold an entry `index`.

| Table                                                                        | Holds                                                                                                                                                          |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cms_tenants`, `cms_domains`, `cms_memberships`, `cms_invites`               | sites, their hosts, their members and invitations                                                                                                              |
| `cms_collections`, `cms_entries`, `cms_revisions`                            | admin collections, entries (one row each) and copies of earlier versions                                                                                       |
| `cms_media`, `cms_media_uploads`, `cms_media_usage`, `cms_menus`             | files, their signed upload URLs, where an entry uses them, menus                                                                                               |
| `cms_redirects`, `cms_audit`, `cms_usage`, `cms_submissions`, `cms_comments` | redirects, the audit log, counters, form submissions, comments                                                                                                 |
| `cms_comment_authors`                                                        | the accounts whose comments are shown at once, and those that were marked as spam                                                                              |
| `cms_redirect_sets`, `cms_menu_writes`, `cms_media_writes`                   | the version of a site's redirects; the menu write and the media change not announced yet                                                                       |
| `cms_typing`                                                                 | the [documents](#the-document-of-a-body) of bodies several members type in                                                                                     |
| `cms_search_asks`                                                            | the search indexes that could not be asked for yet                                                                                                             |
| `cms_removed_tenants`                                                        | the ids of removed sites, which no signup takes again                                                                                                          |
| `cms_retries`                                                                | the webhooks no queue took, the events a listener did not take, the announces that failed and the changes of who reads a collection that are not announced yet |

Dates are ISO 8601 text on SQLite and `timestamptz` (postgres) or `datetime(3)` (mysql) elsewhere; JSON columns are text on SQLite and D1, `jsonb` on postgres and `json` on mysql; a flag is a whole number, `0` or `1`. A MySQL table is `utf8mb4_bin`, so a path is case-sensitive as on the other databases, and the one primary domain of a tenant and the one tenant of a verified domain are unique indexes over an expression, which need MySQL 8.0.13.

An entry is one row: a save whose row would pass 1,900,000 bytes (the byte length of its text and JSON columns as written) is refused on every connector, whatever the database holds, with status 413 and `This entry is 2.1 MB; an entry holds at most 1.9 MB of text and blocks. Move images to the media library or split the page.`

### Collections read from rows

A collection of `content.config.ts` with `store: "db"` is rows of `cms_entries` on `cms.connection`: `id`, `path`, `locale` and `body` are their own columns, every other field is read from `data`. An entry of a page collection has the fields of a file's [`PageEntry`](/api-reference/content#pageentry) too, also in a [collection made in the admin](#collections-made-in-the-admin), a [mixed one](#collections-of-files-and-rows) and at `/api/_cms/`, so one page component renders both: `seo`, `navigation`, `draft`, `excerpt`, `headings`, `toc` and `readingTime`, from the saved fields and the body as from frontmatter and Markdown. Its `stem` is its `id`, its `extension` is `""` without a file, and its code blocks are not highlighted. A `where` or an `order` of a collection of rows alone sees what is saved, not what a read makes of it (a `title` from the first `h1`); `draft`, `navigation` and `extension` are compared as the page has them, so `where("draft", "=", false)` finds a row that saves no `draft`. `queryCollection` (both forms), `POST /_hamur/content/query`, REST and GraphQL run its queries as one SQL statement, with three conditions taken from the request and never from the query:

1. the request's tenant (`useSiteConfig(event).tenant`, `"base"` without tenants);
2. `status` published or scheduled, `published_at` past and `unpublish_at` not yet past, unless the request is in draft mode and the policies allow its user `Cms::readDrafts` on the row as a `Cms::Entry`, which the [shipped policies](#roles-and-policies) do for every member of the site; every other row is read as a visitor reads it;
3. not hidden and not in the trash.

`status`, `published_at`, `unpublish_at`, `hidden`, `version`, `write_id`, `tenant_id`, `trashed_at`, `announced_version`, `review` and `translation_of` are not fields: a `where`, `order` or `select` that names one is refused with `queryCollection("posts"): "status" is not a field of the collection` (400 from the door and REST). On a `d1` connection a query binds at most 100 values, the most D1 takes in one statement, and one that would bind more is refused before it runs: `queryCollection("posts"): this query is too large for D1 (140 bound values, at most 100); use fewer conditions` (400 from the door and REST). Nor does D1 take a `LIKE` pattern over 50 bytes, refused the same way: `LIKE takes a pattern of at most 50 bytes on D1, where a "!" counts twice (got 62 bytes)`. The other connectors take every query `queryCollection` accepts.

In a cached answer the query first awaits `cacheTag(event, "cms:<tenant>:<collection>")`, and a lookup of one entry (`first()`, `path()`, a `where` on `id` or `path` with `=`) adds `cms:<tenant>:<collection>:<id>` for the entry it finds. Each part of a tag is percent-encoded as `encodeURIComponent` writes it, so the entry `post one` is `cms:<tenant>:posts:post%20one`, and an entry tag past the 256 characters of a tag is left out: the collection's tag, set beside it, reaches the entry. A prerender that reads one fails, through a cached function or an in-process `$fetch` too: `/docs/a was prerendered and read collection "docs", which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr`. On the static preset the build reads the base site's published rows through the connection as the prerender opens it, at its first read and after the migrations the build applies before its prerender, and `@hamur/content` writes them as it writes files; `hamur dev` and `hamur db` open nothing for it, and under `hamur dev` the rows are read at run time.

### Collections made in the admin

A site makes collections of its own at `/collections` of the [admin](#the-admin). Each is a row of `cms_collections`: a name (a small letter first, at most 64 letters and digits), `page` or `data`, whether it is a [singleton](#singletons), and its fields as a JSON Schema (draft 2020-12) of type `object`. A name of `content.config.ts` is refused, and where the config takes a name a site already has, the config's collection is the one that is read.

Every save of an entry is checked against the stored schema, which takes these keywords and no other: `type` (`string`, `number`, `integer`, `boolean`, `object`, `array`), `enum`, `title`, `description`, `default`, `examples`, `x-hamur-cms`, `minLength`, `maxLength`, `format` (`date`, `date-time`), `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `properties`, `required`, `additionalProperties`, `items`, `minItems`, `maxItems` and `uniqueItems`. A rich text field is `{ "type": "array", "x-hamur-cms": "markdown" }`, the [Markdown AST](#the-admin) itself: it takes no keyword of an array and no `enum`. A schema with another one is refused with 422, `schema.properties.title has "pattern", a keyword the CMS does not check`, and so is one that nests more than 8 deep, has more than 500 fields, names a field an entry has itself (`path`, `status`, in a page collection `toc` and the other fields its document gives), lists more than 500 values in an `enum` or one longer than 200 characters as JSON, or is over 65,536 bytes of JSON; the message names the limit: `schema is 80071 bytes of JSON; it takes at most 65536`. The data of an entry is bounded before it is checked: a field that nests more than 100 deep is a 422 issue, `Must not nest more than 100 deep`, so is data of more than 50,000 values in all (a rich text field has the bounds of its AST and counts as one), and data over the 1.9 MB an entry holds a 413. A number too large for JSON (`1e400`) is refused in a schema: `schema holds a number that is out of range`. A change of the schema leaves the entries as they are; the next save of each is checked by the new one, also a save that changes its path or body alone.

The `title` of the schema is the collection's label, what the admin and `/llms.txt` call it; a collection without one is called by its name. The name never changes: entries, menus, feeds and the app's own queries hold it. A collection is deleted only when it holds no entry, the trash included, and one made again under its name goes on from its last version, so an editor still open on the old one is refused. It becomes a singleton only while it holds no entry beside `main`. After a delete a feed skips the collection, a menu leaves out the items that name it, and `/api/_cms/<collection>` is 404. It has no search index, whatever a site makes: `cms.search.collections` lists collections of `content.config.ts` only.

Who may read its published entries is its `read`, "Who may read" at `/collections`: [`"everyone"`, `"signedIn"` or `"policy"`](/content#who-may-read-a-collection), as a collection of `content.config.ts` takes it, and `"everyone"` without one. A value that this version of the CMS does not know closes it. A change expires `cms:<tenant>:<collection>`, `cms:<tenant>:settings` and `cms:<tenant>:menus`, so every stored page, sitemap, feed, menu and `/llms.txt` is made again, and purges the copies of a CDN. Its batch leaves a row in `cms_retries`, removed once both are done: when the announce or the purge fails, or `server.pubsub` cannot send it to the other instances, which the log says, `cms:due` tries it again after 1, 2, 4 minutes and so on, at most an hour apart, until it succeeds. Where a CDN keeps answers and [`server.cdnPurge`](/caching-and-isr#revalidation-by-preset) has no credentials, nothing can purge its copies and no row waits for it: the answer of the save has a `notice` that says so, and they stay until they expire. The [admin of a static site](#the-admin-of-a-static-site) takes `"everyone"` only.

Server code reads one with `queryCollection(event, name)` of `@hamur/content/server`, on the site of `event`; on a site without it the query fails with `queryCollection: unknown collection "events"`:

@include samples/cms/events.ts

The name has to be given with its `event`: `queryCollection(name)`, `POST /_hamur/content/query`, `/api/_content/` and GraphQL hold the collections of `content.config.ts` only. The definitions of a site are read once and kept in the cache, tagged `cms:<tenant>:settings`, which every save of one revalidates.

`hamur cms pull` writes `.hamur/types/cms.d.ts` (below `buildDir`), the type of each collection of the base site from its stored schema, so `queryCollection(event, "events")` knows its fields, with `collection` typed as `"events"`. Until the first pull every name `content.config.ts` does not hold is a [`CmsEntry`](#cmsentry), so an app type-checks where it never ran: `.hamur/` is not in git, and a fresh clone has no pulled file. With the pulled file, a name that neither it nor `content.config.ts` holds is a type error, also when the site has no collection, so run it again after a new collection. It only reads, and applies no migration: without a flag from the `dev` of `cms.connection` when it has one, and with `hamur cms pull --prod` from the connection a build uses, with the production config and `.env.production`, as `hamur db --prod` does. A `d1` connection is read only through its `dev`: with `--prod` the command fails with the binding's name. With `cms.tenancy` each site has collections of its own, so every other name is a `CmsEntry`, and typegen replaces a pulled file: pull again when tenancy goes off. With tenants the command fails with `hamur cms pull needs cms.tenancy: false; with tenants the collections made in the admin belong to each site`.

#### `GET /api/_cms/<collection>`

A server preset serves the published entries of a collection made in the admin, and of an exposed one of `content.config.ts` with `store: "db"`, below `app.baseURL`:

| Path                          | Answer                                                                                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/_cms/<collection>`      | a JSON array, with the query string of [`GET /api/_content/<collection>`](/api-reference/content#get-apicontentcollection) (`where`, `order`, `limit` up to 100, `skip`) and its 400s; each entry is whole, its `body` included |
| `/api/_cms/<collection>/<id>` | the entry                                                                                                                                                                                                                       |

An entry of a page collection has the fields of a [`PageEntry`](/api-reference/content#pageentry) in both answers, as one of a file has at `/api/_content/`.

The answer of a collection that everyone reads is the same for everyone. A session, an access token, draft mode and a [preview link](#preview-links) change nothing here, and no policy is asked: an editor reads what a visitor does, until it asks for [drafts](#drafts).

One with another [`read`](/content#who-may-read-a-collection) is answered for the user of the access token, or without a token of the session: a caller who may not read it gets `[]`, and for an id the 404 of an entry that does not exist. No cache keeps that answer, a token that is not valid is a 401, and draft mode and a preview link change nothing here either.

A collection the site does not have, one of another site and one with `expose: false` answer 404 `{"message":"no collection \"x\" on this site"}`; an entry no visitor reads, one whose `path` an access rule protects included, 404 `{"message":"no entry \"a\" in collection \"posts\" on this site"}`.

#### The write API

The same paths take writes, from a server with an [access token](/api-reference/auth#requireaccesstoken) of `@hamur/auth` or from a page of the site with the session of the signed-in user. They make the changes the admin makes, in the same [write batch](#publishing), with the same checks:

| Route                                      | Body                                                      | Answer                                                                      |
| ------------------------------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------- |
| `POST /api/_cms/<collection>`              | `{ id?, path?, locale?, translationOf?, data, body? }`    | 201 `{ id, version }`: a draft                                              |
| `PATCH /api/_cms/<collection>/<id>`        | `{ version, data?, body?, path? }`                        | 200 `{ version }`                                                           |
| `POST /api/_cms/<collection>/<id>/publish` | `{ version, at?, until? }`                                | 200 `{ version, status }`; an `at` later than now schedules it              |
| `POST …/<id>/unpublish`                    | `{ version }`                                             | 200 `{ version, status }`                                                   |
| `POST …/<id>/schedule`                     | `{ version, at?, until? }`                                | 200 `{ version, status }`: its [dates](#dates-and-the-time-zone) moved      |
| `POST …/<id>/review`                       | `{ version, review, note? }`                              | 200 `{ version, review }`, a [review](#review) asked or the entry sent back |
| `DELETE /api/_cms/<collection>/<id>`       | `{ version }`                                             | 200 `{ version }`: it is in the trash                                       |
| `POST …/<id>/restore`                      | `{ version }`                                             | 200 `{ version, status }`: it is out of the trash, in the status it had     |
| `DELETE …/<id>?purge=1`                    | `{ version }`                                             | 200 `{ id }`: an entry that is in the trash already is gone                 |
| `POST /api/_cms/media`                     | `{ name, type, bytes, folder?, alt?, focal?, replaces? }` | 201 `{ id, uploadURL }`: an [upload](#the-media-library)                    |
| `POST /api/_cms/media/<id>/complete`       | none                                                      | 200 the file of the library                                                 |
| `POST /api/_cms/media/<id>/cancel`         | none                                                      | 200 `{ id }`, for the user who reserved the upload                          |

`data` is the whole form, as in the admin: a field it leaves out is dropped. `version` is the version the caller last read or wrote. A `/` in an id is written `%2F`.

A file is uploaded as in [the media library](#the-media-library): reserve it, `PUT` its bytes to `uploadURL`, complete it. These requests need `Cms::media` and answer the refusals listed there. With a session they too carry `content-type: application/json`; with a token the last two need no body and no type. The other changes of a file are made in the admin.

No read shows an entry in the trash, so keep the `version` the `DELETE` answered: the restore takes it. A published entry is public again at once while its dates allow it: one whose `unpublish_at` passed in the trash stays hidden. A scheduled one whose time has passed is published by the next sweep. The delete of a file entry in a [collection of files and rows](#collections-of-files-and-rows) hides it and puts nothing in the trash, so its restore answers 409 `docs/a is not in the trash`. It comes back once its row is deleted from `cms_entries`, which no route of this API does.

@include samples/cms/write-api.sh

An app turns tokens on with [`auth.accessTokens`](/api-reference/auth) and makes one with `createAccessToken`. The caller is the token's user, and has the rights its membership gives it at that moment: a changed role, a removed member and a revoked token count on the next request. A request with an `Authorization: Bearer` header is the token's alone and needs no `Origin`; a session next to it is not used. Without the header the session is, and a write the browser sends from another origin is refused.

| Refusal                                                                                                                                 | Status | Answer                                                |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------- |
| No session, one of another site, or a token that is unknown, expired or revoked                                                         | 401    | `{"message":"Unauthorized"}`                          |
| A token of another site                                                                                                                 | 401    | `{"message":"This token is not valid for this site"}` |
| A user who is no member of the site                                                                                                     | 403    | `{"message":"You are not a member of this site."}`    |
| What the [policies](#roles-and-policies) refuse                                                                                         | 403    | `{"message":"Forbidden"}`                             |
| A session's write from another origin                                                                                                   | 403    | `{"message":"Cross-origin request blocked"}`          |
| No such entry or collection                                                                                                             | 404    | `{"message":"posts/a does not exist"}`                |
| Another version, an id or a path that is taken, a move the status refuses, or a purge or a restore of an entry that is not in the trash | 409    | `{"message"}` with the reason                         |
| A changed field that another member [edits in the admin](#who-else-has-an-entry-open)                                                   | 409    | `{"message":"\"title\" is being edited by Ada"}`      |
| A body over `server.maxBodySize` or an entry over 1.9 MB                                                                                | 413    | `{"message"}`                                         |
| A body that is not `application/json`                                                                                                   | 415    | `{"message":"CMS writes take application/json"}`      |
| `data` the schema refuses, or a [document](#writes) the CMS does not store                                                              | 422    | `{"message","issues":[{"message","path"}]}`           |

A create, a restore and the first edit of a file entry on a site that has the entries of its [plan](#plans-and-usage) are a 403 with `{"message"}`. Beside the day's requests of a plan the API has no limit of its own. Give it the one your app needs with a [route rule](/route-rules), counted per site:

@include samples/cms/write-limit-config.ts

Every route is in the document of [`server.openapi`](/server#turn-on-the-document) with its body and its answers, and the module declares the security scheme `accessToken` they name, unless the app declares one of that name.

#### Drafts

`GET …?drafts=1` on both paths reads the latest rows in place of the published entries, so that the caller has the `version` of its next write: `{ entry, status, version, publishedAt? }`, or an array of them, with the collection's order and `where`, `order`, `skip` and `limit` (100 at most, which is the default) as above. `entry` is what is saved: the fields a visitor's read makes of a row, such as `seo`, `headings` and `toc`, are not added. `publishedAt` is when it was published or is to be; an unpublish keeps it, and an entry that never was has none. A file entry no one edited is `published` at version 0, and a hidden entry and one in the trash are as absent as one that never was. It reads a collection with `expose: false` too.

It needs the token or the session a write needs, with the same 401 and 403. `Cms::readDrafts` is asked on each entry: a list leaves out those it forbids, so a member who may read none gets `[]`, and a single one answers 403 `{"message":"Forbidden"}`. A request for drafts is never answered with published content in their place, and any other value is a 400: `drafts must be 1 (got "yes")`. Every answer, a refusal too, carries `cache-control: private, no-store`, and no cache of a route rule keeps it.

#### `GET /api/_cms/media`

`/api/_cms/media?id=<id>&id=<id>` answers the files of 1 to 100 ids, as [`useMedia`](#usemedia) gives them, in an object by id: `{ "<id>": { "url", "alt", "width", "height", "type", "position" } }`, with `null` for an id that is no file a visitor of the site may read. It lists nothing. Without an `id` or with more than 100 the answer is 400 `{"message":"id must be given 1 to 100 times (got 0)"}`, with another parameter 400 `{"message":"the media library has no parameter \"page\"; it takes id"}`.

So no collection of rows may be named `media`: in `content.config.ts` the load fails with `collection "media" has store: "db", but /api/_cms/media is the media library; give it another name`, and in the admin the answer is 409 `media is the address of the media library; choose another name`. On a site that made such a collection before the library took the name, `queryCollection` and the admin still read it, and a request here for its entries is answered 409 `collection "media" of this site is at the address of the media library; make it again under another name`.

### Collections of files and rows

A collection with `source` and `store: "db"` keeps its files as the base, shared by every site, and each site changes it in its own rows of `cms_entries`. A row with the `id` of a file entry holds under `data` only the fields it changes, and `body` when the body changed: a query sees the file entry with those fields replaced, `body` whole. A hidden row removes the file entry from every query, and the file is never touched; once the row is gone the file entry is back. A row whose `id` no file has is an entry of its own, after the files.

Each query reads the site's rows of the collection, merges them over the file entries and runs the in-memory engine, so `where`, `order`, `skip` and `limit` see the merged entries. The published rows are read through a cached function keyed `["<tenant>","<collection>","<blocks>"]`, the last one the hash of the [blocks](#the-admin) of the build, and tagged `cms:<tenant>:<collection>`, so a revalidation of that tag reaches them, and they expire when the next published row of the collection reaches its `published_at` or `unpublish_at`, so a scheduled edit shows on time; a request that reads drafts reads them each time. In a cached answer the query awaits `cacheTag(event, "cms:<tenant>:<collection>")`, and a prerender that reads one fails as above.

A save of a file entry writes its row through the write batch below: the fields the edit changes from the file, `null` for one it drops, `body` when it changed, and the SHA-256 of the file entry under `data.$fileHash`, written again at every save. The `data` of a save is the whole form: a field it leaves out is dropped, while `body`, `path` and what the build derived from the file stay as they read. Until its first save inserts the row the entry is at version 0, so of two first saves one answers 409 `This entry changed since you opened it (version 0, now 1). Reload to see the changes.` A trash of a file entry writes its hidden row instead, `published` from that moment so the entry is gone at once; a save of a hidden entry answers 404 `docs/a does not exist`, and a create with the id of a file entry 409 `docs/a exists already`. A save answers the entry's state in the admin: `file, edited` for a file entry, `admin` for one of its own. A write that adds a row once the site holds `cms.mixed.maxRows` (default 5000) in the collection answers 403:

```
docs holds at most 5000 edited entries; drop some edits or move the collection to the database
```

### Publishing

An entry is in one status, and moves only as the table says:

| Status      | Read by visitors          | Moves to                            |
| ----------- | ------------------------- | ----------------------------------- |
| `draft`     | no                        | `scheduled`, `published`            |
| `scheduled` | from `published_at`       | `published` (by `cms:due`), `draft` |
| `published` | yes, until `unpublish_at` | `draft`, `archived`                 |
| `archived`  | no                        | `draft`                             |

The trash is not a status: a trashed entry is hidden in every status, a restore brings it back in the status it had, and a delete from the trash removes the row and keeps its revisions in `cms_revisions` for [`cms.retentionDays` days](#how-long-a-deleted-entry-is-kept). A delete that a restore beats answers 409 and writes no audit row. A new entry is at version 1; one created with the id of an entry deleted from the trash goes on from the last version kept of it, and is at version 1 once none is.

Every write of an entry (a create, a save, a review, a publish or schedule, a move of its dates, an unpublish, an archive, a trash, a restore) is one `db.batch`, atomic on every connector, D1 included: an `UPDATE` of the row that requires the version the editor loaded and stamps the write's own id, then the revision and the `cms_audit` row, both selected by that id. A write that lost to another one changes nothing and answers 409 with the version it had and the version now:

```
This entry changed since you opened it (version 7, now 8). Reload to see the changes.
```

A create whose id is taken answers 409 `posts/a exists already`, and one whose path another entry of the collection and locale holds `/a is the path of another entry`. A move the status refuses is a 409 too (`posts/a is scheduled; publish takes a draft entry`: only `cms:due` publishes a scheduled entry, while a schedule takes a draft or scheduled one), and so is a write to an entry in the trash (`posts/a is in the trash; restore it first`).

#### Dates and the time zone

The editor has two pickers, "Publish at" and "Unpublish at". They show and take times in the time zone of the site, `settings.timeZone`, whatever the zone of the browser is, and so do the date and time fields of an entry. The label of each names the zone. Every other time in the admin, as in the lists, the revisions, the trash and the audit log, is shown in it too. An admin sets it at `/settings` as an IANA name such as `Europe/Istanbul`; a site that chose none has `UTC`. The rows hold UTC, so a change of the zone moves no date, only how it is shown. A time the clocks show twice is shown with its offset, `2026-10-25 02:30 Europe/Berlin (UTC+01:00)`.

Where the clocks of the zone go forward, the hour they skip is refused in the picker: `The clocks of Europe/Berlin skip this time; pick another`. Where they go back, the hour they show twice asks which is meant, the first (`UTC+02:00`) or the second (`UTC+01:00`).

"Publish", "Ask for review" and a new publish time are about the entry as it is saved. While something else is typed in this tab and not saved they send nothing and say `Save the entry first; what is saved is published`. A date that is picked is sent with them.

"Save dates", and `POST …/schedule`, moves the dates of an entry that is scheduled or published, in a write of its own with the audit action `reschedule`. It asks `Cms::schedule`, and beside it what the new end does: a date on an entry visitors read takes it down, so it asks `Cms::unpublish` too, and any new end of one whose end has passed makes it public again, so it asks `Cms::publish`. Whether the end has passed is judged by the write itself, at the moment it is stored:

- `at` is the publish time, which moves while it is ahead. Of an entry that is public it is a 409 `posts/a is public since 2026-01-02T03:04:05.000Z; only its end moves`.
- `until` is the `unpublish_at`, `null` for no end. A date left out stays. An entry whose end has passed is public again with a later one.
- An `until` that is past or not later than the publish time is a 400, here and in a publish: `until must be later than at, 2026-03-01T00:00:00.000Z (got 2026-02-01T00:00:00.000Z)`. A past `at` is one here too.
- A day its month does not have is a 400: `at must be an ISO date (got "2026-02-30T09:00:00Z")`.
- A date and time sent without its offset, in any notation, is a 400: `at must end in its offset, such as "2026-03-29T09:00:00Z" (got "2026-03-29T09:00")`.
- A draft, an entry in the trash and another version than the last are the 409 of any write. Of a move and a `cms:due` at the same moment one wins, and the entry is told as published once. A scheduled entry whose time has come before the sweep ran is published by the same write: one version and one event, with an audit row `publish` of no user beside the `reschedule`.

#### Review

A member who may save a draft and not publish it, such as a contributor, has "Ask for review" in the place of "Publish". The draft then waits: it is under "Waiting for review" on the dashboard, and the list says so. Who may `Cms::publish` it answers with "Publish", at once or at a date, which approves it, or with "Send back" and a note that says what to change. After that the author asks again.

| Write                                                       | Asks           | Audit action          | The entry then                          |
| ----------------------------------------------------------- | -------------- | --------------------- | --------------------------------------- |
| `POST …/review` with `{ version, review: "requested" }`     | `Cms::update`  | `review`              | waits for a review                      |
| `POST …/review` with `{ version, review: "changes", note }` | `Cms::publish` | `changes`             | is a draft, with the note in the editor |
| `POST …/publish` of a draft that waits                      | as any publish | `publish`, `schedule` | published or scheduled, no review       |

What is approved is what is published. An approval names the version the editor read, so a save after the ask makes it a 409. Once an entry is scheduled, a save and the restore of a revision ask `Cms::schedule` beside `Cms::update`: who may not schedule it does not change what an editor has approved. A `note` is 1 to 2000 characters. A draft that waits already is a 409 `posts/a waits for a review already`, one that does not wait cannot be sent back, `posts/a does not wait for a review`, and an entry that is no draft takes no review, `posts/a is published; a review takes a draft entry`.

With [`@hamur/notifications`](/api-reference/notifications) in `use`, the notification `cms:review` tells the members: an ask goes to those who may publish the entry, at most 50 and the admins and editors first, an answer to the member who asked last, each while the policies still let them and never to the one who wrote it. The module sends it by mail, for which it needs [`@hamur/mail`](/api-reference/mail) in `use` and the addresses of `cms.users`. An app sends it another way by its own file `server/notifications/cms/review.ts`, which needs neither:

@include samples/cms/server/notifications/cms/review.ts

Its input is `{ kind, site, siteName, collection, id, version, title, by, note?, publishAt?, url?, from? }`: `kind` is `requested`, `approved` or `changes`, `by` the `{ id, name? }` of who wrote it, `publishAt` the date of an approval for later as the site's zone shows it, and `url` the entry in the admin. The recipients have the type `"User"`. When the notification fails, the error is logged and the review stands. Without the module reviews work the same and tell no one.

### Redirects and slug changes

A row of `cms_redirects` is written by a person (`source` `manual`, with a target in `to_path`) or by a slug change (`source` `slug`, with the `collection` and `entry_id` of the entry it follows). Whether it answers is decided at the request: a row answers only while no entry that visitors read holds its path, and a `slug` row only while its entry is read by visitors, at the path the entry has then. So a publish, an unpublish, a trash, a restore, a `published_at` that comes and an `unpublish_at` that passes take effect on the next request, and none of them deletes a redirect: one you made is inactive while an entry is live at its path and answers again once the entry leaves.

A save that gives an entry another path writes the row from the old path to the entry in the same batch, with status 301, when visitors could read the entry at the old path at that moment. A save that loses, one of an entry they do not read (a draft, an unpublished or a trashed entry, one whose time has not come or is over) and one from a path over 512 characters write none. A redirect you made from the old path stays as it is. The row follows the entry, so after `/a` to `/b` to `/c` both `/a` and `/b` go to `/c`, and after a rename back to `/a`, `/b` goes to `/a`.

A redirect added in the admin is stored over any row of its path, both paths as a browser asks for them: `.` and `..` segments resolved and no slash at the end. A chain of them is followed at the request, at most 10 rows, and answered in one hop: with `/a` to `/b` and `/b` to `/c`, `/a` goes to `/c`, and to `/b` while an entry is live there. The status is the first row's, made temporary when a later row's is (301 becomes 302, 308 becomes 307). One from the path of an entry visitors read is refused with 409, and so is one that leads back to its own path through the redirects you made, the inactive ones too. Two saves at the same moment are checked one after the other; one that other saves beat five times is refused as well:

```
/a is the path of a live entry; a redirect cannot hide it
a redirect from /b to /a would loop
The redirects of this site changed while this one was saved. Save it again.
```

A path is compared without the slash at its end, and the row of an entry holds none, so `/a/` and `/a` are one path in every check above: a renamed entry redirects from `/old/` and `/old`, and a redirect from `/a/` cannot hide the entry at `/a`. The target is sent in the form `app.trailingSlash` answers with, `/new/` with `"always"`.

With `@hamur/i18n` the path of an entry is the one of its page in its `locale`: an entry of the locale `fr` stored at `/about` that moves to `/a-propos` redirects from `/fr/about` to `/fr/a-propos`, and leaves an English entry at `/about` alone. A path has one redirect on all the domains of `i18n.domains`: when the pages of two locales leave the same path, it follows the entry that moved last.

In a collection of files and rows, the path of a file entry counts as the path of any other entry. An edit that moves a file entry redirects from the file's path once the edit is published, and the row goes back to the file's path when the edit is unpublished. The files of a collection without rows and the pages of the app are ordinary routes, which a redirect covers.

An [output at run time](#outputs-at-run-time) counts as the path of an entry too: a redirect from the path of a feed, from `/llms.txt` or `/llms-full.txt` when the CMS answers it, from the `<path>.md` of a published page or from a [search index](#search-at-run-time) is inactive while that output answers, and the admin refuses a new one with 409 `/feed.xml is the path of a feed; a redirect cannot hide it`. The sitemap is a route of `@hamur/seo`, which a redirect covers. A valid [preview link](#preview-links) is never redirected.

### Forms

A form is a collection made in the admin whose schema says `"x-hamur-cms": "form"` beside its `type`. Its fields are the form's, and it has messages in place of entries. "New form" at `/collections` makes one with an email address and a message. [Forms](/cms/forms) goes through it step by step.

A form has the type `data`, is no singleton, takes no `read` since it holds no entries, has at least one field, and takes the fields a visitor can fill: text, long text, `number` and `integer`, `boolean`, `date` without a time, and an `enum` of texts, alone or as the items of an array. It takes no field type of an [extension](#extensions-of-the-admin), whose script no page of the site has. A schema with another field is a 422 with the reason. A collection of entries does not become a form, nor a form one of entries: 409.
**On a page.** The block `CmsForm` shows a form. Add it to the app's blocks with one file, from the entry of the app's library:

@include samples/cms/app/components/content/CmsForm.ts

The block needs no `propsSchema` of its own. An entry names the form alone, `::cms-form{form="contact"}`, and the fields and the address come from the form as the page is read, so a change of the form is on every page that shows it. A cached page expires with it, by the tag `cms:<tenant>:settings`. A block that names no form of the site renders nothing. The fields are filled in for entries read from the database: not for a collection of files alone, and not in a static build, which has no server to post to.

**In several locales.** A form belongs to the site and not to a locale: it has no entries, so it has no [translations](#translations). An entry and its translations that name the same form post to that one form, and so does a page shown by `settings.localeFallback`; its messages are one list, counted together, and none says which locale it came from. Its labels are written once too. For a form in another language make a second one, such as `kontakt`, and name it in the translation: its messages are then listed and counted apart, towards the same 50,000 of the site.

The markup is a plain `<form class="cms-form" method="post">` that needs no script and holds no token, so a page with it can be cached for everyone. Style it through the class.

#### `POST /api/_cms/forms/<form>`

Stores a message. It asks for no session and takes `application/json`, or `multipart/form-data` or `application/x-www-form-urlencoded` as an HTML form sends them:

@include samples/cms/send-form.sh

A browser that posts the form itself (`Accept` has `text/html`) is answered with pages: a 303 to a page that thanks and links back to where the visitor came from, or the form again with what was written and the reason beside each field. These pages are in English and have no style. To answer in your own page, post the fields with `fetch` and read the JSON.

| Refused                                                                                                       | Status |
| ------------------------------------------------------------------------------------------------------------- | ------ |
| a body that is no object, or a post that fills `_website`, a field no visitor sees                            | 400    |
| a request from another site, by `Sec-Fetch-Site` or `Origin`                                                  | 403    |
| a form the site does not have, or has no more                                                                 | 404    |
| a body over 64 KB                                                                                             | 413    |
| another `content-type`                                                                                        | 415    |
| a message the fields refuse, a field the form does not have, a file                                           | 422    |
| the sixth post of a sender in a minute, or the 51st in a day (UTC), over every form of the site               | 429    |
| a suspended site, or a form that holds 10,000 messages or stands on a site that holds 50,000 of all its forms | 503    |

- A blank field counts as one that was not sent, so a page opened before a field was removed still posts. A field with text the form no longer has is a 422 and not lost in silence.
- A `maxLength` is checked in characters. The browser's own limit counts an emoji and some rare letters as two, so it may stop a visitor earlier, never later.
- A sender is the address of `getRequestIP`, for IPv6 its first 64 bits, since one connection has all the addresses below them. Behind a proxy of yours set `server.requestIP`, as in the sample below; without it all visitors share the posts of the proxy's address.
- The same message from the same sender within a minute is stored and mailed once, as after a second click, and answered as stored.
- A client that sends neither `Origin` nor `Sec-Fetch-Site`, such as `curl`, passes the origin check, as everywhere in Hamur. The limit and the checks are the same for it.

**The mail.** With `@hamur/mail` in `use` each stored message is mailed to `settings.formsTo`, one address, "Send form messages to" on the settings page. `PATCH settings` takes it, or `null` for no mail; `GET settings` shows it to a member who may change it. Without `@hamur/mail` saving one is a 409 `settings.formsTo needs @hamur/mail in the app`. The subject is the label of the form and the name of the site. What a visitor wrote is in the body alone, as text: an address in it is never a recipient or a `Reply-To`. A mail that fails is logged, and the message stays in the admin.

With tenants (`cms.tenancy`, or a site of `site.tenants`) the address must be the verified email of a member who may read the messages, as the file of `cms.users` gives it with `emailVerified`: another one is a 422 as it is saved, and once the member has left or may no longer read them, nothing is mailed and the log says so. Without tenants it may be any address.

@include samples/cms/forms-config.ts

**A full form.** A form at 10,000 messages, or a site at 50,000, refuses new ones and never drops an old one for them; posts at the same instant can pass the limit by a few. When the form or the site reaches 80 %, and again when it is full, `settings.formsTo` gets one mail and the log one warning, whatever number of posts follow (a mail that fails is tried again with the next one); a mark is told again once the count fell 10 points below it. The page of the form says how many messages it holds and warns from 80 %. Choose "Spam" there and press "Delete all shown" to make room.

**Who reads them.** The page of a form in the admin lists its messages, marks them done or spam and deletes them. That asks `Cms::collections`, which the [shipped policies](#roles-and-policies) give admins and editors. No public route reads a message. The address of the visitor is not stored.

**How long they are kept.** The task `cms:purge`, every night, deletes a message 365 days after it came, and one marked as spam 30 days after. A delete in the admin is for good and leaves a row in the [audit log](#the-audit-log). A form is deleted once it holds no message. An [export](#suspend-export-and-delete-a-site) of the site holds the messages, and a delete of the site removes them. A message is no entry, so it counts in no limit of a [plan](#plans-and-usage); the post counts as a request.

### Comments

Visitors comment on the entries of the collections you choose. [Comments](/cms/comments) goes through it step by step; [`useComments`](#usecomments) reads them and [`CmsComments`](#cmscomments) draws them with their form.

**The setting.** "Comments" on the settings page, `comments` of `PATCH settings`, is `{ collections, guests }`: the names of the collections whose entries take comments, those of the app and those made in the admin, and whether a visitor without an account may send one. No collection takes comments without it. A form has no entries and is refused, and an access token does not change the setting. Entries with the field `comments: false` are closed: their comments stay on the page and no new one is taken. Add the field to the schema of the collection, as a `boolean`, if editors are to switch it.

**What waits and what is shown.** A comment is `pending` until a member approves it. It is shown at once when its sender is signed in and either may `Cms::collections`, or is trusted: it has a `name` in the file of [`cms.users`](#cmsuser-cmsusers), and the last thing a member did with its comments on this site was to approve one under that name. Marking a comment as spam ends the trust, as taking one back does, until a member approves one again; deleting what was marked does not bring it back. An account that changed its name waits again, and a comment keeps the name it was approved with. A guest's comment always waits, since anyone can write the name of someone who is trusted. Who sends a comment is the user of the session and never what the post says, and a name from `cms.users` stands in place of the one in the post. A site that takes comments from accounts alone shows a link to `auth.redirect.login` above the form.

**What a comment holds.** Up to 4,000 characters: paragraphs, line breaks, `*emphasis*` and `**strong**` up to 4 deep, `[a label](https://…)` and an `http` or `https` address alone. Every link has `rel="nofollow ugc"`, and a label that reads as an address is replaced by the address the link opens. Everything else, HTML and images among it, stays the text it is. A name has up to 80 characters and a letter or a digit among them. Characters nobody sees, such as a zero-width space or one that turns the direction of the text, are taken out of both; a text keeps those that join letters and emoji.

**Answers.** An answer to a comment joins its thread, which has one level: an answer to an answer stands beside it. Only a comment that is shown can be answered. A comment that has answers keeps its place when it is deleted, as "This comment was deleted" without its name and its text, and goes with the last of them.

#### `POST /api/_cms/comments/<collection>?entry=<id>`

Stores a comment on an entry, with `&parent=<id>` an answer. It takes `{ name?, text }` as `application/json`, `multipart/form-data` or `application/x-www-form-urlencoded`, needs no session and answers 201 `{ "status": "pending" }` or `{ "status": "approved" }`:

@include samples/cms/send-comment.sh

A browser that posts the form itself is answered with pages, as by a [form](#forms).

| Refused                                                                                                                                                                                 | Status |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| a body that is no object, or a post that fills `_website`, a field no visitor sees                                                                                                      | 400    |
| no session, on a site that takes comments from accounts alone, or no pass of the `basicAuth` rule of the entry's page                                                                   | 401    |
| a request from another site, by `Sec-Fetch-Site` or `Origin`, an address the page's `ipRestriction` refuses, or a closed entry                                                          | 403    |
| an entry the sender may not read (a draft, one in the trash, one of another site or of a collection closed to the sender), a collection without comments, or a parent that is not shown | 404    |
| a body over 64 KB                                                                                                                                                                       | 413    |
| another `content-type`                                                                                                                                                                  | 415    |
| an empty or too long text or name, or another field                                                                                                                                     | 422    |
| the sixth comment of a sender in a minute, or the 51st in a day (UTC)                                                                                                                   | 429    |
| a comment that would wait while 3 of its sender wait on the entry, or 10 on the site                                                                                                    | 429    |
| a suspended site, an entry that shows 2,000 comments or a site that shows 50,000                                                                                                        | 503    |
| a comment that would wait while 200 wait on the entry, or 5,000 on the site                                                                                                             | 503    |

The sender, the same comment sent twice and the origin check are as for a form. A collection that is made in the admin can be named `comments`: `GET` on this path reads its entries.

**The mail.** `settings.formsTo` gets a mail for each comment that waits, with its text and without a link to open, and one when the comments of an entry or of the site reach 80 % of what it may hold and when they are full, as for a [full form](#forms). Those that wait are counted apart, so they never take the place of one that is approved, and a member or a trusted account still comments when no more may wait.

**Who approves them.** `/comments` in the admin lists the comments of the site, those that wait first, filtered by status, by the name they show or by account, and approves them, marks them as spam and deletes them. It says beside each name whether it is the one of the account or was typed, by a guest or by an account without a name in `cms.users`; in the API that is `typed`, and `user` is the id of the account. That asks `Cms::collections`, which the [shipped policies](#roles-and-policies) give admins and editors.

**The caches.** An answer that showed the comments of an entry has the tag `cms:<tenant>:comments:<collection>:<id>`. Approving a comment, taking it back, deleting it and a comment that is shown at once revalidate it, so the page is right at its next request.

**What is stored and for how long.** A comment has the name, the id of the account and the text, and neither the address of the visitor nor an email. While it waits it also has a hash of the sender, made with the key of the app, which counts how many of one sender wait and is removed when a member judges the comment. The name, the date and the text are public once it is approved. For an account the site keeps the name that was last approved until its last comment is deleted, and, once one was marked as spam, its id alone. To delete what someone wrote, press "Show all of this account" at one of their comments, which finds them under every name, or filter `/comments` by the name of a guest, and press "Delete all shown"; a delete is for good and leaves a row in the [audit log](#the-audit-log) without the name and the text. The task `cms:purge` deletes a comment nobody approved after 365 days and one marked as spam after 30. Its answers stay below its place, as after a delete in the admin. An approved one stays as long as its entry: comments of an entry in the trash are hidden and come back with it, and are gone once it is deleted from the trash. The comments of an entry that is a file stay when the file is removed, until you delete them. An [export](#suspend-export-and-delete-a-site) of the site holds the comments, a delete of the site removes them, and no import brings them back.

### Singletons

A collection made in the admin as a singleton ("One entry" at `/collections`) holds one entry with the id `main`: a create without an id makes it, and one with another id answers 409 `header is a singleton; its one entry is header/main`. A collection that holds another entry is not made one: 409 `events holds 1 entry beside events/main; a singleton holds events/main alone`. Its queries and writes carry the tag `cms:<tenant>:settings` beside its own.

A write of the admin, the write API or [`cmsEntry`](#cmsentry) expires the tag `cms:<tenant>:<collection>` before it answers, so the next read of its process sees it; when that fails the write stands, the error is logged and the announce expires it.

Once the batch has committed, never inside it, the write enqueues the task `cms:announce` with `{ tenant, collection, id, version }`. It revalidates `cms:<tenant>:<collection>` and `cms:<tenant>:<collection>:<id>` with `{ mode: "expire" }`, then sets the row's `announced_version` to the version, where it is lower. A delete has no row left to mark: its batch adds a row to `cms_deletes` with the row's `announced_version`, which the announce removes once the tags are revalidated and the events of the writes it had not announced are told. Each step is safe to repeat, and only the tags and the database can fail an announce. What else fails is kept on its own and holds back nothing: a [search index](#search-at-run-time) that cannot be asked for as a row in `cms_search_asks`, which each sweep asks again until one succeeds; a [webhook](#webhooks) no queue took and an event a listener refused as rows in `cms_retries`; and the rebuild of [a static site](#the-admin-of-a-static-site) as the key `cms:rebuild` of the `data` storage.

An announce tells the [webhooks](#webhooks) an event for each write after `announced_version` up to the version, in order, and emits the newest of them as an [app event](/events). An event is decided by the revision of that write's version and the one before it at the moment of that write, so an announce that runs late emits what each write did. `cms.published` with `{ tenant, collection, id, version, path, previousPaths }` when visitors read the entry the write left: a publish, the sweep's move of a scheduled entry, a save or a restore of a published one. `cms.unpublished` with the same payload when the write took from visitors an entry they read: an unpublish, an archive or the trash. An entry whose `unpublish_at` passed is told as `cms.unpublished` too, once, also when it was public only between two sweeps, and not when it never was, with the version it had then and the time of its `unpublish_at`: by the sweep, or by the announce of an unpublish, an edit, an archive or the trash that came before the sweep and has no event of its own. In a mixed collection visitors read a file entry wherever they do not read the row over it: the unpublish or archive of a published edit of a file entry, or the sweep's announce of one past its `unpublish_at`, emits `cms.published`, since visitors read the file entry again; the trash of a file entry writes its hidden row, so it emits `cms.unpublished`: the file entry stops being public. A write that leaves what visitors read as it was emits nothing, unless they read its row: a draft saved or trashed, a publish scheduled, a scheduled entry unpublished before its time, a second unpublish, a draft edit of a file entry. A synchronous listener gets the newest event of an entry and never an older one after it: it may miss a `cms.published` that an unpublish followed at once, and never the state the entry ended in. An `unpublish_at` that passed counts as later than the write whose version it has, and the sweep reads an entry past its `unpublish_at` again before it announces it. The app event comes last: the announce keeps it and marks the version as one write, posts the rebuild hook and then emits it, so a listener that throws or is slow holds back no webhook, search index, rebuild or other entry.

`path` is the address visitors read the entry at, in `cms.unpublished` the last one they read it at, and `null` for an entry without a page. `previousPaths` lists the other addresses they read it at between the write before and this one, oldest first: each now answers a redirect, a 404 or another entry. It is `[]` when no address changed, so `[path, ...previousPaths]` is every address the event changes:

| Visitors read the entry at `/b` (in the last row: at `/a`); its file, where it has one, is at `/a` | Event             | `path` | `previousPaths` |
| -------------------------------------------------------------------------------------------------- | ----------------- | ------ | --------------- |
| a save that leaves the path as it is                                                               | `cms.published`   | `/b`   | `[]`            |
| a save with the path `/c`                                                                          | `cms.published`   | `/c`   | `["/b"]`        |
| a save that takes the path away, with no file                                                      | `cms.published`   | `null` | `["/b"]`        |
| an unpublish, an archive or an `unpublish_at` that passed, over the file                           | `cms.published`   | `/a`   | `["/b"]`        |
| the trash over the file, or any of these ends with no file                                         | `cms.unpublished` | `/b`   | `[]`            |
| the first publish of an edit that moves the file to `/b`, also a scheduled one                     | `cms.published`   | `/b`   | `["/a"]`        |

A draft or an entry in the trash that gets a new path emits nothing. A listener gets only the newest event, so its `previousPaths` also lists the addresses of the events that one stands for: those of the same announce, and one a listener refused before. A deploy that changes the path of a file emits nothing. A webhook kept by a build before `previousPaths` existed is sent again with `previousPaths: []` and the `path` it had, so for such an event of a move the list misses the address left: revalidate more widely once while upgrading.

A listener that drops every page a `cms.published` changes; an unpublish, an archive or the trash emits `cms.unpublished`, so an entry that stops being public needs a second listener of that event with the same `run`:

@include samples/cms/revalidate-moved.ts

A synchronous listener that throws is logged, `cms: a listener of cms.published failed for posts/a of site a; cms:due emits it again in 1 minute`, and `cms:due` emits the event again after 1, 2, 4 minutes and so on, at most an hour apart. A later event of that entry takes its place, with waits of its own, and is emitted once the listeners are done with the one before, or after a minute by `cms:due`; the older one is not emitted again. Each try runs every synchronous listener of the event again, also those that had taken it, so give `queue: true` to a listener that takes long, and let every listener take an event twice: when one queued listener is taken and another is not, the event is emitted again and queues both. An event that fails for 24 hours is given up: `cms: gave up on the listeners for posts/a of site a after 24 hours; cms.published of version 8 was not emitted`. A queued listener runs later, with the retries of the queue where it has them, and no announce emits its event again. A queue keeps no order, so a listener with `queue: true` may get an older event after a newer one: compare `version`, or read the entry.

The module adds the task `cms:due` to `scheduledTasks` at `"* * * * *"`, after the app's own tasks of that expression. Each minute it activates the sites whose [signup](#signup) was cut short, then moves each `scheduled` entry whose `published_at` has come to `published`, through the same batch, so an edit at the same moment wins or loses as a whole; announces each entry whose `unpublish_at` has passed since the last sweep, which stays in its status, hidden by the read gate; then runs `cms:announce` for every entry whose `announced_version` is behind its version, every delete left in `cms_deletes`, every menu write left in `cms_menu_writes` and every change of a media file left in `cms_media_writes`: a queue run lost after the commit is announced within a minute. A page read after `published_at` shows the entry without waiting for the sweep; a cached one shows it at most one sweep late. `cms:due` runs under `withLock("cms:due")` with a 60-second lease, so of several instances one sweeps at a time; a sweep stops taking steps 10 seconds before the lease ends and the next minute's sweep does the rest. The announces leave time for the steps after them, so a backlog stops none: 10 seconds for the rebuild hook where one is set, 5 for the webhooks with `@hamur/notifications`, 5 for what entries still owe and 10 for the search indexes with `cms.search.collections`. The lock needs the `data` storage mount on a driver with an atomic increment, and the sweep keeps there where its announces of expired entries stopped, the time it last finished or the last entry it announced (entries of one `unpublish_at` in the order of tenant, collection and id), and writes it only while the lease holds. It waits at most 3 seconds for the listeners of one event; those go on apart from it, and the events after it in that part of the sweep are emitted by the next ones, so a listener that never ends holds up neither the rest of the sweep nor the next one. An announce that fails stops no other entry or site: the log says `cms: posts/a of site a could not be announced; cms:due tries again in 1 minute`, and the sweep tries that entry again after 1, 2, 4 minutes and so on, at most an hour apart, until it succeeds; the webhook of an `unpublish_at` that passed is then sent with the version and the time of that end, also when the entry was written again meanwhile. When the database cannot keep the failure either, the sweep ends there, `cms: the sweep stopped at posts/a of site a, whose failure could not be kept`, and the next one goes on from that entry. Then it keeps the [search indexes](#search-at-run-time): it asks for those that are missing or out of date and deletes replaced files. Last, in the time that is left, it drops at most 100 ended uploads of the [media library](#the-media-library). On [the admin deployment of a static site](#the-admin-of-a-static-site) it `POST`s `cms.rebuildHook` once for everything it announced. On a preset that runs no scheduled tasks (`runsScheduledTasks` of `hamur/kit`), `cloudflare-pages` and the static presets among them, nothing is scheduled.

### Preview links

A preview link shows one entry's latest row, in any status, to whoever holds it, without a sign-in. It is the address of a page that shows the entry with `cms-preview=<collection>/<id>` in its query, signed with `signURL` for the tenant (`base` without tenants) and the same entry:

@include samples/cms/preview-link.ts

It opens its entry at any page of the site that reads it: the entry's own, a list of entries, or the page that shows an entry of a data collection.

In the admin, the page of an entry has the field "Page that shows this entry" and the button "Share preview", which makes a link of 24 hours. The field starts with the entry's own page: its `path` below `app.baseURL`, through [`localePath`](/api-reference/i18n#localepathevent-to-code) when the app uses `@hamur/i18n` and the entry's `locale` is one of `i18n.locales`, on that locale's domain with `locales[].domain`. For an entry without a `path`, or to show it on another page, paste the address of the page there as the browser shows it. The link has the closing slash `app.trailingSlash` asks for, so no redirect breaks its signature. It shows the entry as it is saved at the time of each visit, so a save made later is seen too.

The link of a `GET` or `HEAD` is checked before static files and every cache, in the tenant source's `gate` with `cms.tenancy` and in the `request` hook without it, and the check reads no table. With a valid link the request, and the calls it makes in process, read the entry as it is stored and every other entry as a visitor does; a hidden or trashed entry stays out. A row of `cms_redirects` at the path does not redirect it. It goes through [`bypassCache`](/api-reference/server#bypasscache), so it reads and writes no cache and answers `Cache-Control: private, no-store`. It sets no cookie, the payload has no `draft`, and no edit markup is written. A call the browser makes later carries no signature and reads as a visitor. No link opens a page of the admin.

A link that is changed, expired, or opened at another path or on another tenant's host than it is signed for reads as a visitor's request, with no error: a link of tenant A opened on tenant B's host shows B's published page.

On `netlify` the CDN answers a page under an `isr` rule before the server runs, so a preview link shows the published page there. On `vercel` it does too, unless the rule's `cache.allowQuery` is `true` or lists both `signature` and `expires`. Give such a page `swr` or `cache` instead.

### Live preview

"Live preview" in the editor opens the page that shows the entry in a frame beside the form, with what is in the form: each keystroke goes to the frame as a message, and nothing is stored. It is the page the field "Page that shows this entry" names, the one "Share preview" links to.

- **Draft mode.** Opening it asks the server whether the member may read the entry (`Cms::readDrafts`) and turns on [draft mode](/api-reference/server#usedraftmode-draftmode-draftmodeoptions) in that browser, so the page shows the entry as it is stored, in any status, and writes the [edit markup](/api-reference/content#contentrenderer). A draft request reads and writes no cache. "Close preview" turns draft mode off; a member who leaves the editor without it keeps draft mode for at most a day. It holds for the site the member opened it on, no other tenant. Whatever else your app shows to a draft request (`useDraftMode(event).enabled`, `ctx.draft`) it shows to this member too, so check a permission where that matters.
- **A component** goes to the frame once the server has checked it, as [a page that reads the entry](#the-admin) has it: without the props its `propsSchema` does not declare, and not at all when the schema refuses one. A component whose props cannot be checked, as it gives no JSON Schema, shows as it is stored; a new one, or one with other props, does not, as no save takes it. The editor asks for what it has not asked for yet in one request, 300 ms after the last key and at most a second after the first; text alone needs none. Until the answer, the page keeps the body it shows, and a click on a block of it does nothing.
- **A click** on an element of the entry in the page goes to its field in the form. `ContentRenderer` marks the body and each of its blocks; mark any other field with [`editAttrs`](/api-reference/content#editattrs):

@include samples/content/react/edit-attrs.tsx

- **"Edit in place"** makes the element that is clicked editable on the page: a text or long text field, a paragraph or a heading of the body. Enter, Escape or a click elsewhere ends it. Any other field, and a text inside a list, a table or a component, is edited in the form. What is typed on the page comes back into the form as text or as Markdown nodes, never as HTML: of what is pasted the bold, italic, strikethrough, code, links and images stay, and a style or a handler never does. "Save" stores it, with the same checks, permissions and version as any other edit.
- **After a save** the page in the frame loads again, so it shows what the server makes of the entry. A save that changes its `path` opens it at the new address.

Until then the page shows an edit where it renders the entry itself: the entry of `useContentPage`, `useAsyncData` or a read, which the UI library renders again, or, on a page without an app in the browser, the marked elements. What the server worked out from the entry, such as a table of contents, follows with the save. A component that is not on the page yet loads its script first; on a page without an app its content alone is shown until the save.

The frame and the admin are on one address, and each drops a message of another origin or of another window. A page that answers on another address, such as a locale with a domain of its own, is refused with 409 and opens through "Share preview" instead. A page that its own headers keep out of a frame (`x-frame-options: DENY`, `frame-ancestors 'none'`) stays empty, and the panel says so: allow `'self'`. Under `server.csp.trustedTypes` an edit in place pastes plain text.

A request without draft mode gets no edit markup and no script of `@hamur/cms`. The admin deployment of a static site has no live preview, as it renders no page.

### Translations

With [`@hamur/i18n`](/i18n) in `use`, an entry can be made the translation of another: its `translation_of` is the id of the first entry of the group, which is the source of all the others. Each is an entry of its own, with its own path, status, dates, versions and [review](#review), in one of `i18n.locales`. Without the module nothing here applies: a `translationOf` answers 409 `Translations need @hamur/i18n in the app`.

The editor lists the entry in every locale under "Translations":

| State                                         | Meaning                                                                                                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `missing`                                     | no entry in that locale; "Translate to fr" makes a draft with the fields, the body and the path of the entry as it is saved                                                                     |
| `in the trash`                                | only one in the trash, which keeps its path; "Restore fr" takes it out. To start again, delete it for good first                                                                                |
| `draft`, `scheduled`, `published`, `archived` | the status of the entry there, with a link to it                                                                                                                                                |
| `source`                                      | the entry the others are translations of                                                                                                                                                        |
| `out of date`                                 | the fields or the body of the source changed after the translation was last saved; the list of entries says it too                                                                              |
| `no longer a locale`                          | `i18n.locales` does not have it any more; the entry stays and is read and edited as before, but has no page: it is in no sitemap, feed, `/llms.txt` or `<path>.md`, and no redirect leads to it |

A new path, a publish, an unpublish and the trash are no change of the source, nor is a save that changes nothing. Any save of the translation takes the mark away, so one that needed no change is saved as it is. A source in a file has no such date: its translations are marked only after an edit in the admin.

An entry without a `locale` is in `i18n.defaultLocale`, and its page is the one of that locale. A group has one entry per locale: of two people who translate at the same moment the second gets 409 `posts/hello has an entry in fr already`, and so does a restore of a translation another one replaced. Whoever may create an entry and read the source may translate it. A source in the trash answers 409 `posts/hello is in the trash; restore it first`, and a locale the app does not have 400 `locale must be one of i18n.locales, en, fr (got "de")`. When the source is deleted for good, its translations stay a group, and a new translation of another group with its id answers 409 `posts/hello is the source of other translations; choose another id`.

A page reads one language with [`.locale(code)`](/api-reference/content#collectionquerybuilder). With `settings.localeFallback`, a switch of the settings page that is off at first, it also gives each entry of the default locale that has no published translation in `code`:

@include samples/cms/translations.ts

The sitemap names the published entries of a group as `alternates` of each other, with the `language` of each locale as `hreflang` and the default locale as `x-default`; a draft is in none. Over HTTP a translation is made with `translationOf`:

@include samples/cms/translate.sh

### Outputs at run time

On a server preset the build writes no file of a collection with `store: "db"`, mixed or not. No output has an entry of a collection that [not everyone reads](/content#who-may-read-a-collection), for a member either. The module's request step answers those outputs per site, over the page collections of `content.config.ts` and those the site made in the admin, after its redirects, none of which hides one, for `GET` and `HEAD` below `app.baseURL`; any other request passes on:

- **`<path>.md`**, with `content.raw` on: `/index.md` is `/`, and a published entry with that path in a page collection with `store: "db"` answers `text/markdown; charset=utf-8` with `stringifyMarkdown(entry.body)`, for a file entry of a mixed collection too. A path no such entry has passes on to the app.
- **`/llms.txt` and `/llms-full.txt`**, when `content.llms` is set; the build then writes neither file. The sections keep their order, and after them comes one per page collection the site made in the admin, by name, titled with its label; one that lists no entry is left out. A section over a collection without `store` lists the pages the build read, one over a db collection runs its query, `where` included, for the site. The links use the site's own origin. The heading and quote are `content.llms.title` and `description` on the base site, and a tenant's `site.name` and `site.description` where it has them. `content-type: text/plain; charset=utf-8`.
- **The sitemap**, with `seo()` in `use`: a paged sitemap source (`addSitemapSource` of `@hamur/seo`) of every published page of those collections, `loc` its path and `lastmod` its `published_at`. A page whose [translations](#translations) are published too has them as `alternates`. A static build has no such source: its sitemap lists the pages it prerenders.
- **Feeds**, listed in the site's `cms_tenants.settings.feeds`: `{ path, collections, format?, title?, description?, limit? }`. Each answers `feed()` of `hamur/server` with the latest `limit` (default 50, at most 500) published entries of its collections together, newest first: `title` the entry's `title` (else its path), `link` its path, `published` its `published_at`, `description` its `description`, for an edited file entry of a mixed collection those of its file where the edit changed neither. Its `title` defaults to the site's name, its `description` to the site's description. A collection the site no longer has is skipped and logged once: `cms: feed /feed.xml of site a lists collection "x", which this site does not have`. The [settings page](#the-admin) of the admin edits the list, and a save shows on the next request of the instance that took it and within 30 seconds on every other, since each instance keeps a site's feeds that long and a request of no output reads nothing for them. A `path` is saved as a browser asks for it, so `/güncel.xml` becomes `/g%C3%BCncel.xml` and `/a/../feed.xml` becomes `/feed.xml`, and the checks compare that form. It answers 422 with the first problem of the list, such as `settings.feeds[0].limit must be a whole number from 1 to 500 (got 0)`, or `settings.feeds[0].path "/api/feed.xml" is served by Hamur or the CMS; choose another` for a path under `admin.path`, `/api/` or `/_hamur/`, or `/llms.txt`, `/llms-full.txt`, `/sitemap.xml` or `/robots.txt`. A path the app answers itself, with a page of its own, a server route (one at a catch-all `/**` too) or a public file (`updates.html` and `updates/index.html` at `/updates` too), answers 422 `settings.feeds[0].path "/about" is answered by the app; choose another`; a page whose match takes a parameter (`/:slug`, or a catch-all `/**`) does not count, and the feed answers first. A feed saved before the app answered its path is left out, and the app answers; as for any stored feed a save would refuse now, the reason is logged once: `cms: a stored feed of site a is not served: settings.feeds[0].path "/feed.xml" is answered by the app; choose another`.

Each is a cached function (600 seconds, no `swr`) keyed by the site's tenant id with the hash of its address and name that [every cache key of a tenant](/api-reference/storage-details#route-rules) holds, then its origin, and those that write text of an entry (`<path>.md`, `/llms.txt`, `/llms-full.txt` and the feeds) by the [blocks](#the-admin) of the build too, so a deploy with a changed `propsSchema` answers none of the old ones. It is read without the visitor's cookies, so a draft never reaches it, in draft mode or through a [preview link](#preview-links) too, and a page an access rule of `routeRules` protects (`basicAuth`, `ipRestriction`) is in none; a feed reads on past such pages, 10,000 rows at most, until it holds its `limit`. It is tagged `cms:<tenant>:<collection>` for each collection it read, and a feed `cms:<tenant>:settings` too, so a write's `cms:announce` shows on the next request.

A `u` or a `math` node, which Markdown has no syntax for, is written as its text: a `u` as its children, a `math` as its source. An entry that cannot be written for another reason never fails an output: that output leaves it out (`<path>.md` is the app's 404), serves the rest and logs it once per version of the entry, `cms: entry "posts/a" is left out of /llms-full.txt: …`; a search index does the same, `… is left out of the search index of "posts": …`. A database that does not answer fails the whole output.

### Search at run time

`cms.search.collections` gives collections with `store: "db"` the search index of [`content.search`](/api-reference/content#searchcollection) on a server preset: the same sections, terms and ranking, one index per site and collection. `useSearchCollection("posts")` and `searchCollection(event, "posts", query)` are called as they are for a collection of files, mixed ones too.

- The task `cms:search` with `{ tenant, collection }` builds the index and stores it with `@hamur/blob` as `<tenant>/search/<collection>/<hash>.json`, beside `<hash>.entries.json`, the ids and locales of its entries, which is never served. Each `cms:announce` of an entry of the collection, those of `cms:due` among them, marks the collection as wanted and enqueues it once it has revalidated the tags.
- A burst of publishes builds once: a run takes `withLock("cms:search:<tenant>:<collection>")`, waits 10 seconds (less when the server stops) and then reads the entries. A publish that comes after that read gets one more run. A run clears only the mark it found before it read the entries, once it has stored the index and revalidated the tag, so the mark of a run that was killed, failed or took longer than 120 seconds stays, and `cms:due` asks again once it is 5 minutes old.
- The index holds what a visitor reads: no draft, no scheduled entry before its time, no page that an access rule of `routeRules` (`basicAuth`, `ipRestriction`) protects, and no entry without a `path`.
- `/_hamur/cms/search/<collection>.<hash>.json`, below `app.baseURL`, answers the file with `cache-control: public, max-age=31536000, immutable`. Any address that names no index the request's site serves now is 404. A replaced file is served for one more hour, since a page that is still open asks for the one it was rendered with, and then deleted; when the new index lacks an entry the old one had (unpublished, trashed, newly protected), the old file is 404 as soon as the new one is stored, also when an entry of another locale keeps the same path. A copy that a browser or a CDN holds is not recalled.
- A page the server renders carries the hash of each index of its site in its payload, and `useSearchCollection` fetches that file. The page is tagged `cms:<tenant>:<collection>`, which a run revalidates after it stored a new index, so a cached page names it on its next request. A prerendered page carries no hash, nor does a page whose index could not be read, and a search on it rejects with [`HAMUR_E7123`](/errors/HAMUR_E7123).
- Each index is stored with what it was built from beside the rows: the access rules of the build, the file entries of a mixed collection, the [blocks](#the-admin) of the build (the JSON Schema of each, and the file of its `propsSchema` with all it imports: a file of the app by its text, a package by its `package.json`) and the format of the index. `cms:due` asks for a run, for each active site and collection, when the index is missing, was built from others or has such a mark, so a first deploy, a new access rule, a changed file, a changed `propsSchema` and a run lost to a restart heal without a publish: up to 100 runs a minute, those with a mark first, and the same index again after 10 minutes at the earliest. A sweep that does not get to every site goes on after the last one in the next minute. Before its first index is stored a site's search finds nothing. On a preset that runs no scheduled tasks, start the run yourself with [`runTask("cms:search", { tenant: "base", collection: "posts" })`](/api-reference/server#runtask-taskname-taskpayload-taskresult-taskpayloadargs-tasktypes-hamurtasks); `base` is the site without tenants.
- An index built under other access rules than the running build's is never served: its file is 404 and a search finds nothing until the next run has built it again. A changed password or address range is not another rule.

An index larger than `cms.search.maxBytes` (8 MiB) is not stored. The message is logged, and the admin's dashboard shows it until a run stores an index:

```
cms search index of "docs" for site "a" is 9.1 MiB, over cms.search.maxBytes (8 MiB); the previous index stays
```

When the previous index holds a page that is no longer readable, or was built under other access rules, it is withdrawn instead: its file is 404, a search finds nothing, and the message ends `; the previous index is withdrawn, as it holds a page that is no longer readable`.

The lock and the hash are in the `data` storage mount, which needs a driver all instances share. On a static preset the option does nothing: list the collection in `content.search`, whose index the build writes.

### The admin

The admin is mounted at `cms.admin.path` (`/admin`) on every site's own host. Every path below it answers one HTML page, the shell, which loads the admin's prebuilt script: it is built on `@hamur/ui-web` and ships inside `@hamur/cms` (`admin-dist/`), its chunks served at `/_hamur/cms/admin/<name>.<hash>.js` with `cache-control: public, max-age=31536000, immutable`. It is never part of the site's own client, and it is the same in an app of any adapter. Its script carries the request's nonce, `event.context.nonce`, when the app sets one. A static build serves no admin; its admin is [a deployment of the same app on a server preset](#the-admin-of-a-static-site).

- Every answer below `<admin.path>` carries `content-security-policy: frame-ancestors 'none'`, so the admin is never framed. It is added after the route rules as a policy of its own: a policy the app sets on `/**` stays whole beside it (`default-src 'self', frame-ancestors 'none'`), and a browser enforces both.
- A request without a session is a 302 to `<admin.path>/sign-in?redirect=<the path asked for>`, which sends on to the app's sign-in page, `auth.redirect.login` of `@hamur/auth`, with the same `redirect`. A signed-in user (the session's `user.id`) who is not in `cms_memberships` for the request's site gets 403 `You are not a member of this site.`
- Every answer of the admin is `cache-control: private, no-store`.

| Page                                                                                                                                        | Path below `admin.path`          |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| the dashboard: entries edited last, scheduled, waiting review, and the search indexes that could not be stored                              | `/`                              |
| the entries of a collection                                                                                                                 | `/c/<collection>`                |
| an entry                                                                                                                                    | `/c/<collection>/<id>`           |
| the versions of an entry, what changed between two of them, and a restore                                                                   | `/c/<collection>/<id>/revisions` |
| a new entry, created by its first save                                                                                                      | `/new/<collection>`              |
| the messages of a [form](#forms)                                                                                                            | `/c/<form>`                      |
| the collections of the app and those made here                                                                                              | `/collections`                   |
| the [comments](#comments), for a member who may `Cms::collections`                                                                          | `/comments`                      |
| the menus, each a tree of items                                                                                                             | `/menus`                         |
| the redirects                                                                                                                               | `/redirects`                     |
| the [trash](#the-history-of-an-entry): the entries in it, of every collection                                                               | `/trash`                         |
| the [audit log](#the-audit-log), for a member who may `Cms::settings` and `Cms::users`                                                      | `/audit`                         |
| the users: the members, the invites that wait for an answer, and a new one                                                                  | `/users`                         |
| the settings: feeds, [time zone](#dates-and-the-time-zone), [locale fallback](#translations), [form mail](#forms) and [webhooks](#webhooks) | `/settings`                      |
| a page of an [extension](#extensions-of-the-admin)                                                                                          | `/<its path>`                    |
| the sites of the user, on the base host with `cms.tenancy`                                                                                  | `/sites`                         |
| the sites made at run time, on the base host for the platform role                                                                          | `/platform`                      |
| [the setup](#the-first-setup) of a new site, 404 once it is done                                                                            | `/setup`                         |

A list shows 50 entries a page, newest first by `updated` or `published` (an entry never published sorts by its creation), filtered by status (or the trash), author, locale and a text its `title` holds in any case. Entries selected together are published, unpublished or moved to the trash one write each: an entry whose write fails, a 409 among them, keeps its row with the message.

The form of an entry is built from the JSON Schema of its collection, as `content.config.ts` gives it (the schema's input, draft 2020-12):

| Field     | JSON Schema                                                                  | Control                                                                                    |
| --------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| text      | `{ "type": "string" }` (`maxLength` up to 200)                               | an input                                                                                   |
| long text | `{ "type": "string", "x-hamur-cms": "textarea" }`, or a `maxLength` past 200 | a textarea                                                                                 |
| rich text | `{ "type": "array", "x-hamur-cms": "markdown" }`                             | the block editor                                                                           |
| number    | `{ "type": "number" }` or `"integer"`                                        | a number input                                                                             |
| boolean   | `{ "type": "boolean" }`                                                      | a switch                                                                                   |
| date      | `{ "type": "string", "format": "date-time" }` or `"date"`                    | a date and time in the [site's zone](#dates-and-the-time-zone), or a date                  |
| select    | `{ "enum": [...] }`; `{ "type": "array", "items": { "enum": [...] } }`       | a select; a multiple select                                                                |
| media     | `{ "type": "string", "x-hamur-cms": "media" }`                               | a file of the [media library](#the-media-library), by its id                               |
| reference | `{ "type": "string", "x-hamur-cms": { "reference": "<collection>" } }`       | a select of the collection's entries, the 1000 changed last of a larger one, which it says |
| repeater  | `{ "type": "array", "items": { "type": "object", "properties": { … } } }`    | a list of sub-forms, moved, removed and added                                              |
| group     | `{ "type": "object", "properties": { … } }`                                  | a fieldset                                                                                 |
| its own   | `{ "type": "string", "x-hamur-cms": "<field type>" }`                        | the element of an [extension](#extensions-of-the-admin)                                    |

A field the form cannot render (`$ref`, `oneOf`, `anyOf`, `allOf` and the like) shows its value as JSON with the note `This field is edited in code`, and keeps it. So does one whose `x-hamur-cms` names a field type that no extension of the site has, with the note `No extension of this site has the field type "acme-color"; the value is kept as it is`. A key of `data` the schema does not name is kept as it is.

The body of an entry of a `page` collection and every rich text field are edited in the block editor, which holds the Markdown AST of `hamur/markdown`. "New entry" opens it on an entry that is not there yet, filled with the defaults of the schema; its first save creates it.

- **Blocks**: paragraph, heading, bulleted, numbered and task list, quote, code, table, image, thematic break, and each Markdown component of `components/content/`, a layer's too, that exports a `propsSchema`. One that requires a prop its form cannot render, such as a list of strings without a `default`, is not offered, and a block of it an entry has already stays.
- **In a text**: bold, italic, strikethrough, code, links, images and components. A link is a path or an `http`, `https`, `mailto`, `tel` or `sms` URL, an image a path or an `http` or `https` one. "Choose from the library" beside the URL of an image lists the pictures of the [media library](#the-media-library), takes a new one too, and fills in `/_hamur/cms/media/<id>`, which follows a replace.
- **Keys** (Command on a Mac where it says Control): Control+B, I, E and K for bold, italic, code and a link, Control+Shift+X for strikethrough, Control+Z and Control+Shift+Z to undo and redo, Alt+Shift with the up and down arrows to move a block and with the right and left ones to nest an item or take it out. Alt+F10 goes to the toolbar, whose tools act on the text or block you came from, the arrows move in it and Escape goes back. Tab leaves the text.
- **Pasted HTML** keeps the elements listed here with their `href`, `src`, `alt` and `title`; of any other element its text stays, and a script or a style leaves nothing. An image or a component in a text that is cut or copied in the admin is pasted whole, until the page is loaded again.
- **"Markdown"** shows the source of the document in place of its blocks, and the blocks again. On the `bun` preset and under `hamur dev` it is edited, and the live preview follows it; on any other preset, whose server cannot parse Markdown, it is read-only. What you do not edit is stored as it was, also where Markdown has no text for it, such as the `id` of a heading. A source that does not parse stays as you typed it with the line and the reason (`Line 3: ::callout is not closed; add a line :: after its body`), and the entry is not saved until it is right. It takes what the editor takes and no more: a block of raw HTML, a link or an image of another scheme, an `on*` attribute, a component that is no block and a prop its `propsSchema` does not declare are refused the same way, also in a rich text prop of a component, unless the entry holds them already. HTML within a line is text. `{{ $doc.title }}`, `$x$` and a first `---` are text here, as an entry has no frontmatter. The `markdown` options `autolinks`, `hardSoftBreaks` and `wikiLinks` of the app hold, and no plugin runs.

Leaving the page of an entry with an edit that is not saved asks first, so does "Reload" after another member saved the entry.

A save the server refuses shows each of its issues beside the field it names: an input of the form, a prop in the form of its block, or the block itself.

A component is a block of the editor by its schema. The form of its props is built from the JSON Schema of `propsSchema`, with the fields of the table above, and its content is edited inside it. An export that is no [Standard Schema](https://standardschema.dev) fails the build with `HAMUR_E7127`. A `.vue` or `.svelte` component keeps the schema in a sibling `Callout.props.ts`:

@include samples/cms/app/components/content/Callout.ts

The page that shows the entry renders a block with the same file, found by its name in kebab case (`callout`, `my-card` for `MyCard`), as for [every document rendered at run time](/markdown#markdown-components), so `ContentRenderer` needs no list. `components` gives a name another component:

@include samples/cms/page.ts

A block carries what its `propsSchema` declares and no more, whatever the schema does with other keys: the names in the `properties` of its JSON Schema, those of `allOf`, `anyOf`, `oneOf`, `then` and `else` and of a local `$ref` too. `children` is the default slot, never a prop. A named slot has a kebab-case name that is no declared prop, nor `children`, `style`, `key`, `ref`, a name that starts with `on` or an attribute that holds a URL (`href`, `src`, `srcset`, `action` and the like), since a renderer gives a component its slots beside its props. A prop is text someone typed: a component of the html adapter escapes it, as the sample does.

A component without a `propsSchema`, one whose schema gives no JSON Schema, and HTML are shown as JSON and kept. A whole document the editor cannot hold, such as one with a `u` or a `math` node, which Markdown does not write, is shown as JSON, read-only, with the node it stops at: `Not edited here: children[1].children[0]: "math" cannot be written as Markdown`.

Every document of an entry is checked again when the entry is read, since the schema can have changed after the save and a row can be written past the admin: the body, an `excerpt` and each AST at any depth of `data`. A prop or a slot the block may not carry is left out, and a block whose props fail renders nothing; its text is in no search index, `<path>.md`, `/llms-full.txt` or feed either. An element on its own in `data`, in a list, in an `{ ast }` or in a prop, is read as a block too, since `MarkdownRenderer` takes it. A value that is no node, such as an element whose props are no object, renders nothing, and an `excerpt` that is neither text nor a document is left out. A key named `body` or `excerpt` deeper in `data` is ordinary data. Of `data` past the bounds of a save the lists and objects are left out; its scalars and documents stay. Of a document past 50,000 nodes and prop values, the bound of a save, the nodes past it are left out. The server logs each once per version of the entry:

```
cms: block "Callout" of entry "posts/a" holds "icon", which its propsSchema does not declare; it is left out
cms: block "Callout" of entry "posts/a" holds a slot "type", which cannot be the name of a slot; it is left out
cms: block "Callout" of entry "posts/a" has props its propsSchema refuses: type: Expected "tip" or "warning"
cms: entry "posts/a" holds a node that is no Markdown element or component; it is left out
cms: entry "posts/a" holds data nested more than 100 deep or of more than 50000 values; its lists and objects are left out
cms: entry "posts/a" holds a document of more than 50000 nodes and prop values; what is past them is left out
```

`/collections` shows the collections of `content.config.ts` as they are and lets a member who may `Cms::collections` make, change and delete the site's own: the label, the type, "One entry", and each field with its name, its kind from the table above or, but for a form, a field type of an extension, its label and whether it is required. A field of another shape is edited as its JSON Schema.

#### Extensions of the admin

An extension adds field types, pages and panels of the settings to the admin. It is a file of the app that `cms.extensions` lists by its path from the app's root, or one a package adds through its module with [`cms:extensions`](#the-hook-cmsextensions), and it default-exports [`defineCmsExtension`](#definecmsextension):

@include samples/cms/extensions/shop.ts

**An extension is code of your app and is trusted as such.** It runs in the admin with the session of whoever is signed in and can do all that this person can. Nothing isolates it, and no extension is added at run time: list only code you would put in your app.

The build runs each file to check it, and bundles all of them with their elements and the CSS they import into one script at `/_hamur/cms/extensions/<hash>.js`, cached as immutable. The admin loads it when it first shows something of an extension. Without an extension there is no script and no request. The build has no DOM, so the class of an element stands in a module of its own that `element` imports. An import of another kind of file, such as a picture, fails the build. `hamur dev` bundles again after a change of any of these files and reloads the admin; it restarts for a file that the definition imports at its top. A static build checks the files and bundles none, as it serves no admin.

The name of a field type and the path of a page have a hyphen, such as `acme-color` and `acme-stock`, as the name of a custom element does. The CMS never gives a field type or a page of its own one (`sign-in`, a page it has, is refused), so a later version takes no name of yours. The build refuses another: `fields["color"] needs a hyphen in its name, such as "acme-color"; a name without one is the CMS's own`, and `pages[0].path "stock" needs a hyphen, such as "acme-stock"; a path without one is the CMS's own`.

The elements are custom elements, which the admin defines and creates itself:

- **A field type** renders each field whose schema names it in `x-hamur-cms`, in `content.config.ts` as in a collection made in the admin, where it is a kind of field too. The admin sets `field`, then `value`, and reads `value` after an `input` or `change` event that bubbles out of the element. The value has to be JSON; `undefined` leaves the key out. The server checks each save by the schema of the collection, whatever the element gave, and shows a refusal beside the field. A collection made in the admin takes the field type with the `type` of its `schema` alone. When a later version of the extension gives that `type` another value, a field that is there keeps its own until it is changed itself, so the rest of the collection still saves. A field [another member edits](#who-else-has-an-entry-open) is read-only here too: the admin keeps keys, clicks and pastes from the element and marks its inputs, also those in an open shadow root, so the element does nothing for it. The member who edits it holds it from the caret in it or its first `input` or `change` event until the value is saved.
- **A page** is at `<admin.path>/<path>` and has a link in the navigation for each member with its right `can`, `Cms::read` by default. The server answers anyone else with 403, `You are not allowed to open Stock`.
- **A panel** is a section of the settings page, for a member with its right `can`, `Cms::settings` by default.

@include samples/cms/extensions/color-field.ts

`can` decides who gets the page, not who gets its data: the script is a public file, like every script of the admin, so it must hold no secret, and the handler a page reads from checks its user itself.

@include samples/cms/extensions/stock-page.ts

An element that cannot be loaded or throws when it is made, set, connected or read is replaced by a message such as `The field type "acme-color" of the extension "acme-shop" failed: no such color`, and the rest of the admin goes on. A field shows its value as JSON then, and a save keeps the last value it gave. What an element throws later, in a handler or a promise of its own, goes to the browser's console.

A site turns extensions on and off in its settings; every one is on until its first choice, and one the app adds after that is off until it is turned on. `GET settings` answers the names that are on as `extensions` and all of them as `installed`, beside `theme` and `themes`; `PATCH settings` takes `theme`, `null` for none, and `extensions`. Turning an extension off, or removing it from the app, changes no entry: its fields show their value as JSON and keep it, also through a save.

The build fails when a file is no extension or two extensions claim one name, field type or page.

| Code                               | Message                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [HAMUR_E7136](/errors/HAMUR_E7136) | `cms.extensions[0] "./x.ts" does not default-export defineCmsExtension(…)`                                                    |
| [HAMUR_E7137](/errors/HAMUR_E7137) | `cms.extensions[0] "./x.ts" could not be read: there is no such file`                                                         |
| [HAMUR_E7138](/errors/HAMUR_E7138) | `cms.extensions[1] "./b.ts" is not valid: it claims the field type "acme-color", which cms.extensions[0] "./a.ts" claims too` |
| [HAMUR_E7139](/errors/HAMUR_E7139) | `The extensions of the CMS admin could not be bundled:`, then each problem with its file and line                             |

#### Who else has an entry open

The editor names the other members who have the entry open, and each of them holds the field the caret is in and every field with something that is not saved: a key of `data`, or `path`. "Edit in place" of the live preview counts as the caret. Beside a held field the others read `Title: Ada is editing this`, and it is read-only for them: its text can be read out, selected and copied. A field somebody had edited before it was refused stays open, so that text can be copied or taken back. As a field frees, the sign goes and the focus stays where it is.

A save that changes a field another member holds answers 409, whoever sends it: the admin, a restore of a revision, the [write API](#the-write-api) or [`cmsEntry`](#cmsentry). One that leaves the field as it is passes, where `false`, `""` and `[]` are the same as no value, and so does any save of the user who holds it, from another tab too.

```json
{ "message": "\"title\" is being edited by Ada" }
```

Two members who edit different fields both save. When the `version` of a save is refused, the editor reads the entry again, puts the fields others changed into the form and saves once more. Where a field edited here changed too it keeps what is typed and says `This entry changed since you opened it`, with "Reload". The body is no field: several type in it at once, and nobody holds it.

A hold ends once its holder:

- moves to another field with everything in this one saved, saves with the caret out of the fields, or types nothing for 5 minutes in a field that is saved;
- has stored nothing for 15 minutes: the next member who edits the field takes it;
- leaves the entry, or keeps the tab hidden for a minute with everything saved;
- is gone without a word, as a closed laptop or a lost network is: at most 45 seconds after the tab asked for the list last, and as long after the last word of a server instance that died;
- signs out, loses the right to save the entry, or the entry is moved to the trash: at most 45 seconds later, since the editor asks for the list again every 30 seconds and the session and the [policies](#roles-and-policies) are asked each time.

`POST <admin.path>/api/c/<collection>/<id>/presence` takes a session, never an access token, and a member who may `Cms::read` the site and `Cms::readDrafts` the entry. Its answer lasts 45 seconds, an event for each change:

```
data: {"others":[{"name":"Ada","fields":["title"]}],"holds":["summary"]}
```

`others` has each other member's `name` of [`cms.users`](#cmsuser-cmsusers), else their user id, and no more of them. `holds` has those of the `fields` sent that are this member's: not one another holds, one that is no field of the entry, or any when the member may not save it. Of two members who ask for a field the first has it.

With `tab` (8 to 64 letters, digits, `_` and `-`, another one for each open page) in the body, the stream of a member who may save the entry also has what the other tabs send, as events named `typing`:

```
event: typing
data: {"from":"2cf24dba5fb0a30e.tab-of-ada","name":"Ada","message":{"form":1}}
```

A tab sends with `POST <admin.path>/api/c/<collection>/<id>/typing` and the body `{ tab, message }`, where `message` is a JSON object with `form: 1`, the version of the format (another is 409). The server passes on what else it holds as it is, but for `changes` and `relayed` below; the body has the size of any other, `server.maxBodySize`. `from` and `name` are the server's word for who sent it, whatever the message says. The answer is 204. Each message is checked as a save is: 403 for a member who may not `Cms::update` the entry, or `Cms::schedule` a scheduled one, 404 for an entry that is not there, 409 for one in the trash, and 501 `This server carries no messages between editors` where the presence request is 204. A message is stored nowhere, and a tab that reads too slowly, 256 messages behind, has its stream ended. A `message` with `changes` of the document below is refused with 400 when one of them is not of the sender's own tab: `message.changes hold changes of another tab`.

The event of a message with `changes` also has `seal`, made with `HAMUR_KEY`: the server's word that they came from that tab. Who comes after a member left gets what that member typed and nobody saved from a tab that has it, as `relayed`: a list of `{ from, changes, seal }`, each as it came. One whose seal is not the server's for that tab, entry and document is left out of the message, so nobody writes in the name of who left. An app without `HAMUR_KEY` has no seals, and such text shows to who came later at the next save. A message of more than 2,000,000 steps (a letter typed, marked or removed is one) or 50,000 blocks is refused with 413.

The first event of a stream also has `version`, the version of the entry, and `shares`: whether this tab gets and sends `typing`. It is `false` without `tab`, for a member who may not save the entry, and past 12 tabs that type in one body.

##### The document of a body

Several members may type in one body at once when each sends what they changed and not the whole of it. The server keeps the body of an entry that was opened this way as a document too: the body it started with, and the changes each version added, in rows of `cms_typing`. `cms_entries.body` always is what they give, so a page, a query and a revision read the body as ever. The editor of the admin writes every edit of a body into this document, shows the changes and the carets of the others as they come, and saves with `typing`, whoever presses "Save". The form of one component is read-only while another member has the caret in it. Where no messages are carried, and past 12 tabs, what each typed is joined when they save.

`POST <admin.path>/api/c/<collection>/<id>/document` with `{ tab }` answers it, to a member who may save the entry:

```json
{
  "form": 1,
  "doc": "5f0e7a52-6f0b-4f3e-9a35-0f7f3c5b1d11",
  "site": "2cf24dba5fb0a30e.tab-of-ada.0",
  "version": 4,
  "changes": [{ "version": 4, "changes": ["root", {}, ["p", {}, "Hello"]] }]
}
```

`form` is the version of the format, in each message, save and stored row too, so a later one is told apart. The first of `changes` is the body it starts with, each later one the changes of a version. With `doc` and `after`, the version a tab has already, only the later ones come; when the answer has another `doc`, the document was started anew and all of its rows come, so build it from them. `site` is the name the changes of the tab carry; it has the user in it, so nobody sends a message in the name of another.

A save sends `typing: { form: 1, doc, changes }` in place of `body`: every change the tab has and the rows lack, those of the other members too. It stores them and the body they give as one version, and its audit row names the others whose changes it has: `detail` is `{ "with": ["<user id>"] }`, and the revisions show `Ada, with Bob`. A save that sends a `body`, as the [write API](#the-write-api), [`cmsEntry`](#cmsentry), an import and the restore of a revision do, adds the difference as changes, so what somebody typed meanwhile goes in beside it. Where the difference has no room in the document or does not give the same body, the save ends the document; what somebody typed for it and did not save gets the 409 below, so keep that text to copy. `with` goes by the names on the changes the saving member sent. The write API takes no `typing`.

A document goes with the entry, with a dropped edit and with the site, and no export has it. It starts anew, with another `doc`, when the body was changed without it, as by a deploy that changed the file of the entry, or when its changes are over 1,000,000 characters, 2,000,000 steps or 50,000 blocks and the entry is opened by one tab alone: never while a tab has it, whose unsaved text would be in no document. Where no list of open tabs is kept, an entry without a new version for a day counts as open nowhere. A save for the one before is the 409 `The body of posts/a was started anew since you opened it`.

A save is refused with 413, before anything is made of its changes, when the document would hold more than 4,000,000 steps or 100,000 blocks, and when the tables of the body would have more than 50,000 cells, empty ones counted.

The list is that of [`presence`](/broadcasting), so it reaches what `presence` reaches: one process, or every instance with `server.pubsub`. On `cloudflare` the `HamurWebSocket` object keeps it, which the build adds to an app with the admin; an app that lists its own `migrations` adds [its migration](/deploy/presets/cloudflare#websockets) there. Where no list is kept (a preset without sockets, `cloudflare.websocket: "worker"`) the answer is 204, the editor shows nobody and no save is refused for a hold. While the list cannot be read the answer is 503: no save is refused for a hold, and the editor shows what it read last for 45 seconds more and asks again. The `version` of a save is what keeps it from writing over another, there and everywhere.

#### The first setup

The base site of a fresh database has no row in `cms_tenants` and no member. Until it has, `<admin.path>` sends every signed-in user to `<admin.path>/setup`, which asks for the name of the site and offers sample content: a page at `/`, one entry in each other page collection whose schema takes a `title` alone, each published, and the menu `main`. The user who completes it is the site's `admin`. The account is one of your app: the wizard makes none, so `auth.redirect.login` has to lead to a page where a visitor can sign up or in.

Whoever reaches a new site first could set it up, so outside `hamur dev` the page asks for a **setup code**. The server writes it to its log each time the page is opened, at most once a minute, at the level `fatal`, so every [log level](/observability) but `silent` shows it:

```
cms: this site is not set up yet; its setup code is 0f8e4c2ab97d4b6f8c31d05a7e92b4c6
```

- On a server, read the log of the process: the terminal, `journalctl`, `docker logs`.
- On Cloudflare, run `bunx wrangler tail --config .output/wrangler.json` and open the page again, or read the Worker's logs in the dashboard.

The code is made from `HAMUR_KEY`, so every instance asks for the same one and a restart does not change it; another key does. A user may try 10 codes an hour on each instance, or on all of them together when the [storage](/storage-and-cache) mount `ratelimit` is shared.

Once the site has its row the page and `POST setup` are 404, and of two users who send the form at the same moment one becomes the admin. A setup that stops halfway is open to the same user again, without the code, and keeps what it wrote. A site that has members already, such as one seeded with SQL, sends nobody to the wizard: its admins, and the platform role of `cms.users`, may open `<admin.path>/setup` to give it its row, and anyone else gets 403 `This site has members already; only an admin of them may set it up.` The sites of `site.tenants` and of `cms.tenancy` have no wizard.

#### Writes

The admin's API is below `<admin.path>/api/`, for a member of the request's site:

| Method and path                             | Body                                                                                  | Answer                                                                                                                                                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET dashboard`                             | —                                                                                     | `{ recent, scheduled, review, searchIndex }`                                                                                                                                                                           |
| `POST preview`                              | `{ collection, id, path? }`                                                           | `{ url }`, the page the [live preview](#live-preview) opens; turns draft mode on                                                                                                                                       |
| `DELETE preview`                            | `{}`                                                                                  | `{}`; turns draft mode off                                                                                                                                                                                             |
| `POST preview/fields`                       | `{ collection, id, fields }`                                                          | `{ fields }`, the same fields as the [live preview](#live-preview) may show them; stores nothing                                                                                                                       |
| `POST markdown`                             | `{ collection, id?, markdown }`                                                       | `{ body }`, the nodes of a [source](#the-admin); stores nothing                                                                                                                                                        |
| `GET settings`                              | —                                                                                     | `{ version, feeds, timeZone?, formsTo?, comments?, webhooks?, usage? }`; `timeZone` if set; `webhooks` for a user who may save them, with `@hamur/notifications` in `use`; `usage` as on [the plans](#plans-and-usage) |
| `PATCH settings`                            | `{ version }` with at least 1 setting, each whole                                     | as `GET settings`, without `usage`; the settings are `feeds`, `timeZone`, `localeFallback`, `formsTo`, `comments`, `theme`, `extensions` and `webhooks`                                                                |
| `GET trash`                                 | — (`cursor`)                                                                          | `{ items, nextCursor }`, 50 a page, the last trashed first; an item of `GET c/<collection>` with `trashedAt` and `may: { restore, delete }`                                                                            |
| `GET audit`                                 | — (`user`, `entry`, `action`, `cursor`)                                               | `{ items, nextCursor }`, the [audit log](#the-audit-log)                                                                                                                                                               |
| `GET collections`                           | —                                                                                     | `{ items }`, each `{ name, type, singleton, schema, read, app, version }`                                                                                                                                              |
| `POST collections`                          | `{ name, type, singleton?, schema, read? }`                                           | 201 `{ name, version }`                                                                                                                                                                                                |
| `PATCH collections/<name>`                  | `{ version, type?, singleton?, schema?, read? }`                                      | `{ name, version, notice? }`                                                                                                                                                                                           |
| `DELETE collections/<name>`                 | `{ version }`                                                                         | `{ name }`                                                                                                                                                                                                             |
| `GET forms/<form>`                          | — (`status`, `cursor`)                                                                | `{ items, nextCursor, room }`, 50 a page, the newest first, each `{ id, at, status, data }`: the messages of a [form](#forms); `room` is `{ form, site }`, each `{ count, max }`                                       |
| `PATCH forms/<form>/<id>`                   | `{ status }`: `"new"`, `"done"` or `"spam"`                                           | `{ id, status }`                                                                                                                                                                                                       |
| `DELETE forms/<form>/<id>`                  | `{}`                                                                                  | `{ deleted }`, gone for good                                                                                                                                                                                           |
| `DELETE forms/<form>`                       | `{ status }`, or `"all"` for every one                                                | `{ deleted }`, how many are gone for good                                                                                                                                                                              |
| `GET comments`                              | — (`status`, `name`, `user`, `cursor`)                                                | `{ items, nextCursor, room }`, 50 [comments](#comments) a page, newest first, each `{ id, at, status, name, user?, typed, collection, entry, reply, text }`; `room` is `{ approved, pending }`, each `{ count, max }`  |
| `PATCH comments/<id>`                       | `{ status }`: `"pending"`, `"approved"` or `"spam"`                                   | `{ id, status }`                                                                                                                                                                                                       |
| `DELETE comments/<id>`                      | `{}`                                                                                  | `{ deleted, room }`, gone for good                                                                                                                                                                                     |
| `DELETE comments`                           | `{ status, name?, user? }`, the status `"all"` for each one of them                   | `{ deleted, left? }`, how many are gone for good, at most 900 a request; `left` is `true` when there are more                                                                                                          |
| `GET invites`                               | —                                                                                     | `{ items }`, each `{ id, email, role, invitedBy, expiresAt }`                                                                                                                                                          |
| `POST invites`                              | `{ email, role }`                                                                     | 201 `{ id, email, role, invitedBy, expiresAt }`, the link mailed                                                                                                                                                       |
| `DELETE invites/<id>`                       | `{}`                                                                                  | `{ id }`                                                                                                                                                                                                               |
| `POST invites/accept`                       | `{ token }`, from a signed-in user, a member or not                                   | `{ role }`, the role the user now has                                                                                                                                                                                  |
| `GET members`                               | — (`cursor`)                                                                          | `{ items, nextCursor, roles }`, 50 a page by id, each `{ id, name?, email?, role, joinedAt }`                                                                                                                          |
| `PATCH members/<id>`                        | `{ role }`                                                                            | `{ id, role }`                                                                                                                                                                                                         |
| `DELETE members/<id>`                       | `{}`                                                                                  | `{ id }`                                                                                                                                                                                                               |
| `GET domains`                               | —                                                                                     | `{ items }`, each `{ host, verified, primary, record?, lostAt? }`, and `noResolver?`                                                                                                                                   |
| `POST domains`                              | `{ host }`                                                                            | 201 `{ host, verified, primary, record }`                                                                                                                                                                              |
| `POST domains/<host>/check`                 | `{}`                                                                                  | `{ host, verified, primary, record?, notice? }`                                                                                                                                                                        |
| `PATCH domains/<host>`                      | `{ primary: true }`                                                                   | `{ host, verified, primary, record?, notice? }`                                                                                                                                                                        |
| `DELETE domains/<host>`                     | `{}`                                                                                  | `{ host, notice? }`                                                                                                                                                                                                    |
| `POST setup`, on the base site              | `{ name, code?, sample? }`, from a signed-in user                                     | 201 `{ url }`, the admin of the site; `sample: true` writes the sample content                                                                                                                                         |
| `POST signup`, on the base host             | `{ name, slug }`, from any signed-in user                                             | 201 `{ tenant, url, notice? }`, the [handoff](#signup) to the new site; 200 when the user has it already                                                                                                               |
| `GET sites`, on the base host               | —, from any signed-in user                                                            | `{ items }`, each `{ id, name, host, role }`, the [sites of the user](#your-sites)                                                                                                                                     |
| `POST sites/<id>/handoff`, on the base host | `{}`, from any signed-in user                                                         | `{ url }`, the link that opens the admin of a site of the user                                                                                                                                                         |
| `GET platform`, on the base host            | — (`cursor`), from the platform role                                                  | `{ items, nextCursor, plans, databasePlans? }`, the plans a site may get by its isolation, described in [The platform page](#the-platform-page)                                                                        |
| `PATCH platform/<id>`, on the base host     | `{ plan?, status? }`, from the platform role                                          | `{ id, plan, status, usage?, notice? }`                                                                                                                                                                                |
| `GET c/<collection>`                        | — (`status`, `author`, `locale`, `text`, `sort`, `cursor`)                            | `{ items, nextCursor }`                                                                                                                                                                                                |
| `POST c/<collection>`                       | `{ id?, path?, locale?, translationOf?, data, body? }`                                | 201 `{ id, version }`                                                                                                                                                                                                  |
| `GET c/<collection>/<id>`                   | —                                                                                     | `{ entry, status, version, publishedAt, unpublishAt, trashed, page, review, may, translations? }`, described below                                                                                                     |
| `PATCH c/<collection>/<id>`                 | `{ version, data?, body?, path? }`, or [`typing`](#the-document-of-a-body) for `body` | `{ version }`, with `state` in a collection of files and rows                                                                                                                                                          |
| `POST c/<collection>/<id>/publish`          | `{ version, at?, until? }`                                                            | `{ version, status }`                                                                                                                                                                                                  |
| `POST c/<collection>/<id>/unpublish`        | `{ version }`                                                                         | `{ version, status }`                                                                                                                                                                                                  |
| `POST c/<collection>/<id>/schedule`         | `{ version, at?, until? }`                                                            | `{ version, status }`, its [dates](#dates-and-the-time-zone) moved                                                                                                                                                     |
| `POST c/<collection>/<id>/review`           | `{ version, review, note? }`                                                          | `{ version, review }`, a [review](#review)                                                                                                                                                                             |
| `POST c/<collection>/<id>/preview`          | `{ path? }`                                                                           | `{ url }`, a [preview link](#preview-links) of 24 hours                                                                                                                                                                |
| `POST c/<collection>/<id>/presence`         | `{ fields?, tab? }`                                                                   | an event stream of `{ others, holds }`, the first with `version` and `shares` too, [who else has the entry open](#who-else-has-an-entry-open); 204 where no list is kept                                               |
| `POST c/<collection>/<id>/typing`           | `{ tab, message }`                                                                    | 204; passes `message` to [the other tabs](#who-else-has-an-entry-open) of members who may save the entry                                                                                                               |
| `POST c/<collection>/<id>/document`         | `{ tab, doc?, after? }`                                                               | `{ form, doc, site, version, changes }`, the [document of the body](#the-document-of-a-body)                                                                                                                           |
| `DELETE c/<collection>/<id>`                | `{ version }`                                                                         | `{ version }`, to the trash                                                                                                                                                                                            |
| `POST c/<collection>/<id>/restore`          | `{ version }`                                                                         | `{ version, status }`, out of the trash                                                                                                                                                                                |
| `POST c/<collection>/<id>/delete`           | `{ version }`                                                                         | `{ id }`, gone from the trash for good                                                                                                                                                                                 |
| `GET c/<collection>/<id>/revisions`         | — (`cursor`)                                                                          | `{ items, nextCursor }`, 50 a page, each `{ version, action, revision?, with?, edit?, status, author, at }`                                                                                                            |
| `GET c/<collection>/<id>/differences`       | — (`from`, `to`)                                                                      | `{ from, to, items }`, each `{ label, change, before?, after? }`                                                                                                                                                       |
| `POST c/<collection>/<id>/revisions`        | `{ version, revision }`                                                               | `{ version }`, the content of `revision` as a new version                                                                                                                                                              |
| `DELETE c/<collection>/<id>/edit`           | `{ version }`                                                                         | `{ id }`, the edit of a file entry dropped                                                                                                                                                                             |
| `GET menus`                                 | —                                                                                     | `{ items }`, each `{ name, version, items }`                                                                                                                                                                           |
| `POST menus`                                | `{ name, items }`                                                                     | 201 `{ name, version }`                                                                                                                                                                                                |
| `PATCH menus/<name>`                        | `{ version, items }`                                                                  | `{ name, version }`                                                                                                                                                                                                    |
| `DELETE menus/<name>`                       | `{ version }`                                                                         | `{ name }`                                                                                                                                                                                                             |
| `GET redirects`                             | — (`cursor`)                                                                          | `{ items, nextCursor }`, 50 a page by `from`, described below                                                                                                                                                          |
| `POST redirects`                            | `{ from, to, status? }`                                                               | 201 `{ from, to, status }`                                                                                                                                                                                             |
| `DELETE redirects`                          | `{ from }`                                                                            | `{ from }`                                                                                                                                                                                                             |
| `GET media`                                 | — (`text`, `folder`, `kind`, `trash`, `cursor`)                                       | `{ items, nextCursor }`, the [media library](#the-media-library)                                                                                                                                                       |
| `POST media`                                | `{ name, type, bytes, folder?, alt?, focal?, replaces? }`                             | 201 `{ id, uploadURL }`                                                                                                                                                                                                |
| `GET media/folders`                         | —                                                                                     | `{ folders }`                                                                                                                                                                                                          |
| `GET media/<id>`                            | —                                                                                     | the file, with `usedBy`                                                                                                                                                                                                |
| `PATCH media/<id>`                          | `{ name?, folder?, alt?, focal? }`                                                    | the file                                                                                                                                                                                                               |
| `DELETE media/<id>`                         | `{ confirm? }`                                                                        | the file, to the trash                                                                                                                                                                                                 |
| `POST media/<id>/complete`                  | `{}`                                                                                  | the file                                                                                                                                                                                                               |
| `POST media/<id>/cancel`                    | `{}`                                                                                  | `{ id }`                                                                                                                                                                                                               |
| `POST media/<id>/replace`                   | `{ upload, version }`                                                                 | the file, at its next version                                                                                                                                                                                          |
| `POST media/<id>/restore`                   | `{}`                                                                                  | the file                                                                                                                                                                                                               |
| `POST media/<id>/delete`                    | `{ confirm? }`                                                                        | `{ id }`                                                                                                                                                                                                               |

Every write (`POST`, `PATCH`, `DELETE`) is checked before its body is read: one from another origin, another site's host included, answers 403 `{"message":"Cross-origin request blocked"}` (the `Sec-Fetch-Site` header, else `Origin` against the site's origin: with `app.origin` the site's own origin, scheme and port included, which for a tenant is the one of its `url`, or the tenant's host the request was sent to, under the scheme of `url`; without it the request's host; `Origin: null` never passes), and one whose `content-type` is not `application/json` answers 415 `{"message":"CMS writes take application/json"}`, so no HTML form can send one. A change of an entry carries the `version` the editor opened, and is the write batch above, whose 409 answers as it is. An unknown collection answers 404 `{"message":"no collection \"x\" on this site"}`, an unknown entry `{"message":"no entry \"a\" in collection \"posts\" on this site"}`.

`page` is the address of the entry's own page, as the preview link's field shows it, and `null` for an entry without a `path` or in a locale the app no longer has. `review` is `null`, or the `{ state, by, at, note? }` of a draft that waits for a [review](#review) (`requested`) or was sent back (`changes`). `may` is `{ publish, schedule }`, what the policies let the member do with it now. `translations` is the entry in [each locale](#translations), with `trashed: { id, version }` for one that is only in the trash, and a list's item has `translationOf` and, when its source changed after it, `outdated: true`.

`POST preview/fields` takes keys of `data` and `body` as they are typed, from a member who may `Cms::readDrafts` the entry. Each block comes back with what its `propsSchema` takes. One it refuses, and a component whose props cannot be checked and which the stored entry does not have, comes back as `["html", {}]`, which renders nothing.

`POST markdown` answers the nodes of a Markdown source for a document of the entry `id`, or of a new one without it, to a member who may `Cms::update` that entry or `Cms::create` one. A source the editor refuses is 422 with its message, also one whose lists and quotes nest more than 1000 elements, or whose link definitions are too long for the spans that use them (see [Markdown](/api-reference/markdown)); one larger than an entry may be is 413, and the route is 404 on a preset that does not run on Bun.

The `path` of a preview link is the path and query of a page of the site as the address bar shows it, `app.baseURL` included; without it the link opens the entry's `page`. A `cms-preview`, `expires` or `signature` in it is replaced. These sign nothing:

| Status | Body                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `{"message":"authors/ada has no page of its own; send the path of a page that shows it"}`, for an entry without one and no `path`                                                                                   |
| 400    | `{"message":"path must be a path on this site, one \"/\" first and never \"//\" or a scheme (got \"https://x.example/\")"}`                                                                                         |
| 400    | `{"message":"\"/admin/x\" is in the admin, which opens no preview link"}`                                                                                                                                           |
| 400    | `{"message":"\"/x\" is not below \"/docs\", where this app answers"}`, with an `app.baseURL`                                                                                                                        |
| 409    | `{"message":"posts/a is in the trash; restore it first"}`                                                                                                                                                           |
| 409    | `{"message":"This deployment serves the admin; a preview link needs a server that renders the site"}`, on [the admin deployment of a static site](#the-admin-of-a-static-site), whose editor has no "Share preview" |

An item of `GET redirects` is `{ from, to, status, source, entry, heldBy, createdAt }`: `to` is the target as stored, or for a `slug` row the path its entry is live at, `null` while it is not; `entry` is the entry a `slug` row follows (`posts/a`), else `null`; `heldBy` is the live entry at `from`, or the output there (`a feed`), that makes the row inactive, else `null`. An entry the member may not `Cms::readDrafts` is not named: its `entry` is `null`, its `heldBy` `another entry`. The admin says so beside the row: `inactive while posts/b is live at this path`, or `inactive: posts/a is not live`.

In a collection of files and rows, a `PATCH` or a `DELETE` with `version` 0 is the first save or the trash of a file entry. The lists and `GET c/<collection>/<id>` show the merged entries, each with its `state`: `{ "state": "file" }` for a file entry no save has changed (`published`, at version 0, with `updatedAt` `null`), `{ "state": "file, edited" }` with a `note` when the file changed since the edit, `{ "state": "admin" }` for an entry of its own. In a list the file entries without a row come after the others, by `id`; `status`, `locale` and `text` filter the merged entry, and one with an `author` lists no such file. A file entry a hidden row removes is not listed, and 404. The editor sends the whole form: the schema checks all of it, and the row keeps the fields that differ from the file. A closed schema (`additionalProperties: false`) need not name the page fields (`title`, `description`, `seo`, `navigation`, `draft`) the entry has: one sent back as it is passes, a changed one is refused.

`app` is `true` for a collection of `content.config.ts`, whose `version` is `null`; a `PATCH` or `DELETE` of one answers 403 `{"message":"posts is a collection of the app; content.config.ts defines it"}`. The list asks `Cms::read`, a write `Cms::collections`, before anything else is said of the collection: another member gets 403 `{"message":"Forbidden"}`. A name of the app answers 409 `{"message":"posts is a collection of the app; choose another name"}`, one the site has 409 `{"message":"the collection \"events\" exists already"}`, and a change at an old version 409 `This collection changed since you opened it (version 1, now 2). Reload to see the changes.` A `PATCH` with another `name` answers 400 `{"message":"the name of the collection \"events\" never changes; it cannot become \"shows\""}`, and a `DELETE` of a collection that holds entries 409 `{"message":"the collection \"events\" holds 3 entries (1 in the trash); delete every entry for good first"}`. When the last such entry is deleted for good at that very moment, the 409 is `the last entry that kept the collection "events" from changing is gone now; try again`. An entry created while its collection is deleted answers 404 `{"message":"no collection \"events\" on this site"}`.

The items of a menu are `CmsMenuItem`s, and an item for an entry the member may not read (`Cms::readDrafts`) is `{ hidden, children? }` in its place: no label and no entry, and a `hidden` marker sealed with `HAMUR_KEY`. A `PATCH` that sends the marker back, at any place, keeps the item as it is stored; one that leaves it out removes the item. A marker that is made up, sent twice, or of another menu or an item that is gone answers 400 `items[0].hidden stands for no item of this menu; reload the menu`. An item for an entry that does not exist is shown to every member who edits the menus. A wrong item answers 400 with its place (`items[0].children[1].url must be a path that starts with "/", or an http, https, mailto or tel URL (got "javascript:alert(1)")`), and a label of more than 200 characters 422 `items[0].label must be at most 200 characters (got 201)`. A longer label stored by an earlier version still shows, but its menu is saved again only with a shorter one; behind a `hidden` marker it is kept as it is. A menu saved at an old version answers 409 `This menu changed since you opened it (version 1, now 2). Reload to see the changes.`, and a name that is taken 409 `the menu "main" exists already`.

The `data` of a create or a save is validated against the collection's schema, in `content.config.ts` or stored with a collection made in the admin, before the write; data it refuses answers 422 with the first issue in `message` and every issue in `issues`, and nothing is written. The row keeps `data` as it was sent:

```json
{ "message": "posts/a: title: Expected a string", "issues": [{ "message": "Expected a string", "path": ["title"] }] }
```

`id`, `collection`, `path`, `locale` and `body` are no fields of `data`: every entry has them itself. A save that sends one there answers 422 `posts/a: body: Every entry has this itself; send it beside data`, and one a row holds is never read.

A rich text field its schema requires holds at least one node: `posts/a: text: Must hold at least one node`. After the schema, the `body`, an `excerpt` that is no text, each rich text field and any other AST in `data` are checked, whoever calls the write. Each must be a Markdown AST, `["root", {}, ...children]`, of the elements `stringifyMarkdown` writes and of components, at most 64 deep and 50,000 nodes and prop values in all; a `table` holds only `thead` and `tbody`, these only `tr`, and a `tr` only `th` and `td`; a `template` stands only in a component, as its named slot; the `href`, `src`, `alt` and `title` of a link or an image and the `language`, `filename` and `meta` of a code block are strings. Anything else answers 422 with its place, `posts/a: body.children[0]: "Script" is not a Markdown element or a component name`. So does what the editor never adds, in the props of a component too: raw HTML, a link or an image of another scheme than the editor takes, and an `on*` attribute, `posts/a: body.children[0].props.text.children[0]: Raw HTML is not taken: <div>`; an entry that holds it already keeps it. The props of each component are validated with its `propsSchema`, and a refused block answers 422 with the block and its place. An element on its own in `data`, `["callout", { … }]` in a list, in an `{ ast }` or in a prop, is checked as a block is; a list whose first item is no component name, such as `["Total sales", { … }]`, is data. Outside its documents `data` nests at most 100 deep and holds at most 50,000 values, each document as one: `posts/a: meta: Must not nest more than 100 deep`, `posts/a: Must not hold more than 50000 values in all`. A refused block:

```json
{
  "message": "block \"Callout\" at body.children[3]: type: Expected \"tip\" or \"warning\"",
  "issues": [{ "message": "Expected \"tip\" or \"warning\"", "path": ["body", "children", 3, "props", "type"] }]
}
```

What a block may not carry answers the same way: `block "Callout" at body.children[3]: "children" is not a prop its propsSchema declares`, or `block "Callout" at body.children[3]: "type" cannot be the name of a slot`.

A component whose props cannot be checked may only be kept, with the same props and slots the entry already has: `block "Note" at body.children[2]: the component exports no propsSchema, so its props cannot be checked`, or `the propsSchema gives no JSON Schema, so the names of its props are not known`.

A site without a row in `cms_tenants` has nowhere to keep settings, 404 `{"message":"site \"base\" has no row in cms_tenants to keep settings in"}`; the base site gets its row from [the first setup](#the-first-setup). A save of the settings keeps every other key of `settings` and writes an audit row with the action `settings`. It names the `version` it opened: without it the answer is 400 `version must be the version of the settings you opened, an integer (got undefined)`, and when another save came first it is 409 `These settings changed since you opened them (version 1, now 2). Reload to see the changes.` and nothing is written.

#### The history of an entry

Every write of an entry keeps the version it made. "Revisions" in the editor lists them, the newest first, with what made each one and who, and "Compare" says what changed between two of them in the words of the form: each field under its label, each block of a document under its kind and place, with the text before and after. `from` is a version, `to` another one or, without it, the entry as it is:

```json
{
  "from": 3,
  "to": 4,
  "items": [
    { "label": "SEO › Title", "change": "changed", "before": "News", "after": "News of the week" },
    { "label": "Body › 2. Paragraph", "change": "added", "after": "We open at nine." }
  ]
}
```

A media file shows by its name, one in the trash as `cat.png (in the trash)` and one that is gone as `a file that is no longer in the library`. The revisions ask `Cms::readDrafts` on the entry. Those of an entry deleted for good are not shown with a new one under its id.

A restore of a revision asks `Cms::update` and is a save: it writes the path, the data and the body of that version as the next one, and the status stays. So it is refused as a save is: 409 when the entry changed since you opened it or another entry has the path, 422 when the schema no longer takes the data. A block whose component is gone, or a file that was deleted, does not stop it: the block is kept as any the entry has already, and the file shows nothing until it is replaced. A version the entry does not have is 404 `posts/a has no revision 9`.

The trash lists the entries of every collection that the member may `Cms::readDrafts`. A restore asks `Cms::restore`, brings the entry back in the status it had and counts against the [plan](#plans-and-usage); "Delete for good" asks `Cms::delete`.

An entry of a file that was edited in the admin has two more buttons in the editor. "Show the difference with the file" compares it with the file as it is now (`from=file`). "Drop the edit" asks `Cms::trash` and removes the row, so visitors read the file again at once; the versions stay in the list for [`cms.retentionDays` days](#how-long-a-deleted-entry-is-kept), and a visitor at the path a published edit had is redirected to the file's. Without an edit the answer is 409 `docs/a has no edit to drop`, for an entry of no file 409 `posts/a is not from a file, so it has no edit to drop`.

#### How long a deleted entry is kept

A delete for good takes the entry from `cms_entries` at once. The text of its versions stays in `cms_revisions` for `cms.retentionDays` days, 30 by default, counted from that delete and not from the day the entry went to the trash. After that the task `cms:purge`, every night at `30 3 * * *` (UTC) with or without `cms.tenancy`, removes them, on a suspended site too. In between the admin shows them no more, but an [export](#suspend-export-and-delete-a-site) of the site holds them. An edit of a file entry that was dropped is such a delete, whose versions the editor still lists until they go. An entry in the trash keeps its versions however long it is there, and an entry made again under the id of a deleted one keeps its own.

The row of the delete stays in `cms_audit`. It names the collection, the id, the version, the user and the time, and holds no field of the entry.

A run reads the audit log 500 rows at a time and deletes at most 100 versions a batch. It keeps its place in the `data` storage mount, so one that fails or is cut short, as the first on a large table may be, is gone on with the next night; a run that reached the end starts over. A site that fails is logged, `cms: the revisions of the deleted entries of site "a" could not be removed; a later cms:purge removes them`, and holds back no other. The versions of a delete that `cms:announce` has not told yet wait for it. The task runs under `withLock("cms:purge")`, so it needs the `data` storage mount `cms:due` needs. On a preset that runs no scheduled tasks call `runTask("cms:purge")` from a cron of your own.

To remove the text at once, for a request to erase it, delete the entry for good and then its versions on the `cms.connection` database. The tenant of an app without `cms.tenancy` is `base`:

```sql
delete from cms_revisions
where tenant_id = 'base' and collection = 'posts' and entry_id = 'a'
  and not exists (select 1 from cms_entries where tenant_id = 'base' and collection = 'posts' and id = 'a')
  and not exists (select 1 from cms_deletes where tenant_id = 'base' and collection = 'posts' and entry_id = 'a');
```

It removes nothing while the entry exists, in the trash too, or while its delete is not announced, which takes a minute at most where `cms:due` runs: run it again then. A backup of the database and an export made before still hold the text. The next export of the site takes the place of the last one.

#### The audit log

Every write of a site leaves a row in `cms_audit`, in the batch of the write: of its entries, collections, menus, redirects, media files, members, invites, domains and settings. The log shows them, the newest first, 50 a page, of one `user` (an id), one `entry` (`posts/a`) or one `action`. An item is:

```json
{
  "id": "0b7c6a3e-6f0a-4b0e-9a51-0f5f0c1d2e3f",
  "at": "2026-01-02T03:04:05.000Z",
  "action": "update",
  "user": { "id": "ada", "name": "Ada", "email": "ada@example.com" },
  "entry": "posts/a",
  "collection": null,
  "media": null,
  "version": 5,
  "detail": { "revision": 3 }
}
```

`user` is `null` for a task such as `cms:due`, and has a name and an email where the file of `cms.users` gives them. `collection` is set for a change of a collection itself, `media` is the id of a file, and `member` the user whose role changed or who was removed. A delete of the messages of a [form](#forms) has the action `submission:delete` and the form as `collection`, and says nothing of what they held. One of [comments](#comments) is `comment:delete`, with the entry when it was a single one. `detail` is what the action leaves unsaid, such as:

| Action                | `detail`                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `update`              | `{ revision }` when the save restored that version; `{ read }` when a save of a collection changed who reads it |
| `delete`              | `{ edit: true }` when it dropped the edit of a file entry                                                       |
| `publish`, `schedule` | `{ review: "approved" }` when it answered a [review](#review)                                                   |
| `changes`             | `{ note }`, what the editor who sent the entry back wrote                                                       |
| `reschedule`          | `{ at?, until? }`, the [dates](#dates-and-the-time-zone) that moved                                             |
| `menu`                | `{ name, change }`, the change `create`, `update` or `delete`                                                   |
| `redirect`            | `{ from, change }`, the change `save` or `delete`                                                               |

The rows hold emails and names, so the log asks both `Cms::settings` and `Cms::users`, which admins have. It shows the rows of its own site alone. An entry the reader may not `Cms::readDrafts` is `another entry`, and the log filtered by it is a 403. On the base host the rows of the action `platform`, which name other sites, are for the platform role.

### The media library

A site's files are rows of `cms_media` and blobs of `@hamur/blob` below `<tenant>/.media/`. Every request reads and writes those of its own site alone, and `image.sources.blob.prefix` of the app, which opens no folder whose name starts with a dot, reaches none of them.

An upload is three requests, so the bytes of a large file do not pass the app where the storage signs URLs:

1. `POST media` with the name, the media type and the size reserves `bytes` against the `mediaBytes` of the site's plan and answers `uploadURL`. `alt` is the alternative text of the new file and `focal` its focal point, `{ x, y }`, each from 0 to 1. The id and the storage path are the server's own. A name taken in the folder gets a number (`photo-2.jpg`). `replaces` is the id of a file these bytes are to replace.
2. A `PUT` of the file to `uploadURL`, with the same `Content-Type`. The URL opens for 15 minutes, for that path, type and size only. On the `s3` driver it is the bucket's own, whose CORS rules must allow `PUT` from the site's origin; on `fs` and `cloudflare-r2`, which sign none, it is `/_hamur/cms/media/<id>` of the app, under `server.maxRequestBodySize`.
3. `POST media/<id>/complete` reads what was stored, copies it to a path no upload URL names, [without its metadata](#what-is-removed-from-a-file), and puts the file in the library with its real type, width and height. Its `bytes` are those of the copy, which may be fewer than were sent.

| Refused                                                           | Status | Message                                                                    |
| ----------------------------------------------------------------- | ------ | -------------------------------------------------------------------------- |
| more bytes than announced; the file is deleted                    | 413    | `This file is 12.0 MB, more than the 10.0 MB announced; it was not kept.`  |
| over the plan's `mediaBytes`, at the reservation or at `complete` | 413    | `This site's plan allows 1.0 GB of media. Delete some or change the plan.` |
| more than 5 GB                                                    | 413    | `This file is 6.0 GB; a file holds at most 5.0 GB.`                        |
| a type the site does not take                                     | 415    | `image/svg+xml files are not accepted; add the type in settings`           |
| bytes of no type the server knows, sent as one it does            | 415    | `The content of photo.png is not image/png; it was not kept.`              |
| a picture or a video whose metadata cannot be removed             | 415    | see [below](#what-is-removed-from-a-file)                                  |
| `complete` before the bytes are there                             | 409    | `photo.png has not been uploaded yet`                                      |

Images, video, audio and PDF files are taken, judged by their first bytes and not by the type sent. **SVG is refused**, since it can carry script, and so is **TIFF**, whose metadata is part of how the file is built, until the site's settings list them: `mediaTypes`, in `settings` of its `cms_tenants` row, names the types taken beside those. A reservation holds for 2 hours, so a `PUT` that began while its URL held has time to end and be completed; the task `cms:due` then drops an upload that no `complete` followed, with its bytes. `POST media/<id>/cancel` ends it at once, for the user who reserved it, as the admin does when an upload fails. Whatever a bucket takes at a URL after its upload ended is deleted after the same 2 hours, and once more a day later.

A file is `{ id, name, folder, type, bytes, width, height, alt, focal, version, url, thumb, uses, trashed, createdAt }`:

- `folder` is `""` or names with `/` between them; `alt` is the alternative text; `focal` is `null` or `{ x, y }`, each from 0 to 1.
- `uses` counts the entries whose fields or body name the file, by its id or its URL, and `usedBy` lists those the user may read, at most 50. Files written in the repository that nobody edited in the admin are not counted.
- `url` is where the file is served, and `thumb` a small picture of it.

`GET media` gives 50 files a page, the newest first: `text` is part of a name, `folder` one folder (`folder=` the top), `kind` is `image`, `video` or `audio`, and `trash=true` lists the trash.

A **replace** puts the bytes of an upload not completed yet (its id as `upload`) in the place of a file: the id, the name and the entries that use it stay, `version` goes up by one, and `url` changes with it. An upload reserved with `replaces` counts against the plan only for what it has more than the file it replaces, and it completes nowhere else: 409 `new.png was uploaded for the place of another file; replace that file with it`. A file that changed since `version` answers 409.

A file in the **trash** answers 404 at every URL at once, and `restore` brings it back. `delete` takes a file of the trash away for good. Either answers 409 for a file that entries use, until the body has `confirm: true`. Copies that browsers and CDNs keep stay until they expire.

#### What is removed from a file

A phone writes the place a photo was taken into the file, and a camera its serial number. `complete` and `replace` copy a file without them, for the admin and for a token alike, so no URL ever serves them. The file is judged by its first bytes, whatever type was sent, and nothing is decoded: the pixels, the colour profile, the animation and the transparency are the same bytes.

| File                   | What is removed                                                                                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JPEG                   | EXIF with its GPS position and thumbnail, XMP, IPTC, comments, content credentials, the thumbnail of a JFIF header and all that follows the picture, such as the video of a motion photo |
| PNG                    | EXIF, every text, the time, every chunk that does not say how the picture looks, and what follows it                                                                                     |
| WebP                   | EXIF, XMP, every chunk that does not say how the picture looks, and what follows it                                                                                                      |
| GIF                    | comments, XMP, every application extension but the repeat count and the colour profile, and what follows the picture                                                                     |
| HEIC, AVIF             | EXIF, XMP, the other items and boxes that are no picture                                                                                                                                 |
| MP4, QuickTime (`mov`) | the user data and the metadata of the movie and its tracks, where a phone writes the place                                                                                               |

- A photo taken on its side still stands upright: the EXIF orientation of a JPEG, a PNG and a WebP is kept, alone.
- The author, the copyright and the caption go too. A credit is for the reader, so write it on the page: in a field of the entry or beside the picture. No setting keeps the metadata.
- The brightness map that gives a phone's photo its HDR look is a second picture behind the first, so a JPEG shows in standard range, and a 360° photo loses its projection.
- PDF, audio, WebM, Matroska, AVI, Ogg, BMP and ICO files, and those of a type only `mediaTypes` lets in, SVG and TIFF among them, are stored as they came. Audio in an MP4 file is too when the file's brand is `M4A` or `M4B`; any other MP4 loses its title, artist and cover, also one sent as `audio/mp4`. Kept as well is a track of a video that holds positions by time, as an action camera writes.

A file whose parts cannot be told apart is deleted and answers 415: `The metadata of a.heic could not be removed, so the file was not kept. Save the picture again as a JPEG or PNG and upload that.` One that only ends too early is kept as far as it goes, and a GIF with stray bytes behind a frame up to them, as a browser shows it.

#### Media URLs

A file has one URL on every preset, `/_hamur/cms/media/<id>.<version>.<ext>` below `app.baseURL`, with `cache-control: public, max-age=31536000, immutable`. The URL of an earlier version is a 302 to the current one. SVG, PDF and types the server does not know are sent with `content-disposition: attachment`, and every file with a policy that keeps it from running script on the site's origin.

- With `@hamur/image` in `use`, on a preset where its endpoint runs, `Img` and `getImage` make a smaller copy of a JPEG, PNG or WebP from that URL. The CMS adds its library as a store of the endpoint, so `image.sources.blob.prefix` stays free for the app's own blobs. Only a complete file of the request's own site, not in the trash, is answered, and the answer is `public`, as the file itself is.
- A picture the endpoint does not make (one that moves, or is over `image.maxBytes` or `image.maxPixels`) has `raw` as its `<ext>`, so `Img` shows it as it is. The route answers `raw` for every file.
- A file is served as it is stored, [without its metadata](#what-is-removed-from-a-file). Its `ETag` is that of the stored bytes, so a download differs from the file that was uploaded.
- Where the driver signs no upload URL, the platform's own limit on a request's size may be lower than `server.maxRequestBodySize`.

The document of an entry stores `/_hamur/cms/media/<id>`, without version and extension, which answers a 302 to the current URL. When an entry is read, each image of its `body` that names a file gets that file's URL, `width`, `height`, `loading="lazy"`, `decoding="async"` and, when its `alt` is missing or empty, the library's: a picture meant as decoration needs a file without one. An image whose file is gone or in the trash renders nothing. A replace or a new alt text therefore shows on every page without a save of its entries.

A `static` build writes each file that a document or a `useMedia` of its pages names to `.output/public/_hamur/cms/media/`; a change shows at the next build, which [`cms.rebuildHook`](#the-admin-of-a-static-site) starts for a file that an entry names. An SVG file, or one of a type the server does not know, could run as a page of the site there:

- `vercel-static`, `netlify-static`, `cloudflare-static` and `cloudflare-pages-static` write it, and have the host send every file of the library with `content-disposition: attachment`. Pictures and videos show in a page as before; opened at their own URL they are downloaded.
- `static`, `github-pages`, `gitlab-pages`, `zeabur-static` and a static preset of your own cannot count on the host reading a header, so the build leaves the file out and warns once with [HAMUR_W7129](/errors/HAMUR_W7129), which names it.

### Roles and policies

A member of a site has a role in `cms_memberships`: `admin`, `editor`, `author` or `contributor`. What a role may do is written as [Cedar policies](/authorization), which the module ships and every route of the admin's API asks:

| Action                                                     | admin | editor | author      | contributor |
| ---------------------------------------------------------- | ----- | ------ | ----------- | ----------- |
| `Cms::read`, `Cms::readDrafts`, `Cms::create`, `Cms::view` | yes   | yes    | yes         | yes         |
| `Cms::update`                                              | yes   | yes    | own entries | own drafts  |
| `Cms::publish`, `Cms::unpublish`, `Cms::schedule`          | yes   | yes    | own entries | no          |
| `Cms::trash`, `Cms::restore`                               | yes   | yes    | own entries | own drafts  |
| `Cms::delete`                                              | yes   | yes    | no          | no          |
| `Cms::media`                                               | yes   | yes    | yes         | upload only |
| `Cms::menus`, `Cms::redirects`, `Cms::collections`         | yes   | yes    | no          | no          |
| `Cms::users`, `Cms::settings`                              | yes   | no     | no          | no          |

Every policy says `resource in principal.tenant`, so a role counts on its own site only. An own entry is one whose author is the user who created it; an entry of a file that no one edited has no author and counts as published. A denied request answers 403 `{"message":"Forbidden"}`, and an entry that does not exist 404 `{"message":"posts/a does not exist"}`. A publish with an `at` later than now asks `Cms::schedule`, any other `Cms::publish`; a [move of the dates](#dates-and-the-time-zone) asks `Cms::schedule`, with `Cms::unpublish` for an end on a live entry and `Cms::publish` for a new end of one that has ended, and a save of a scheduled entry asks it beside `Cms::update`; an ask for a [review](#review) asks `Cms::update`, and sending the entry back `Cms::publish`; a preview link asks `Cms::readDrafts` on its entry; `GET settings` asks `Cms::read`, and so does every `c/<collection>` before its own action, so a member without it gets 403 for a collection the site does not have too. No refusal names an entry the request did not name. The page of the admin holds the collections and their schemas only for a member who may `Cms::read`. Its navigation shows the menus, the redirects and the users to those who may edit them, and the audit log to those who may read it.

The schema declares everything in the namespace `Cms`, so an app may have a `User`, a `Tenant` or a `publish` of its own beside it. A policy writes the full name, `Cms::User` and `Cms::Action::"publish"`, and code the name `Cms::publish`:

| Entity type   | Attributes                                                                              |
| ------------- | --------------------------------------------------------------------------------------- |
| `Cms::Tenant` | none: the site                                                                          |
| `Cms::User`   | `tenant`, `role`: a member, with the role on the request's site                         |
| `Cms::Entry`  | `tenant`, `collection`, `id`, `author?`, `status`; its entity id is `<collection>/<id>` |
| `Cms::Media`  | `tenant`: a file of the library                                                         |

An action on one entry is asked on its `Cms::Entry`, every other on the `Cms::Tenant`; `Cms::media` is asked on the `Cms::Tenant` for an upload and on the `Cms::Media` for a change to a file that is there. `Cms::create` has no entry yet, so it carries the collection as `context.collection`. `Cms::view` asks whether the published entries of a collection with [`read: "policy"`](/content#who-may-read-a-collection) are shown to the user, and carries its name as `context.collection` too. `Cms::users` carries the role an invite or a membership gives or takes as `context.role`, and leaves it out where the question is whether the users page opens at all: a policy tests `context has role` first.

A write is decided once its body is read, on the version of the entry it changes: a version the entry does not have yet answers the 409. An entry that changes while `GET c/<collection>/<id>` or its preview link is checked answers the 409 too.

To change the rights, add a policy to `server/policies/`. It joins the shipped ones, and a `forbid` wins over any of them. Here an author's post waits for an editor, and so does a change to one that is published, since a save of a published entry is live at once:

@include samples/cms/server/policies/posts.cedar

A collection that only admins see takes two policies, one on its entries and one on adding to it:

@include samples/cms/server/policies/hr.cedar

Apart from `Cms::view`, the policies rule the admin and draft mode, not the live site, and all of them are asked for a member of the site only, so no policy opens a collection to a user who is none: a published entry of `hr` stays readable to every visitor, at `/api/_cms/hr` too. `expose: false` keeps it out of the content API only; a page collection keeps its pages, their `<path>.md` and its lines in the sitemap. [Keep a collection private](/cms/rights#keep-a-collection-private) shows what closes all of them.

Every action carries the scopes of the request's access token as `context.scopes`, a set of strings, and leaves it out where there is no token, for a session. The CMS gives two scopes a meaning: without `cms:export` a token [exports](#suspend-export-and-delete-a-site) no site, and without `cms:import` it asks nothing of the admin that [an import](#import-from-wordpress) needs, whoever its user is and whatever the policies say. In all else a token does what its user may until a policy of the app says less. Here a token writes only with the scope `cms:write`:

@include samples/cms/server/policies/tokens.cedar

`Cms::readDrafts` is asked on each entry wherever a row that is not live can show: the entry's page, the lists, the dashboard, and `?drafts=1` of the [write API](#drafts), and draft mode on the site, in `queryCollection`, the query door, REST and GraphQL. A row a policy forbids is left out of a list of the admin, a live one too, and a page of the list is still full; draft mode shows its live version, as a visitor sees it. A member who may read none gets an empty list. The lists ask with [`authorizedWhere`](/api-reference/server#authorizedwhere), so a policy that applies to `Cms::readDrafts` needs an SQL form, and the build refuses one without ([HAMUR_E1264](/errors/HAMUR_E1264)).

A `permit` adds a right. With this one an editor invites authors and contributors, and sees and cancels their invites only:

@include samples/cms/server/policies/invites.cedar

To change the table itself, run `hamur cms init`: it copies `cms.cedar` to `server/policies/`, and from then on the app's copy is read in place of the shipped file. The schema and the facts about users, entries and files stay the module's, and the app declares nothing in `Cms`. How its policies, its own types and its `entities.ts` stand beside the module's is in [Policies of a module](/authorization#policies-of-a-module).

### Members

The users page lists the members of the site with the name and email [`cms.users`](#invites) gives, and with their ids alone without it. A member who may do `Cms::users` gives another member a new role or removes one. A change asks `Cms::users` twice, with the role the member has and with the new one as `context.role`, and a removal once, with the role the member has. So with the policy above an editor can neither make nor remove an admin. `roles` in the answer of `GET members` are those the member may give and take.
Removing a member also deletes the open invites to the email `cms.users` gives for the user, whatever their role, so no older link lets the user back in. An invite sent after the removal stands.

| Case                                                            | Status | Message                                                                   |
| --------------------------------------------------------------- | ------ | ------------------------------------------------------------------------- |
| the site's last `admin` is removed or given another role        | 409    | `A site needs at least one admin`                                         |
| another change of the member's role came first                  | 409    | `The role of this member changed meanwhile. Reload to see the change.`    |
| the id is no member's, also when it is a user's of another site | 404    | `no member "u7" on this site`                                             |
| the role is another than the four                               | 400    | `role must be "admin", "editor", "author" or "contributor" (got "owner")` |

A change writes an audit row with the action `role`, a removal one with `remove`.

What a removed member still holds gives nothing in the admin from the next request on:

- **Sessions** on the site's host stay, and the admin answers them 403 `You are not a member of this site.` The app's own pages still see a signed-in user.
- **Access tokens** are not revoked, since the app may use them elsewhere. They never reach the admin or a handoff.
- **Drafts** are not shown to the user. A [preview link](#preview-links) the user kept works until its 24 hours end, since it names an entry and no user.
- **Invites the user sent** are closed while the user is no member.

### Invites

A user who may do `Cms::users` invites an email address with a role, on the users page or with `POST invites`. The invite is mailed with `@hamur/mail`, from the site's `settings.mailFrom` when it has one, and holds a link to `<admin.path>/invite?token=…` below the site's origin and `app.baseURL`, valid for 7 days. The origin is the tenant's `url` or `site.url`, else `app.origin`, else the request's host when `server.allowedHosts` names it, a forwarded one only under `server.trustProxy`; without any of them no one is invited, since anyone can send a `Host`. The mail goes out in the call, also where `mail.queue` is on, so a 201 means it was sent. `cms_invites` keeps only the SHA-256 of the token, which is the `id` of the invite.

An invite is for one verified email, and only the app knows its users' emails, so `cms.users` names a file that gives them:

@include samples/cms/server/cms-users.ts

`ids` are user ids of `@hamur/auth` sessions. Set `emailVerified` to `true` only when the app has made sure that the email is the user's: by a mailed link or code, or by a provider that says so. An id the file leaves out has no email. It is asked when an invite is opened and when it is accepted, never read from the session. A missing file fails the build with `Cannot find cms.users "server/cms-users.ts"`.

Opening the link changes nothing, since mail scanners and link previews open links too. A signed-out visitor goes to the app's sign-in page (`auth.redirect.login`) and comes back, after a sign-in or a sign-up. The user the invite is for sees the page "Join <site> as <role>", whose button posts `invites/accept`: that makes every check again, writes the membership and deletes the invite, so of two at once one joins. A user who is a member already keeps the role. The address is stored and compared with its ASCII letters in lower case; any other letter counts as it is written.

| When                                                                                                         | Status | Message                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| the invite is used, cancelled, expired or unknown, or its sender may not invite the role now                 | 400    | `This invite is used, cancelled or expired. Ask for a new one.`                                                                  |
| the user has another address, or none                                                                        | 403    | `This invite is for ada@example.com. Sign in with the account of that address, then open the link again.`                        |
| the site has the users of its [plan](#plans-and-usage), for `POST invites` and an accept, whose invite stays | 403    | `This site's plan allows 5 users. Delete some or change the plan.`                                                               |
| the same address, not verified                                                                               | 403    | `Confirm ada@example.com in your account first, then open this link again.`                                                      |
| `POST invites` without `cms.users`                                                                           | 501    | `An invite is for one verified email: set cms.users in hamur.config.ts to a file that gives each user's email and emailVerified` |
| `POST invites` without `mail()`                                                                              | 501    | `An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts`                                                       |
| `POST invites` on a site whose address only the request's `Host` tells                                       | 501    | `An invite mails a link to this site: set site.url in hamur.config.ts, since the Host of a request may be anyone's`              |
| `POST invites` whose mail fails; no invite is left                                                           | 502    | `The invite could not be mailed; try again`                                                                                      |
| `POST invites` while another to the address is being sent; the newest one is kept                            | 409    | `Another invite to ada@example.com was sent at the same moment; only the newest one is kept`                                     |
| `POST invites` whose invite was used, cancelled or replaced before its mail was sent                         | 409    | `The invite to ada@example.com was used, cancelled or replaced while it was mailed`                                              |
| `DELETE invites/<id>` of an invite that no longer stands                                                     | 404    | `This invite is used, cancelled or expired already`                                                                              |

The page answers them as text, the API as `{ "message" }`, and the users page shows a 501's sentence in place of its form.

An invite is as good as its sender's right: while the sender is no member or may not invite the role, by a new role or by a policy, the invite is closed and on no list, and it is open again when the right comes back within the 7 days. The users page lists the open invites whose role the member may invite, each with a Cancel button. A new invite to an address replaces the older ones to it whose role its sender may invite. An `email` that is not one bare address or another `role` is a 400. An invite writes an audit row with the action `invite`, its acceptance one with `join`, and a cancel one with `uninvite`.

### Webhooks

A site tells other services what its visitors can read now. With [`@hamur/notifications`](/api-reference/notifications) in `use`, an admin of the site adds webhooks at `/settings`: a URL, a secret and the events it wants. Without the module the page says `Webhooks need @hamur/notifications in the app`, and a save of `webhooks` is a 409 with the same message.

| Event         | `type` of the body | Sent for                                                                                      |
| ------------- | ------------------ | --------------------------------------------------------------------------------------------- |
| `published`   | `cms.published`    | a publish, and each later save of an entry visitors read                                      |
| `unpublished` | `cms.unpublished`  | an unpublish, an archive, a trash, an `unpublish_at` that passed                              |
| `deleted`     | `cms.deleted`      | a delete from the trash, unless visitors go on reading the entry's file in a mixed collection |

Each webhook that lists the event gets a `POST` with this body:

```json
{
  "type": "cms.published",
  "site": "a",
  "collection": "posts",
  "id": "hello",
  "version": 8,
  "path": "/posts/hello",
  "previousPaths": [],
  "at": "2026-12-18T10:00:00.000Z"
}
```

`path` and `previousPaths` are those of the [app event](#publishing), for the one write the webhook tells; `cms.deleted` has the path the entry had in the trash and `previousPaths: []`. `at` is the time of the write, or the `unpublish_at` for an entry whose time passed.

A webhook may arrive twice. The same event to the same webhook has the same body and the same `webhook-id` header, whether the queue or an announce repeated it, so a receiver drops a repeat by `webhook-id`. `id` and `version` do not name an event: a publish and the `unpublish_at` that ends it have the same version. Webhooks may also arrive in another order than their events. `version` gives it back, then `at`; a trash and the delete after it share the version and can share `at` too, and there `type` tells them apart: `cms.deleted` is always the later.

The request is signed as [Standard Webhooks](https://www.standardwebhooks.com) says, and the [webhook channel](/api-reference/notifications#webhooks) sends it. Each webhook is one delivery in your [queue](/tasks#queues-and-enqueue), whatever `notifications.queue` says, and that queue decides what happens to one that fails, because the receiver is down or answers anything but 2xx:

| Your queue                                                                                                  | A delivery that fails                                                                                                          | A restart |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------- |
| none set: `bun`, `node` and `hamur dev` in the process, `cloudflare`, `vercel` and `netlify` by `waitUntil` | is tried once and lost; the failure is logged and reaches `task:error`                                                         | loses it  |
| `tasks.queue: { driver: "db" }` on `bun` and `node`                                                         | is tried `maxAttempts` times, 3 by default, 10 and then 20 seconds apart; then its row stays as failed, for `hamur task retry` | does not  |
| `tasks.queue: { name }` on `cloudflare`                                                                     | goes back to the queue, which repeats it as its consumer is configured, then hands it to the dead-letter queue if there is one | does not  |
| `tasks.queue: { name }` on `vercel`                                                                         | is not acknowledged, and Vercel Queues delivers it again by its own rules                                                      | does not  |

Without `tasks.queue` a webhook is sent once: a receiver that is down at that moment never gets it. Set `tasks.queue` when a lost webhook matters.

A webhook the queue does not take at all, because it is down or refuses the message, is kept without its URL and secret and logged: `cms: webhook <id> of site a could not be queued; cms:due tries again in 1 minute`. `cms:due` hands it to the queue again after 1, 2, 4 minutes and so on, at most an hour apart, with the URL and the secret the webhook has then; one you removed meanwhile is dropped. After 24 hours it is given up: `cms: gave up on webhook <id> of site a after 24 hours; events not sent: 3`.

An app sends something else by its own file `server/notifications/cms/entry.ts`, which is used in place of the module's. Its input is the body above, so a schema that refuses unknown fields has to allow `previousPaths`. The `id` of the delivery holds for its other channels too: a repeated event adds no second row to an inbox.

A tenant sets the URL, so the server does not trust it:

- It must be `https:` on the default port, without credentials, and name a public host, not an IP address. A save checks this.
- Right before a delivery the name is looked up, and a private, loopback or link-local address is refused. The request goes to the address that was checked. On `cloudflare`, which has no DNS API, the rules of the URL are the whole check.
- No redirect is followed, the receiver has 10 seconds, and nothing reads the body of its answer.

The secret is `whsec_` followed by the base64 of 24 to 64 bytes. "Generate" makes one in the browser: copy it before you save, since no answer, log line or error shows it again. It is stored sealed with `HAMUR_KEY`. When the key is gone from the list, the webhook is not sent and the log says `cms: webhook <id> of site a is not sent: no key in HAMUR_KEY opens its secret; save the webhook with a new one`.

`PATCH settings` takes `{ version, webhooks: [{ id?, url, secret?, events }] }`, `version` the one `GET settings` gave and `webhooks` the whole list, at most 10. An item with the `id` of a stored webhook keeps its secret when it sends none; an item without an `id` is new and needs one. The answer gives each webhook as `{ id, url, events }`. A list it refuses is a 422 and nothing is saved. No message repeats a URL beyond its host, or a secret:

- `settings.webhooks must be an array`
- `settings.webhooks must hold at most 10 webhooks (got 11)`
- `settings.webhooks[0] must be an object`, `settings.webhooks[0] has no key "x"`
- `settings.webhooks[0].id is not a webhook of this site`, `settings.webhooks[1].id is used twice`
- `settings.webhooks[0].url must be a string of at most 2048 characters`
- `settings.webhooks[0].url cannot be used: http: is not https:`, with the reason
- `settings.webhooks[0].secret must be whsec_ followed by the base64 of 24 to 64 bytes`
- `settings.webhooks[0].events must list "published", "unpublished" or "deleted", at least one and each once`

### The admin of a static site

The pages of a static build are files, so its admin is a second deployment of the same app, on a server preset and with the same database. Both builds have `cms.admin.deployment: "separate"`:

@include samples/cms/static-config.ts

A static build with `"same"` fails: `@hamur/cms on the static preset needs cms.admin.deployment "separate" and a server deployment of the same app for the admin`.

The admin deployment `POST`s `cms.rebuildHook`, the URL that builds the site again, after a write visitors can read, after a save of a menu, after a save of another [theme](#themes), and after a replace, a new alt text or focal point, a trash or a restore of a [media file](#the-media-library) that an entry names. An upload, or a change of a file no entry names, posts nothing. The body is empty and the `content-type` is `application/json`. A publish shows once that build is live. The entry is published whatever the hook answers, and `hamur dev` posts nothing. That a rebuild is owed is kept until the hook has taken it:

| The hook                                 | Then                                                                | Log line                                                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| answers 2xx                              | done                                                                | none                                                                                                                                           |
| answers 3xx                              | not followed and not posted again                                   | `cms: the rebuild hook at hooks.example answered 303, a redirect, which is not followed; set cms.rebuildHook to the URL that starts the build` |
| does not answer in 10 seconds            | counts as taken, since the build has most likely started            | `cms: the rebuild hook at hooks.example did not answer in 10 s; the build has most likely started, so it is not posted again`                  |
| answers 4xx or 5xx, or the request fails | posted again after 1, 2, 4 minutes and so on, at most an hour apart | `cms: the rebuild hook failed; cms:due posts it again in 1 minute`                                                                             |
| still owed after 24 hours                | given up until the next publish                                     | `cms: gave up on the rebuild hook after 24 hours; the next publish posts it again`                                                             |

A publish meanwhile posts at once and starts the waits over, and of several instances one posts for it. A build may still run twice for one publish: when the storage fails as the answer of the hook is kept, or the process stops then, the hook is posted again. When the storage cannot keep that a rebuild is owed, the hook is posted once: `cms: the rebuild of the static site could not be asked for`. No line holds more of the URL than its host, since the path may hold a token.

The admin deployment serves these paths, below `app.baseURL`, and nothing else:

| Path                            | What                                                                             |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `cms.admin.path` and below      | the admin and its API                                                            |
| `/api/_cms/` and below          | the content API                                                                  |
| `/_hamur/` and below            | the build's files, the session of `@hamur/auth`, server functions                |
| `auth.redirect.login` and below | the sign-in page and the routes you put below it; for `"/"` exactly `/`, no more |

Every other path is a 404, `This deployment serves the admin; the site is at https://example.com`, with `site.url` in it. A path counts in whole segments: `/login` does not serve `/login-help`. The check only takes paths away. What it serves keeps its own checks, and a server function its own `authorize`. A call the server makes itself with `$fetch` while it answers such a path may reach any route.

What follows from it for your sign-in:

- **Put sign-in routes below the login path.** The callback of a provider or the link of a sign-in mail is served at `/login/github` and is a 404 at `/auth/github`. With `auth.redirect.login` `"/"` nothing is below it, so give the sign-in page a path of its own.
- **The localised form of the login path is not served**, such as `/de/login`.
- **An `app.buildAssetsDir` is served too, but not `"/"`**, which would be the whole site. Keep the build's files below a folder, or the sign-in page loads no scripts.
- **Files of `public/` are not served.** Import the images of the sign-in page, which puts them below `/_hamur/`. A platform that answers public files from its CDN before the server runs (Cloudflare, Vercel, Netlify) still serves them.

The site's pages do not render there, so the admin has no "Live preview" and no "Share preview".

### Tenants

With `cms.tenancy` the module adds a tenant source (`addTenantSource` of `hamur/kit`), so the sites made at run time are tenants as `site.tenants` entries are: their head, canonical, robots, sitemap, payload site, cache keys and access tokens follow them. A host the config list does not hold is answered from `cms_domains` joined to `cms_tenants`: a verified domain of a tenant whose status is `active` or `suspended` is `{ id, hosts: [host], url: "https://<primary host>", name, indexable }`, with `indexable` from the tenant's `settings.indexable` (default `true`). A tenant that is `provisioning` or `deleting`, and a domain not verified, answer nothing. `siteOfTenant(id)` finds a tenant by its primary verified domain in any instance, in a task or a queued mail too. Each instance keeps an answer 30 seconds, so a change of status or domain takes effect within that time.

With `cms.tenancy`, the source's `gate` answers every request but a prerender's before anything else does: the `request` hook, static and prerendered files, `_payload.json` files, `isr` seeds, route rules, the app's middleware and the cache.

- 404 `No site answers at this address.` (`text/plain`) on a host that is neither a tenant's nor the base site's (the hosts of `site.url` and `app.origin`), so the base site's content, its prerendered pages too, is never served on a host nobody owns; not under `hamur dev`, whose host is the dev server's. A platform that serves prerendered files from its CDN before the server runs serves them on any host it routes to the deployment.
- 503 `This site is suspended.` (`text/plain`, `Retry-After: 3600`) on a `suspended` tenant's site; its admin, `cms.admin.path` and below, stays reachable, and so do the uploads it starts; the pictures of its [library](#the-media-library) answer the 503 too. An instance keeps every suspended status its source answered, however many tenants it serves.

Before any cache, on every request but a prerender's, the module's request step answers a `GET` or `HEAD` of a path that a `cms_redirects` row of the site holds (the path as it is sent, or percent-decoded) and no live entry or output does, with the row's status (301, 302, 307 or 308) to its target (see [Redirects and slug changes](#redirects-and-slug-changes)) below `app.baseURL` and the request's query (before a `#` fragment, and only when no target on the way has a query of its own), with `cache-control: no-store`. The table refuses a row whose `to_path` is not a path on the site: it starts with one `/`, never `//`, `/\` or a scheme. A row stored before that rule, or one with another status, is skipped and logged once per instance: `cms: the cms_redirects row of <tenant> from "<path>" is skipped: <why>`.

Rate limits count per site: the core keys `rateLimit` and the route rule's `rateLimit` by tenant.

A session holds the tenant it was written on, and on another tenant's host it does not count: the visitor is signed out there, and the cookie stays until that site writes a session of its own. A session written before the app had tenants is the base site's: it is read there and signed out on a tenant's host. A user signed in on the base host reaches a site's admin through a handoff: a one-time token of 60 seconds (`createAuthToken` with purpose `cms-handoff` and the tenant and user as data) on `https://<tenant host><admin.path>/handoff?token=…`, which spends it, writes that site's session for the user and sends the browser to the admin; a session of another site in the browser is replaced. A token that is used, expired, of another purpose or made for another site answers 400 `This sign-in link is used or expired. Open the site's admin again from your account.` A link is made on the base host only, since a site's admin controls the DNS of the site's domain and can take a session there. It opens only from a page of the base host that made it: with another host in `Referer`, or without the header, it is spent, writes no session and answers 403 `This link was not opened from your list of sites. Open the site's admin from there, or sign in on this site.`, so no one can sign a visitor in to a site of their own with a link they send. The admin's pages, signup included, set their own referrer policy in a `<meta>`, which goes before a stricter `Referrer-Policy` of the app; a browser set to send no `Referer` at all gets the 403, and its user signs in on the site. The token is spent on the `session` storage mount, under the rule of [`consumeAuthToken`](/api-reference/auth): on a preset other than `bun` and `node` set `storage.session` to `dbStorage({})`, `redis`, `planetscale` or `sqlite`. Otherwise the build fails: `@hamur/auth: cms.tenancy needs an atomic increment for single-use tokens; the "session" mount uses cloudflare-kv on the cloudflare preset; set storage.session to dbStorage({}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage`, and without a mount `@hamur/auth: cms.tenancy needs the session storage mount for single-use tokens; set storage.session`.

- 503 `This site is not available right now. Try again in a few minutes.` (`text/plain`, `Retry-After: 60`) on a site whose [own database](#a-database-per-site) cannot be used now, its admin too.

### A database per site

With `isolation: "database"`, of `cms.tenancy` or of a plan, which goes before it, a site made at run time gets a database of its own:

@include samples/cms/isolation-config.ts

| `cms.connection`                              | The database of site `shop`                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `bun-sql` on Postgres, on the `bun` preset    | the schema `cms_shop` of the same database; an id over 59 characters is the name itself, in upper case |
| any other, and every one on the `node` preset | the SQLite file `shop.sqlite` in `cms.tenancy.dataDir`, opened with `bun-sqlite` or `node-sqlite`      |

The database has every table of the CMS. `cms.connection` keeps what finds a site and who may enter it: `cms_tenants`, `cms_domains`, `cms_memberships`, `cms_invites`, `cms_removed_tenants`, the counts of `users` and `requests`, and the audit rows of signups, members, domains, settings and the platform page. The audit log, the usage and the export of a site show both as one. The base site and those of `site.tenants` stay in `cms.connection`.

It needs a preset that can open a database while it runs. Any other fails the build:

| Preset                             | Message                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cloudflare`, `cloudflare-pages`   | `cms.tenancy.isolation "database" needs the bun or node preset; on cloudflare a D1 database is a binding fixed at deploy, so every tenant shares the d1 connection` |
| `vercel`, `netlify` and the others | `cms.tenancy.isolation "database" needs the bun or node preset; the vercel preset has no local file for a database per tenant`                                      |
| `bun`, on Postgres without a `url` | `cms.tenancy.isolation "database" needs a url on db.connections.default: each site gets a schema of its own in that Postgres database`                              |

A plan is named in its place, as `cms.plans.pro.isolation "database" needs …`.

**Signup** writes the rows of the shared database, makes the site's own, brings it to the last migration, writes the first page and the menu there, and only then sets the status `active`. When one of these steps fails the site answers no request, and the signup answers 503; the same user's next one goes on where it stopped, and so does `cms:due`. On Postgres the user of the `url` needs the right `CREATE` on the database.

The CMS writes the site's id into the database it makes, in the table `_hamur_cms_site`, and reads it before it uses or removes one. An address whose file or schema is there already, such as a schema `cms_archive` of the app, is refused at signup as taken, and the log names it.

**A new migration** reaches the database of every site in one of two ways. With `db.migrate: "start"` a site's is applied when the site is first asked for, under a lock when several instances ask at once. Otherwise run this before the new version serves requests, with the config the server has and in the directory it runs in, since `dataDir` is relative to that:

@include samples/cms/migrate-sites.sh

It migrates `cms.connection`, then one site after the other, and says what it did: `site "a": applied 1 migration`, `site "a": up to date` or `site "a": failed: <why>`, and last `2 sites are at the last migration` or `1 site is at the last migration, 1 failed: b`. A site that fails stops no other, and the exit code is then `1`. Run it again: it applies only what is missing.

**A database that cannot be used** closes that site alone. Its pages and its admin answer the 503 above, tasks pass it by and go on with the others, and the log says why, once a minute at most: `the database of site "a" cannot be used: 1 migration is not applied to it; run hamur cms migrate --all-tenants`, `… its file is not there; restore it from a backup`, `… it has no tables; restore it from a backup` for an empty file or a schema that is gone, `… the CMS did not make it for this site`, or `… it could not be opened or migrated` with the error. It is asked again every 5 seconds, so a site comes back without a restart. Nothing falls back to the shared database. These lines name no URL and no password.

**Connections.** An instance opens a site's database at its first query and closes it 60 seconds after its last one. On Postgres a site has at most 3 connections, so an instance holds at most 3 for each site asked for in the last minute, beside those of `cms.connection`. A task goes over the sites 4 at a time and closes each when it is done. `cms:due` waits at most 13 seconds for one, such as behind a lock, then goes on with the others, and the log names it. Where many sites are busy at once, raise `max_connections` of Postgres, or put a pooler in front of it.

A pooler must keep one server connection for each client session, since a migration holds a lock on it, and must pass on the `search_path` each connection sends, which is what leads it to the site's schema. For PgBouncer that is:

```ini
pool_mode = session
track_extra_parameters = search_path
```

Without the second line PgBouncer may refuse the connection. Do not put `search_path` in `ignore_startup_parameters` instead: the site's queries would go to the shared tables. The server asks for the `search_path` when a site's connection opens and after one was lost, and runs nothing on one that has another: the site answers 503, and the error in the log names these settings.

**Backups.** Keep both halves, taken together: the shared database, and every file of `dataDir` or every schema that starts with `cms_` and those in upper case, which a dump of the whole database holds. Copy a SQLite file with `sqlite3 shop.sqlite ".backup shop.bak"` or with the server stopped, since a plain copy of a file in use can miss what is in `shop.sqlite-wal`. To bring back one site, put its file or its schema in its place; a file older than the code needs `--all-tenants` after it.

**What it leaves out:**

- A site keeps the isolation it was made with, so a change of the option or of a plan's applies to new sites only. The platform page refuses a plan of the other isolation with 409. To move a site, [export](#suspend-export-and-delete-a-site) it and [import](#import-an-archive) it into one made with the other.
- SQLite files are on one machine. Run the instances on that machine, or use Postgres.
- No batch spans the two databases. A suspend is read before each write, so a write that is running then still ends.

When a site is [removed](#suspend-export-and-delete-a-site) its file is deleted or its schema dropped, in the place of its rows. One without the site's id in `_hamur_cms_site`, or a file that cannot be read, is left where it is, and the log names it.

### Plans and usage

`cms.plans` names the plans and what each allows; a limit left out is no limit. A new site has the first plan, and the [platform page](#the-platform-page) gives a site another. A site whose plan `cms.plans` no longer has is held to the limits of the first one; the server logs it once, `cms: site "a" has the plan "old", which cms.plans does not have; it is held to the limits of "free"`, and the platform page says so. The base site is the operator's own and has no plan: what it holds is counted, and no limit refuses it a write.

@include samples/cms/plans-config.ts

| Limit        | Counts                                                                                           | Refused with                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `entries`    | the entries the site stores, drafts too; not those in the trash                                  | 403 `This site's plan allows 500 entries. Delete some or change the plan.`          |
| `users`      | the members, admins too; not the open invites                                                    | 403 `This site's plan allows 5 users. Delete some or change the plan.`              |
| `mediaBytes` | the bytes of the [library](#the-media-library) and of its open uploads                           | 413 `This site's plan allows 1.0 GB of media. Delete some or change the plan.`      |
| `requests`   | the requests of one UTC day to a site made at run time                                           | 429 `This site has used its requests for today.` (`text/plain`), with `Retry-After` |
| `locales`    | the locales the site has entries in, drafts too; not those in the trash. Only with `@hamur/i18n` | 403 `This site's plan allows 2 locales. Delete some or change the plan.`            |

`locales` refuses the first entry in one more locale; a locale the site has entries in takes more. The first edit of an entry from a file stores it on the site, so it counts then. An entry without a `locale` counts as one in `i18n.defaultLocale`.

`entries`, `users` and `mediaBytes` are counted in `cms_usage` by the batch that writes, and the statement that adds the row asks for the room, so writes at the same moment do not pass a limit, on any connector. A trash and a delete make room at once. An entry of the app's files counts once the site has edited it, and a hidden one does not. At the limit a restore is refused as a create is, and an entry that is there can still be saved. A change to a plan that allows less deletes nothing: the next write that adds is refused.

With `cms.tenancy`, every night [`cms:purge`](#suspend-export-and-delete-a-site) compares these counts with the rows and counts a site again where they differ, as after writes of a version of the app from before the migration that counts.

**Requests** are counted only when a plan sets `requests`, for every site made at run time. A page from the app's page cache counts, as do the API and the files of the library. These do not:

- the admin and the uploads it starts, so a site past its limit can still be edited;
- the calls a page makes in process, such as `$fetch("/api/posts")` in its server render;
- files of `public/`, the build's assets and prerendered pages, and whatever a CDN answers before the server;
- requests refused with the 429, and those of the base site and of `site.tenants`.

The sign-in page (`auth.redirect.login`), the paths below it and `/_hamur/auth/` count but are never refused, so an editor can sign in on the site's own address. Put the app's other sign-in routes below the sign-in page, as for [the admin of a static site](#the-admin-of-a-static-site).

No request writes before its answer is made. A function that stops once it has answered, such as `aws-lambda`, waits for the write first, as for all that is given to `event.waitUntil`. Each instance counts in memory and adds its count to `cms_usage` after an answer, once a minute for a site that is asked for; the first request of a site on an instance each day waits for one read of its plan and its count. A request that would be refused by what the instance read over a minute ago waits for a new read, so a site whose plan was changed is not held to the old one for longer. So the limit is not exact: an instance learns within a minute of a new plan and of what the others counted, and in that time the site can pass its limit by what they answer. An instance that stops loses what it had counted since its last write, a minute at most on a busy site. A write whose answer is lost, or that takes over a minute, may be counted twice. The counts of a day are kept for 400 days.

**Usage** is `{ <metric>: { value, limit? } }` in `GET settings` and in each item of `GET platform`, for the metrics `entries`, `media_bytes`, `users` and `requests`, those of today: each that was counted or that the plan limits. The settings page and the platform page show it.

The app event `cms.usage` is emitted when a count reaches 80 % and 100 % of its limit, once each, and again when it has fallen below and comes back. A change of the plan emits it for each metric that is past a higher mark of the new plan than it was of the old one. A write that reaches both at once emits one event. A listener may be told a mark a second time: when the answer of a write was lost, or a write ran while the plan changed. The event comes after the write has committed, so a listener that fails is logged and changes nothing; with `queue: true` the write does not wait for it either.

@include samples/cms/usage-mail.ts

### Your sites

One user may be a member of many sites, with a role in each. With `cms.tenancy` the admin of every site, and the signup and the platform page, hold the link "All sites" to `<admin.path>/sites` on the base host, at the origin of `site.url`; without a `site.url` or `app.origin` a site shows no link. The page is open to every signed-in user, a member of the base site or not, and lists the user's sites with `GET sites`. A site that is neither `active` nor `suspended` is left out of `items`; for an admin of a deleted one, until its days of grace are over, `deleted` holds `{ id, name, removesAt, exportURL }`, where `exportURL` is the signed link to its [export](#suspend-export-and-delete-a-site) once that is made. "Open this site's admin" posts `sites/<id>/handoff` and goes to the link it answers, the handoff above, so the user needs no second sign-in. Each press makes a link of its own. The base site, for a member of it, is a plain link. A site the user is no member of and one that does not exist are the same 404, also for the platform role: `no site "b" that you may open`.

On a site's host `sites`, `platform` and `signup` are neither pages nor routes. The admin of a site controls the DNS of its domain and could take a visiting member's session cookie there, so a session of one site is worth that site alone. Three things are yours to keep:

- **Changes of the account itself**, such as its password, email, passkeys and linked providers, belong on the base host.
- **The base host is the service's own**, when it is a site too: its domain, its admins and every script on its pages act with the session that opens all sites of the user. Never give it to a customer.
- **Links strangers wrote** on pages of the base host are `rel="noreferrer"`, so that the host they lead to cannot send the visitor on to a handoff link of its own. The admin's links to the domains of sites are.

### The platform page

`<admin.path>/platform` on the base host is for the platform role: the users for whom the file of [`cms.users`](#invites) says `platform: true`, asked at every request. Anyone else gets 403 `Only a user with the platform role may manage the sites.`, and on another host there is no such page. No policy gives the role or reads it, and it is no right on a site: the page opens no site's admin, and its verified domains are plain links to the sites. To edit a site, the user needs an invite of its admin.

The page lists the sites made at run time, 50 a page by id, and shows nothing of what they hold. Each item of `GET platform` is `{ id, name, plan, isolation?, heldTo?, status, createdAt, domains, usage }`, with `isolation: "database"` for a site with a [database of its own](#a-database-per-site), `heldTo` the plan whose limits hold a site while `cms.plans` does not have its own, `domains` as `{ host, verified, primary }` and `usage` as in [Plans and usage](#plans-and-usage); a deleted site has `removesAt` too, or `removing: true` once its removal began, and `exportFailed: true` while the export it needs is missing. The base site and those of `site.tenants` are in the app's config and not in the list.

`PATCH platform/<id>` changes the plan to one of `cms.plans` and the status between `active` and `suspended`. A suspended site answers the 503 above at once in the instance that changed it and within 30 seconds in the others, and the copies a CDN keeps of it are purged as for a [domain](#custom-domains), with the same `notice` when they cannot be. `usage` is there after a change of the plan, with the new limits. `DELETE platform/<id>` [deletes a site](#suspend-export-and-delete-a-site), and a `status` for a deleted one restores it.

| Case                                                                | Status | Message                                                                                                                                                                  |
| ------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `plan` is no plan of `cms.plans`                                    | 400    | `plan must be a plan of cms.plans: "free", "pro" (got "x")`                                                                                                              |
| `status` is another one                                             | 400    | `status must be "active" or "suspended" (got "deleting")`                                                                                                                |
| the isolation of the plan is not the one the site was made with     | 409    | `Site "a" shares the database of the app, and plan "pro" has the isolation "database"; a site keeps the isolation it was made with, so give it one of these plans: free` |
| the site is `provisioning`, or `deleting` and only the plan is sent | 409    | `Site "a" is provisioning; only an active or a suspended one is changed`                                                                                                 |
| a delete of a site that is `provisioning` or `deleting`             | 409    | `Site "a" is deleting; only an active or a suspended one is deleted`                                                                                                     |
| a restore after the days of grace                                   | 409    | `Site "a" was deleted 30 days ago or more and can no longer be restored`                                                                                                 |
| another change of the site came first                               | 409    | `Site "a" changed meanwhile. Reload to see the change.`                                                                                                                  |
| the site does not exist                                             | 404    | `no site "a"`                                                                                                                                                            |

A change writes two audit rows with the action `platform`: the base site's names the user, and the site's own names nobody.

### Import from WordPress

[`hamur cms import wxr <file>`](/cli) writes the file that "Tools → Export" of WordPress makes to a site, by the [write API](#the-write-api), so each entry passes the checks of a save and is in the audit log. It needs an [access token](/api-reference/auth) with the scope `cms:import`, of an editor or an admin of the site, and a policy of the app on the scopes of a token still counts. With the scope a token may do this in the admin, and nothing else: read `GET collections`, `GET media`, `GET settings` and an entry with `GET c/<collection>/<id>`, add with `POST collections`, `POST menus` and `POST redirects`, and save with `PATCH settings`, each where its user may. A redirect of a token never takes the place of one that is there: that is the 409 `/a has a redirect already, which stays as it is`. A token neither sees nor changes webhooks and `formsTo`: that is the 403 `An access token does not change webhooks; a member does in the admin`. Without the scope they are a 403 `An access token asks this of the admin only with the scope "cms:import"`.

@include samples/cms/import-wordpress.sh

The posts go to the collection `posts` and the pages to `pages`; `--map <type>=<collection>` names another, also for a type of a plugin, such as `product`. The collections must be there, of the type `page` and [kept in the database](#collections-read-from-rows). Nothing is written when one is missing.

| In WordPress                                                           | In the CMS                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a published post or page                                               | published, with its date                                                                                                                                                                       |
| a scheduled one                                                        | [scheduled](#publishing) for the same moment; one whose time has passed is published                                                                                                           |
| a draft, one that waits for review, a private one, one with a password | a draft                                                                                                                                                                                        |
| one in the trash                                                       | in the trash                                                                                                                                                                                   |
| its address                                                            | `/posts/<slug>`, and `/<parent>/<slug>` for a page; `--path posts=/blog` sets what the paths of a collection start with                                                                        |
| title, excerpt, date, author, categories, tags, featured image         | the fields `title`, `description`, `date`, `author`, `categories`, `tags` and `image`, or the first media field of the schema; one that a closed schema does not have is left out and reported |
| the text, of blocks or of the classic editor                           | the [document](#writes) of the entry                                                                                                                                                           |
| images and files of the old site                                       | the [media library](#the-media-library), in the folder `wordpress/<host>/<year>/<month>`, with their alternative text                                                                          |
| links to what is imported                                              | links to its new address, those such as `/?p=12` too                                                                                                                                           |

`date` is in UTC, or for a field of `format: "date"` the day the old site showed. An export that leaves the UTC date of an entry out has the local one, which is read with the time difference of the entry nearest to it. An author is the name in the field `author`: no account is made and no mail is sent.

**Old addresses.** A live entry whose address changes gets a [redirect](#redirects-and-slug-changes) from the old one. An address with a query, such as `/?p=12`, gets none, since a redirect answers a path; the report counts them. Nor does one the new site answers already, with a page of the app, a public file, an entry or another redirect: before it adds one, the import asks the site for the old path as a visitor does, without the token, and goes on only after a 404 or a 410. It names each one it left out, `no redirect from /pricing: the site answers it already (200)`. An entry of a collection that [not everyone reads](/content#who-may-read-a-collection) gets none, since the redirect would tell everyone its path: `no redirect from /old: not everyone reads the collection posts of the entry it leads to`. A site that answers every path, with a sign-in page for one, gets no redirect this way.

**What has no counterpart.** A shortcode stays in the text as it is written, `[contact-form id="1"]`, and a block that the server of WordPress draws becomes a paragraph that names it, `[acme/form title="Write to us"]`. Captions, galleries, embeds, players and saved blocks are converted. Scripts, style sheets, event handlers, unsafe links and form controls are taken out, and a frame becomes a link to its address. Comments, menus, custom fields and revisions are not imported. A link to an address that is not in the file stays as it is. An entry of more than 8 MB or 50 000 nodes, or whose saved blocks or galleries make it longer, is refused and named. The report names each of these with its count and the first entry that has it.

**Run it again.** An entry and a file keep the same id or mark from run to run, so a second run passes over what is there, what you edited, emptied or put in the trash too, and one that was stopped goes on where it ended. It publishes a draft of the run before only while it holds what that run wrote and nobody has saved it since: one that was edited, unpublished or in a [review](#review) is left to you. An entry whose files could not be fetched gets them in a later run, while its text is still the one the import wrote; its featured image only when nothing was saved in it since, the files of an earlier run among that. A file is known by the mark at the end of its name, so one you rename in the library is uploaded again beside it. Only an entry you deleted for good comes back. Start one import of a site at a time: two at once write no entry twice, but may upload a file twice. The last line sums it up:

```
imported 412 posts, 23 pages, 1 210 media; skipped 3 (exists); 7 shortcodes left as text
```

An entry the site refuses, over the [plan](#plans-and-usage) of the site for one, is named with the answer, `not imported: "Hello" (post 12): …`, and the others go on; so is a file that cannot be fetched, whose old address then stays in the text, and an entry of an earlier run that the site does not let its missing files into. The exit code is 1 after any of them. A link to an entry that was refused has its new address already, which answers once a later run writes it.

**The file is not trusted.** It is read as a stream, as UTF-8, and refused with a document type declaration, so no entity of it names another file or grows. Files are fetched over `http` and `https` only, from no address of the machine or its network, after each redirect too, with at most 500 MB and 10 minutes for one; a busy answer and a broken line are tried 4 times. They are kept only when their bytes are a picture, a video, audio or a PDF. What the command prints has the control characters of the file written out, such as `\u009b`. The limits of the site's own [media library](#the-media-library) count as well.

### Import a folder of Markdown

[`hamur cms import markdown <folder>`](/cli) writes the `.md` files of a folder to a site, with the token and by the writes of [an import from WordPress](#import-from-wordpress).

@include samples/cms/import-markdown.sh

The first folder of a file names its collection, `posts/hello.md` goes to `posts`, and a file in no folder goes to `pages`. `--map blog=posts` names the collection of a folder, `--collection <name>` one for every file. Each must be there, of the type `page` and [kept in the database](#collections-read-from-rows), or nothing is written.

| In the folder                                            | In the CMS                                                                                                                                                                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `posts/1.hello.md`, `posts/index.md`                     | the paths `/posts/hello` and `/posts`: a number that orders a file and `index` are no part of a path; `--path posts=/blog` sets what the paths of a collection start with                                            |
| the frontmatter                                          | the fields of the entry, checked by the schema; a file it does not fit is refused and named                                                                                                                          |
| `title`                                                  | the title; without it the first heading, where the schema has a `title`                                                                                                                                              |
| `draft: true`                                            | a draft; every other file is published                                                                                                                                                                               |
| `date`                                                   | the moment it is published, in UTC without a zone; one in the future is [scheduled](#publishing), and one that cannot be read makes a draft, which the report names. The field `date` too, where the schema takes it |
| `locale`                                                 | the locale of the entry; two files may have one path in two locales                                                                                                                                                  |
| `![A boat](./boat.png)`, a link to a file, a media field | the [media library](#the-media-library), in the folder `markdown/<folder>`, with the alternative text; the same bytes are uploaded once                                                                              |
| an image by URL                                          | stays at its address in a text; a media field of the schema is fetched as for WordPress                                                                                                                              |
| a link to another `.md` file                             | a link to the path of its entry                                                                                                                                                                                      |

A second file with the path of another, `its path /posts/a is that of posts/1.a.md`, one that is no UTF-8 or longer than 8 MB, one whose frontmatter cannot be read and one with raw HTML, which a [document](#writes) does not hold, are named, and the others go on. HTML comments are taken out and counted. Nothing outside the folder is read: links of the file system are not followed, `.` folders are passed over, and a path that leaves the folder stays in the text as it is written and is reported, as is a file a component names, `::figure{src="./boat.png"}`. Files that name each other as translations in their frontmatter are not linked.

An entry has the id that its collection, its locale, its path and the path of its file in the folder give it, so a second run finds it, also after the folder has moved, and passes over it. One that is not as in its file, since you changed either or the file is of another folder, is named: `kept: 1 entry of the site, not as in the folder, first posts/hello.md`. A picture the site refused is put in by the next run that can: in the text where its address still stands, in an empty field while nobody saved the entry since. A draft of an import nobody saved is published by the next run once its file is no draft. The exit code is 1 as long as one is missing. A run that was stopped goes on where it ended, as [from WordPress](#import-from-wordpress).

### Import an archive

[`hamur cms import archive <file>`](/cli) writes an archive of [`hamur cms export`](#suspend-export-and-delete-a-site) to a site, such as a new one, with a token of an admin. Each file gets a new id, and the entries, menus and settings that name it name the new one.

@include samples/cms/import-archive.sh

| In the archive                                        | On the site                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| collections made in the admin                         | made, [forms](#forms) too, where the site has none of the name, with their `read`; those of `content.config.ts` must be in the app. One of either kind that the site shows to more readers than the archive stops the import before it writes; collections of which an archive does not say who reads them are named |
| entries                                               | with their id, path, locale, fields, text and publish dates. One in the trash is in the trash; one that is archived or past its end is a draft                                                                                                                                                                       |
| linked translations                                   | linked again after the entries they translate, on a site that links them; else written without the link, and named; a translation that is out of date is named, since the site does not mark it                                                                                                                      |
| files of the library                                  | with their folder, name, alternative text and focal point                                                                                                                                                                                                                                                            |
| menus, redirects                                      | added where the site has none of the name or the path; a redirect of a slug change becomes a plain one, to the page of the entry in its locale, and is left out and named when not everyone reads the collection of the entry, since a plain one answers everyone                                                    |
| the settings `feeds`, `timeZone` and `localeFallback` | set where the site has none, one by one; `localeFallback` needs `@hamur/i18n` in the app                                                                                                                                                                                                                             |

What does not come back is counted in the report: revisions, reviews and the audit log, files in the trash, edits of entries that are files of the app, members, invites, domains, the messages of forms, comments and every other setting, webhooks and `formsTo` among them, and the publish date of an entry that comes back as a draft. Nobody gets a right by an import: invite the members again. Every entry is by the user of the token. Users and access tokens are in no archive.

What is on the site is never written over: an entry with the id of one there is passed over, and one whose path another has is refused and named. So a second run adds only what is missing. A file the site refused, one over 5 GB too, is named and the exit code is 1; its entries are written all the same and get it from the next run that can bring it, while a menu or a redirect that names it waits for that run. A file of the same folder, name and bytes is not uploaded again.

**The file is not trusted.** It is read whole before anything is written. It is refused when it is cut short, when a checksum is wrong, when it holds a link or a path outside the archive, and when a later version made it: `was made by a later version of @hamur/cms (format 2, this one reads 1); update it and run the import again`. Nothing of it is unpacked but one file of the library at a time, into a temporary folder.

### Suspend, export and delete a site

**Suspended.** The public site answers the 503 of [Tenants](#tenants). Its admin opens and reads, and every write there, in `/api/_cms` and through [`cmsEntry`](#cmsentry), is a 403 `This site is suspended; the admin is read-only.`, at once on every instance: the status is read by the batch that writes, so a write that began before the suspend is refused too, and an upload whose bytes end after it is refused and not kept. For a site with [a database of its own](#a-database-per-site) the status is read right before the batch, so one that is running then still ends. `cms:due` publishes no scheduled entry of the site until it is active again.

**Export.** A user who may see all that an archive holds, as admins do, makes one on the settings page, with `POST exports`, or with [`hamur cms export`](/cli). An [access token](/api-reference/auth) of theirs needs the scope `cms:export`, else `GET exports` and `POST exports` are a 403 `An access token exports a site only with the scope "cms:export"`. The [policies](#roles-and-policies) are asked `Cms::settings`, every other action on the site and `Cms::readDrafts` on each entry, also on a deleted one whose revisions are still there, as a draft without an author; one that is refused is a 403 `An export holds all of the site, and you may not do Cms::users on it`. The task `cms:export` writes it to the blob store as `<tenant>/exports/<time>.tar.gz`, one per site at a time: a new one takes the place of the last. It holds:

| Path                           | What                                                                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `export.json`                  | `{ "format": 1, "read": { "posts": "everyone" } }`: the format of the archive, of which an import refuses a later one, and who reads each collection of `content.config.ts` |
| `tables/<table>.jsonl`         | every row of the site in every `cms_*` table but `cms_typing`, one JSON object a line, dates as ISO 8601                                                                    |
| `media/<id>.<extension>`       | each ready file of the media library                                                                                                                                        |
| `entries/<collection>/<id>.md` | each entry as Markdown, its fields as frontmatter, drafts and the trash too                                                                                                 |

The secrets of webhooks, the tokens of invites, those of domain checks, the [documents of bodies](#the-document-of-a-body), the code that tells the senders of comments apart and, in the export of the base site, the rows of the [audit log](#the-audit-log) that name other sites are left out; users, their passwords and access tokens belong to `@hamur/auth` and are not in it. Members are there by user id, and form submissions and comments with what visitors wrote. A file the blob store does not have is left out and logged.

`GET exports` answers `{ items, pending, failed }`: each item is `{ name, bytes, createdAt, url }`, `pending` is the name of an archive that is being made and `failed` the one whose run failed. Both are kept in the `data` storage mount, so every instance has to share it, with an atomic `increment`, as `cms:due` needs. `url` is signed for that archive, opens for 24 hours without a session, so share it as you would the archive, and then answers 403 `Invalid or expired link`. A second `POST exports` while one is made is a 409.

**Delete.** The platform role alone deletes a site, on the platform page or with `DELETE platform/<id>`. From then on the site, its admin too, answers the 404 of a host nobody owns, an export of it is asked for, and its admins find the link to that export on the page of [their sites](#your-sites). For `cms.tenancy.graceDays` days, 30 by default, `removesAt` in the answer, the platform role can restore it to `active` or `suspended`.

The task `cms:purge`, at `30 3 * * *` (UTC), then removes the site for good: every row of every `cms_*` table, in chunks, its files in the blob store below `<tenant>/.media/` and `<tenant>/search/`, then its export below `<tenant>/exports/`, and last its row of `cms_tenants`, with an audit row of the base site. From the first delete on nothing restores the site, and a run that stops is finished by the next. Download the export before `removesAt`. On a preset that runs no scheduled tasks call `runTask("cms:purge")` from a cron of your own.

It removes no site without an export whose rows were read after the delete: it asks for one, and from `removesAt` on it warns each night, `cms: site "a" was deleted 30 days ago or more and is kept, since it has no export; cms:export is asked for one again. The platform page can remove it without one`. For a site whose export failed, such as one too large for a task of the platform it runs on, the platform page then offers "Remove without an export", `DELETE platform/<id>` with `{ "withoutExport": true }`. That is a 409 before `removesAt`; after it the next `cms:purge` removes the site, and the audit log of the base site and the server's log name the user.

The id of a removed site, which is its address too, stays in `cms_removed_tenants`: a signup of it is the 409 of a taken address, so no later site gets what still names the old one, such as an access token, a session, a signed link or a row of your app. Do not give it to an entry of `site.tenants` either. What your app keeps of the site in tables of its own, the access tokens made there among them, or elsewhere in the blob store is yours to remove.

A suspend and a delete purge the copies a CDN keeps, at once and again by `cms:due` 35 seconds later, as for a [domain](#custom-domains).

### Signup

With `cms.tenancy.signup`, on by default, `<admin.path>/signup` on the base host asks a signed-in user for a site's name and address; a visitor signs in, or up, on the app's sign-in page (`auth.redirect.login`) first and comes back. `POST signup` writes the site as one batch: its `cms_tenants` row with the first plan of `cms.plans` and the status `provisioning`, `<slug>.<baseDomain>` as its verified primary domain, the user's membership as `admin`, the menu `main`, and a published first page at `/`. Then it sets the status `active`, and `url` in the answer is the handoff that opens the new site's admin. When that link cannot be made the site stands all the same: `url` is the address of its admin, and the `notice` beside it, which the signup page shows instead of leaving, says to send the signup again for the link or to sign in on the site. The first page goes to the first page collection of `content.config.ts` with `store: "db"`, without files, whose schema takes a `title` alone; without such a collection there is no page, and the menu links `/`.

The slug is the tenant id. A signup that stops between the batch and the status leaves a `provisioning` site, which answers no request: the same user's next signup of that address finishes it, and so does `cms:due`, at most 100 sites a run and the oldest first, those that failed in the run before after the others, where the preset runs scheduled tasks. Once the site is active, that user's signup of the address changes nothing and answers 200 with a new link to the admin, while the user is an admin of the site. A host that was asked for before its signup answers the site once the 5 seconds a miss is kept are over.

| Case                                                                                                                                             | Status | Message                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| the address is another user's or was a removed site's, of two signups at once for one of them                                                    | 409    | `The address a.sites.example.com is taken`                                                                                         |
| the slug is `www`, `admin`, `api`, `mail` or `base`, or `site.tenants` or the base site has its id or host                                       | 422    | `admin is reserved; choose another address`                                                                                        |
| the slug is no host label in lower case; one with `--` as its third and fourth characters, such as `xn--…`, could show as the letters of another | 422    | `slug must be 1 to 63 of a-z, 0-9 and "-", with no "-" at either end and no "--" as its third and fourth characters (got "xn--a")` |
| the name is empty or over 100 characters                                                                                                         | 400    | `name must be a string of 1 to 100 characters (got "")`                                                                            |
| a user's eleventh signup in an hour                                                                                                              | 429    | `Too Many Requests`                                                                                                                |
| the [database of the site](#a-database-per-site) could not be made                                                                               | 503    | `a.sites.example.com is yours, but the site is not ready yet. Press "Create site" again in a few minutes.`                         |

### Custom domains

A member who may `Cms::settings` adds a domain to a site on the settings page or with `POST domains`. It answers no request until it is verified: the owner of the domain sets the DNS record the page shows, a TXT record `hamur-verify=<token>` at `_hamur.<domain>`, and presses "Check". The check asks `cms.tenancy.dnsResolver`, a DNS-over-HTTPS URL that answers `application/dns-json`, with `name` and `type=TXT` in the query, such as `https://cloudflare-dns.com/dns-query`. The record counts at that very name, not at one it is an alias of. Without `dnsResolver` the page shows `Custom domains need cms.tenancy.dnsResolver in the app's config`, and `POST domains` answers 501 with it.

Each site's token is random and its own, and a domain that is removed and added again has a new one. Sites may add the same domain, and the first whose record is found has it. Leave the TXT record in place after the check. A verified domain stays the site's even when its record goes, and nothing checks it on a schedule, but once the record is gone, another site that shows its own takes the domain. The check of that site asks the resolver once, since the records of every site stand at one name: with the holder's record among them it answers 409, and without it the domain changes hands in one batch. The holder's is no longer verified and stops serving, the other site's is verified, and both sites get an audit row. A lookup without a definite answer changes nothing, one whose answer is cut short (`TC`) or holds a record that cannot be read included. An answer judges only the verification that stood when the check began: a holder that lost the domain meanwhile and verified it again keeps it. A site that loses its primary domain goes on at its first address, and its settings page says so beside the record and "Check", which gets the domain back by the same rule.

One domain is primary, and its origin is the site's `url`. A change takes effect within 30 seconds, in cached pages too, since their keys [hold the site's `url` and name](/api-reference/storage-details#route-rules), and a domain that changes hands at once in the instance that checked it.

On `vercel` the CDN keeps the answers of a `swr` or `cache` rule too, by host and path. Another primary domain, a lost domain and a removed one purge the copies of their site by the tag [`hamur:tenant:<id>`](/caching-and-isr#revalidation-by-preset), at once and again by the first `cms:due` 35 seconds or more later: an instance keeps a tenant for 30 seconds, after a lookup of at most 5. The second purge is written to the storage mount `data` before the change, which is refused when that fails, and its 35 seconds are counted again once the change is made. Where that cannot be written, or the process ends first, each `cms:due` purges the site for an hour from 35 seconds on, since it cannot tell when the change was made. A purge that fails is tried again by each `cms:due` until it works. That needs credentials in [`server.cdnPurge`](/api-reference/storage-details#cdn-tags-and-purge). Without credentials the change is made and the admin's answer to it has a `notice`, which the settings page shows with the domain: `The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire.` The CDN then shows the old site's pages at a domain that moved, to the new owner's visitors too, for the `s-maxage` of each copy (`swr: 3600` is up to an hour), and the first visitor of each page after that still gets the old copy while the CDN fetches the new one, for a year when `staleMaxAge` is not set. So a service whose sites have domains of their own sets `server.cdnPurge`, or a short `maxAge` and `staleMaxAge`. A CDN of your own in front is yours to purge. On `netlify` the CDN keeps no answer of a `swr` or `cache` rule of an app with tenants ([Caching and ISR](/caching-and-isr#revalidation-by-preset)).

| Case                                                                                                                                                                              | Status | Message                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `host` is no domain name: a URL, a port, a wildcard, an IP address, one label                                                                                                     | 422    | `host must be a domain such as "www.example.com" (got "shop")`                                                                            |
| `host` ends with `alt`, `arpa`, `example`, `internal`, `invalid`, `local`, `localhost`, `onion` or `test`, which no public domain does, while `baseDomain` ends with none of them | 422    | `shop.internal can never be a public domain: .internal is reserved; add a domain of your own`                                             |
| `host` is the base domain, a host of the base site or of `site.tenants`, or below the first two                                                                                   | 422    | `a.sites.example.com is an address of this service; add a domain of your own`                                                             |
| the site has the domain                                                                                                                                                           | 409    | `shop.com is a domain of this site already`                                                                                               |
| the check finds no record with the token                                                                                                                                          | 409    | `No TXT record "hamur-verify=…" at _hamur.shop.com yet; a change of DNS can take a while to show`                                         |
| the record of the other site that has the domain is still there                                                                                                                   | 409    | `shop.com is the domain of another site, whose TXT record is still at _hamur.shop.com; remove that record from the DNS, then check again` |
| the site removed the domain and added it again during the check                                                                                                                   | 409    | `shop.com was added to this site again during the check; add its new TXT record, then check again`                                        |
| another site verified the domain, or its holder did again, during the check                                                                                                       | 409    | `Another site verified shop.com during the check; check again`                                                                            |
| the CDN's second purge cannot be kept, before the change is written                                                                                                               | 503    | `Nothing changed: the purge of the CDN's copies could not be kept in the data storage mount. Try again`                                   |
| the resolver fails, gives a part of the records or one that cannot be read, or does not answer in 5 seconds                                                                       | 502    | `The check could not be completed: the DNS resolver gave no answer for _hamur.shop.com. Nothing changed; try again`                       |
| a domain that is not verified is made primary                                                                                                                                     | 409    | `shop.com is not verified yet; check its TXT record first`                                                                                |
| the primary domain is removed                                                                                                                                                     | 409    | `shop.com is the primary domain; make another one primary first`                                                                          |
| the address of the signup is removed                                                                                                                                              | 409    | `a.sites.example.com is the first address of this site and stays`                                                                         |
| a site adds and checks more than ten times a minute                                                                                                                               | 429    | `Too Many Requests`                                                                                                                       |

A domain is kept in lower case and an IDN as punycode, so `München.de` is `xn--mnchen-3ya.de`. Each change writes an audit row with the action `domain`; the one of a domain that was lost names no user. `record` is left out for the site's first address, and `lostAt` is the time the domain went to another site.

`GET /_hamur/cms/domains/check?domain=<host>`, below `app.baseURL`, tells a TLS terminator whether to request a certificate, such as the `ask` of Caddy's on-demand TLS: 200 for a verified domain of a site that is `active` or `suspended`, whatever its suffix, 404 for anything else, both without a body. It answers on every host, since the terminator asks at the server's own address. It asks the tenant source, so an answer is kept 30 seconds and a miss 5. The host of the base site is not a site's domain and answers 404: give it a certificate of its own.

### Messages of refused requests

The messages the sections above do not show. Each answer is `{ "message" }` with the status. The values in them are examples.

**Collections and their schemas.** A problem of a schema names its place, `schema.properties.title`:

| Status | Message                                                                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 400    | `name must start with a small letter and hold at most 64 letters and digits (got "Events")`                                                                                                      |
| 400    | `type must be "page" or "data" (got "x")`, `singleton must be a boolean (got "yes")`, `a collection has no key "x"`                                                                              |
| 409    | `posts is a collection of the app; choose another name`, `the collection "events" exists already`                                                                                                |
| 409    | `This collection changed since you opened it (version 1, now 2). Reload to see the changes.`                                                                                                     |
| 404    | `no collection "events" on this site`                                                                                                                                                            |
| 422    | `schema must be a JSON Schema of type "object" (got "x")`, `schema.properties.a must be a JSON Schema object (got 1)`                                                                            |
| 422    | `schema.properties.a must have a type or an enum`, `schema.properties.a.type must be one of string, number, integer, boolean, object, array (got "null")`                                        |
| 422    | `schema.properties.a.type must be "array", the Markdown AST of x-hamur-cms "markdown" (got "object")`                                                                                            |
| 422    | `schema.properties.a.x-hamur-cms must be "textarea", "media", "markdown" or { "reference": "<collection>" } (got "x")`                                                                           |
| 422    | `schema.properties.a.type must be "string", the type of the field type "acme-color" (got "number")`                                                                                              |
| 422    | `schema.properties.a.format must be "date" or "date-time" (got "email")`                                                                                                                         |
| 422    | `schema.properties.a.enum must list at least one value (got [])`, `schema.properties.a.enum lists 501 values; it takes at most 500`, `schema.properties.a.enum[3] is longer than 200 characters` |
| 422    | `schema.required names "b", which is not in properties`, `schema.required names "a" twice`                                                                                                       |
| 422    | `schema has a field "id", which every entry has; choose another name`, `schema has a field "toc", which every page has; choose another name`                                                     |
| 422    | `schema has a field "a.b"; a field is 1 to 100 characters without ".", "[", "]" or "$"`                                                                                                          |
| 422    | `schema has more than 500 fields`, and `… nests more than 8 deep` with the place                                                                                                                 |

**The source of a document**, with the line where it is known:

| Status | Message                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------ |
| 422    | `Callout is no block of this site: a block is a component whose propsSchema gives a JSON Schema` |
| 422    | `"x" is not a prop Callout declares`, `"style" cannot be the name of a slot of Callout`          |
| 422    | `A link is a path, or a URL of http, https, mailto, tel or sms (got "javascript:x")`             |
| 422    | `An image is a path, or a URL of http or https (got "data:x")`                                   |
| 422    | `"onclick" cannot be an attribute of "a"`                                                        |

**Entries, dates and reviews:**

| Status | Message                                                                                                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `at or until must be sent: the date to move`, `at must be later than now (got 2026-01-02T03:04:05.000Z)`                                                                                              |
| 400    | `review must be "requested" or "changes" (got "x")`, `note must be a text of 1 to 2000 characters that says what to change`                                                                           |
| 400    | `from must be the version of a revision, or "file" (got "x")`, `to must be the version of a revision (got "x")`, `revision must be the version of a revision, an integer (got "x")`                   |
| 400    | `cursor must be a cursor this API returned`, `entry must be a collection and an id, such as posts/a (got "x")`                                                                                        |
| 400    | `field must be a string (got 1)`                                                                                                                                                                      |
| 409    | `"title" is being edited by Ada`, for a save of a field [another member holds](#who-else-has-an-entry-open)                                                                                           |
| 400    | `tab must be 8 to 64 letters, digits, "_" and "-" (got "a.b")`, `message must be a JSON object (got "x")`, `message.changes hold changes of another tab`                                              |
| 400    | `Send body or typing, not both`, `typing must have doc, a string, and changes, an array`, `typing.changes hold something that is no change`, `typing.changes follow changes this entry does not have` |
| 413    | `This body holds too many changes to take more. Copy what is not saved, and open the entry again when nobody else has it open`, `The tables of posts/a would have more than 50000 cells`              |
| 409    | `The body of posts/a was started anew since you opened it`, for a save of [changes](#the-document-of-a-body)                                                                                          |
| 501    | `This server carries no messages between editors`                                                                                                                                                     |
| 409    | `posts/a is not from a file`, for a comparison with the file                                                                                                                                          |
| 409    | `posts/a is shown at https://example.fr, and the live preview opens pages of this address only; use "Share preview"`                                                                                  |

**Media:**

| Status | Message                                                                                                                                                                                                         |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `name must be a file name of 1 to 255 characters, without "/" (got "a/b")`, `folder must be "" or names with "/" between them, such as "blog/2026" (got "/")`                                                   |
| 400    | `type must be a media type such as "image/png" (got "png")`, `bytes must be the size of the file, an integer from 1 (got 0)`, `replaces must be the id of a file (got 1)`                                       |
| 400    | `an upload has no key "x"; it takes name, type, bytes, folder, alt, focal and replaces`, `a file has no key "x" to change; it takes name, folder, alt and focal`                                                |
| 400    | `focal must be null or { x, y }, each from 0 to 1 (got {"x":2})`, `version must be the version of the file you opened, an integer (got "x")`, `upload must be the id of the upload that takes the file's place` |
| 409    | `a.png was uploaded already`, `a.png is in the trash; restore it first`                                                                                                                                         |
| 409    | `a.png changed since you opened it (version 1, now 2). Reload to see the changes.`                                                                                                                              |
| 409    | `a.png is used by 3 entries; send confirm: true to move it to the trash`, or `to delete it`                                                                                                                     |

**Menus, redirects, settings and sites:**

| Status | Message                                                                                                                               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `items[0].label must be a string that is not empty (got "")`, `items[0].entry must be "<collection>/<id>" (got "a")`                  |
| 400    | `read must be "everyone", "signedIn" or "policy" (got "members")`                                                                     |
| 422    | `read must be "everyone": this site is built as files that everyone can read`, in the admin of a static site                          |
| 409    | `This menu changed since you opened it (version 1, now 2). Reload to see the changes.`                                                |
| 400    | `from must be a path on this site, one "/" first, at most 512 characters, without a query or fragment (got "a")`                      |
| 404    | `no redirect from "/x" on this site`                                                                                                  |
| 422    | `settings.timeZone must be the IANA name of a time zone, such as "Europe/Istanbul" (got "x")`                                         |
| 422    | `settings.theme must be one of "paper", "ink" (got "dark")`                                                                           |
| 422    | `settings.extensions must list extensions of the app: acme-shop (got "x")`                                                            |
| 422    | `settings.comments.collections: no collection "x" with entries on this site`                                                          |
| 422    | `settings.comments.guests must be true or false (got "x")`                                                                            |
| 403    | `An access token does not change comments; a member does in the admin`                                                                |
| 400    | `status must be "pending", "approved" or "spam" (got "x")`                                                                            |
| 404    | `This comment is not there any more`                                                                                                  |
| 400    | `settings has no key "x" this API saves`                                                                                              |
| 409    | `An export of this site is being made; it is listed once it is done`                                                                  |
| 400    | `a site has no key "x" this API changes`, `a delete has no key "x"; it takes withoutExport`, `withoutExport must be true (got false)` |
| 409    | `Site "a" is active; only a deleted one is removed without an export`                                                                 |
| 409    | `Site "a" can be restored until 2026-02-01T00:00:00.000Z; it is removed without an export only after that`                            |

**Log lines** that ask nothing of you, since a later run heals them:

| Line                                                                                                                 | Healed by            |
| -------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `cms: entry a of a was written but not announced; the next sweep announces it`                                       | `cms:due`            |
| `cms: a menu of a was written but not announced; the next sweep announces it`                                        | `cms:due`            |
| `cms: media file <id> of site a was changed but not announced; the next sweep announces it`                          | `cms:due`            |
| `cms: the collection x of a was saved but not announced; cached answers keep the old one until cms:due announces it` | `cms:due`            |
| `cms: who may read the collection x of a changed and could not be announced; tried again in 1 minute`                | `cms:due`            |
| `cms: the settings of a were saved but not announced; cached answers that read them change within 600 s`             | the age of the entry |
| `cms: the requests of site a could not be counted; the next write adds them`                                         | the next write       |
| `cms: the entries of site "a" could not be counted; the next cms:purge counts them`                                  | `cms:purge`          |
| `cms: site "a" could not be removed; the next cms:purge goes on with it`                                             | `cms:purge`          |

## `@hamur/cms/server`

Server code of the app.

@include samples/cms/site.ts

### `useMedia`

```ts
function useMedia(event: HamurEvent, id: string | null | undefined): Promise<CmsMedia | null>
```

The file an entry's media field holds by its id, as a page shows it. `null` for an empty field, and for a file that is not there, is in the trash or is another site's.

@include samples/cms/covers.ts

`url` goes into `Img` as it is, which makes the sizes a page needs; `position` keeps the focal point in view where CSS crops the picture.

@include samples/image/react/covers.tsx

The calls of one request that do not wait for each other make one query, as under `Promise.all` above; an `await` in a `for` loop makes one query a round. In a cached answer it adds the tag `cms:<tenant>:media`, which a replace, a new alt text or focal point, the trash and a restore revalidate through `cms:announce` as a menu write does, so a cached page is right at the next request after it. A page prerendered by any preset but `static` fails with `/about was prerendered and read the media library; a prerendered file never shows a change; remove prerender from its route rule or use swr`.

### `handoffURL`

```ts
function handoffURL(event: HamurEvent, tenant: string): Promise<string>
```

The address that signs the session's user in to the admin of the site `tenant` on that site's own host: the link a list of sites of your own on the base host opens, as the [page of the admin](#your-sites) does. It is made on the base host only, from the session of the base host; on a site's host it is the 403 `A link that opens a site's admin is made on the base host only`. Its token works once, for 60 seconds, on that host only and from a page of the base host: that page must send its origin as `Referer`, as Hamur's default `Referrer-Policy` does and `no-referrer` or `same-origin` does not.

Call it in a `POST` that passes the [origin check](/sessions-and-security), never in a `GET`: any page can send a visitor to a `GET`, which would leave their session on a site of that page's choice. It makes a session, not a membership: a user who is no member of the site gets the admin's 403. Without a session it is a 401, and 404 for `"base"` and for a site that does not exist, is still being made or is being deleted. A suspended site gets a link, since its admin stays reachable.

### `useMenu`

```ts
function useMenu(event: HamurEvent, name: string): Promise<CmsMenuItem[]>
```

The items of the menu `name` of the request's site, `[]` without such a menu. An item with an `entry` has that entry's current path as its `url`, so a slug change keeps the menu right. An item whose entry visitors cannot read (a draft, one in the trash, one of a collection the app no longer has or that not everyone reads, for a member too) is left out, or keeps its label alone when it has children that can be read.

In a cached answer it adds the tag `cms:<tenant>:menus`, which every menu write revalidates through `cms:announce` as an entry's write does, and the tag of each collection its items name. The entries are read with `queryCollection`, so a prerender of a page whose menu names an entry of a collection with `store: "db"` fails as that query does.

### `useComments`

```ts
function useComments(
  event: HamurEvent,
  entry: { collection: string; id: string },
  options?: { limit?: number; cursor?: string | null },
): Promise<CmsCommentList>
```

The approved [comments](#comments) of an entry of the request's site, with the form that sends one, as [`CmsComments`](#cmscomments) draws them:

@include samples/cms/comments.ts

`limit` is the threads one read gives, 1 to 50 and 20 by default, each with all of its answers; `cursor` is the `next` of the read before, for the older ones. Another `cursor` is a 400. It is `{ count: 0, items: [] }` for an entry the request may not read, as `queryCollection` answers it, for one whose page has a `basicAuth` or `ipRestriction` rule the request does not pass, and for a collection that takes no comments. No cache stores the answer for a page with such a rule.

In a cached answer it adds the tag `cms:<tenant>:comments:<collection>:<id>`. The handler above is cached, so the tag joins a cached page that calls it, too. The list holds nothing of who asks, so it can be cached for everyone; for a collection that not everyone [reads](#collections-made-in-the-admin) no cache stores it, and a reader who may not read the entry gets no comment, no count and no form. In a prerender it fails with `/about was prerendered and called useComments(); a prerendered file never shows a new comment; remove prerender from its route rule or use swr`.

```ts
interface CmsCommentList {
  count: number // shown on every page together, answers too
  items: CmsComment[] // the newest first
  next?: string // the cursor of the older ones
  form?: {
    action: string // an answer adds &parent=<id>
    fields: FormField[]
    signIn?: string // the sign-in page, when only accounts may comment
  } // left out where no comment is taken
}
interface CmsComment {
  id: string
  name: string // "" for a deleted one
  at: string
  body: CommentNode[]
  deleted?: true // kept as the place of its answers
  replies?: CmsComment[] // the oldest first
}
type CommentNode =
  string | [tag: "p" | "strong" | "em" | "a" | "br", attributes: Record<string, string>, ...children: CommentNode[]]
```

### `useTenant`

```ts
function useTenant(event: HamurEvent): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined>
```

The `cms_tenants` row of the request's site, `undefined` for a site without one (one of `site.tenants`, or the base site before [its setup](#the-first-setup)). The `plan` of the base site is the column's default, `free`, and [limits nothing](#plans-and-usage). The id alone is `useSiteConfig(event).tenant`, which reads no database. In a cached answer it adds the tag `cms:<tenant>:settings`. `settings.timeZone` is the [time zone](#dates-and-the-time-zone) of a site that chose one, and `settings.theme` its [theme](#themes), left out when the app has `cms.themes` and does not list it. `settings` has no key `webhooks`, since a [webhook](#webhooks) holds a secret and its URL may hold a token.

### `cmsEntry`

```ts
function cmsEntry(event: HamurEvent, collection: string): CmsEntryWriter
```

The changes of the [write API](#the-write-api) for the app's own server code, on the request's site, with the same checks and no HTTP between. They are made for the user of the session or, under [`requireAccessToken`](/api-reference/auth#requireaccesstoken), of the token. A refusal is thrown as a `HamurError` with the status and the message of the table there; a 422 has its `issues` in `data`. The handler that calls it answers for the request's origin, as every handler of the app does.

@include samples/cms/cms-entry.ts

### `CmsEntryWriter`, `CmsEntryInput`

```ts
interface CmsEntryInput {
  path?: string | null // an app path; null for none
  data?: Record<string, unknown> // the whole form, which the collection's schema checks
  body?: unknown // the Markdown AST
}
interface CmsEntryWriter {
  create(
    entry: CmsEntryInput & {
      id?: string
      locale?: string
      translationOf?: string // the id of the entry it translates
      data: Record<string, unknown>
    },
  ): Promise<{ id: string; version: number }>
  update(id: string, change: CmsEntryInput & { version: number }): Promise<{ version: number }>
  publish(
    id: string,
    options: { version: number; at?: Date | string; until?: Date | string | null },
  ): Promise<{ version: number; status: "draft" | "scheduled" | "published" | "archived" }>
  unpublish(
    id: string,
    options: { version: number },
  ): Promise<{ version: number; status: "draft" | "scheduled" | "published" | "archived" }>
  schedule(
    id: string,
    options: { version: number; at?: Date | string; until?: Date | string | null },
  ): Promise<{ version: number; status: "draft" | "scheduled" | "published" | "archived" }>
  review(
    id: string,
    options: { version: number; review: "requested" } | { version: number; review: "changes"; note: string },
  ): Promise<{ version: number; review: "requested" | "changes" }>
  delete(id: string, options: { version: number; purge?: false }): Promise<{ version: number }> // to the trash
  delete(id: string, options: { version: number; purge: true }): Promise<void> // one in the trash, for good
  restore(
    id: string,
    options: { version: number },
  ): Promise<{ version: number; status: "draft" | "scheduled" | "published" | "archived" }>
}
```

What `cmsEntry` returns, and the fields of an entry it takes. `restore` takes the `version` that `delete` resolved.

Once a call has resolved, the next read of the same process sees the write, in the same request too; other processes see it with its [announce](#publishing). When the cache tag of the collection could not be expired, the write stands, the error is logged, and a cached read may show the entry as it was until the announce expires the tag; `cms:due` repeats an announce that failed. An invalid `Date` anywhere in the argument throws a `TypeError` with its place before anything is written: `cmsEntry: until is an invalid Date`, or `data.startsAt` for a field. `until: null` stays "no end".

### `CmsUser`, `CmsUsers`

```ts
interface CmsUser {
  id: string
  name?: string
  email?: string
  emailVerified?: boolean // the app has made sure that the email is the user's
  platform?: boolean // the platform role: the user manages the sites on the base host
}
type CmsUsers = (ids: readonly string[]) => Promise<Iterable<CmsUser>> | Iterable<CmsUser>
```

The default export of the file `cms.users` names: it gives the users of the ids it gets, and one it leaves out has no email. [Invites](#invites) shows one.

## `@hamur/cms/html`, `@hamur/cms/react`, `@hamur/cms/preact`, `@hamur/cms/vue`, `@hamur/cms/svelte`, `@hamur/cms/solid`, `@hamur/cms/qwik`, `@hamur/cms/angular`

One entry for each UI library, with the same exports.

### `CmsForm`

```ts
export { CmsForm as default } from "@hamur/cms/react"
```

The block that shows a [form](#forms), as the default export of `app/components/content/CmsForm.ts`. In html it is a function that returns a string. It renders nothing without an `action` or without `fields`.

### `CmsFormProps`

```ts
interface CmsFormProps {
  form: string // the name of the form; what an entry gives
  action?: string // filled in as the page is read
  fields?: readonly FormField[] // filled in as the page is read
}
```

### `CmsComments`

Draws the `comments` a page got from [`useComments`](#usecomments): a `<section class="cms-comments" id="comments">` with the number, the threads, a form to answer each, a link to the older ones (`?comments=<cursor>`) and the form. It needs no script, and draws nothing where there is no comment and none is taken. In html it is a function that returns a string:

@include samples/cms/comments-page.ts

In Angular it is the component `<hamur-cms-comments [comments]="…">`. The date stands as `2026-12-18` in a `<time>`. For markup of your own, draw the list yourself: `body` is a tree of few tags, so never put a text of it into HTML unescaped.

### `CmsCommentsProps`

```ts
interface CmsCommentsProps {
  comments: CmsCommentList
}
```

## `@hamur/cms/client`

What an [extension of the admin](#extensions-of-the-admin) imports. The browser code of the [live preview](#live-preview) is not here: it is built ahead with the admin, and the module adds its script to a page in the frame itself.

### `defineCmsExtension`

```ts
function defineCmsExtension(extension: CmsExtension): CmsExtension
```

Marks the default export of a file of `cms.extensions`. The build runs the file and refuses one without the mark.

### `CmsExtension`, `CmsFieldType`, `CmsExtensionPage`, `CmsExtensionPanel`

```ts
interface CmsExtension {
  name: string // lower-case letters, digits and "-"
  fields?: Record<string, CmsFieldType> // by the x-hamur-cms value they render, with a hyphen
  pages?: CmsExtensionPage[]
  panels?: CmsExtensionPanel[]
}
interface CmsFieldType {
  label: string // its name among the kinds of field at /collections
  schema?: Record<string, unknown> // of a new field of this kind, default { type: "string" }
  element: CmsElementLoader<CmsFieldElement<any>>
}
interface CmsExtensionPage {
  path: string // one segment with a hyphen, such as "acme-stock"
  title: string
  can?: CmsExtensionRight // "Cms::read"
  element: CmsElementLoader<CmsPageElement>
}
interface CmsExtensionPanel {
  title: string // unique in its extension
  can?: CmsExtensionRight // "Cms::settings"
  element: CmsElementLoader<CmsPageElement>
}
```

What an extension adds. The `schema` of a field type takes the keywords of [a collection made in the admin](#collections-made-in-the-admin).

### `CmsElementLoader`, `CmsExtensionRight`

```ts
type CmsElementLoader<E extends HTMLElement> = () => Promise<{ default: new () => E }>
type CmsExtensionRight =
  "Cms::read" | "Cms::media" | "Cms::menus" | "Cms::redirects" | "Cms::collections" | "Cms::users" | "Cms::settings"
```

A loader imports the module whose default export is the class of an element. The rights are those of the [policies](#roles-and-policies) that name no entry.

### `CmsFieldElement`, `CmsFieldInfo`

```ts
interface CmsFieldElement<T = unknown> extends HTMLElement {
  value: T | undefined
  field?: CmsFieldInfo | undefined
}
interface CmsFieldInfo {
  label: string // the schema's title, else the key
  required: boolean
  schema: Record<string, unknown>
}
```

The element of a field type. It gets a copy of the stored value, `undefined` for an empty field, which may be older than the schema and of another shape.

### `CmsPageElement`, `CmsAdminContext`

```ts
interface CmsPageElement extends HTMLElement {
  admin?: CmsAdminContext | undefined
}
interface CmsAdminContext {
  readonly base: string // the URL path of the admin, app.baseURL included
  readonly timeZone: string | undefined // of the site; undefined is UTC
  open(path: string): void // opens a page of the admin, such as "/media", without a reload
}
```

The element of a page or a panel, and what the admin sets on it before it is connected.

## `@hamur/cms/cli`

Internal: an app never imports it, and any release may change it.

### `runCmsCommand`

```ts
function runCmsCommand(
  args: {
    command: "init" | "migrate" | "pull" | "export" | "import"
    to?: string
    site?: string
    token?: string
    format?: string
    file?: string
    collection?: string
    map?: string[]
    path?: string[]
    dryRun?: boolean
    allTenants?: boolean
    out(line: string): void
  },
  hamur: HamurContext,
): Promise<number>
```

The body of `hamur cms`: the core CLI makes the context (the dev config, or the production one with `--prod`) and calls it, so the core holds no `@hamur/cms` code. `init` copies the [policies of the roles](#roles-and-policies), `cms.cedar`, to `server/policies/`, leaving a file that is there. `migrate` runs `hamur db migrate --connection <cms.connection>`, and with `allTenants` brings the [database of each site](#a-database-per-site) to the last migration after it; `pull` writes `.hamur/types/cms.d.ts` ([Collections made in the admin](#collections-made-in-the-admin)); `export` asks the site at `site` for an [archive](#suspend-export-and-delete-a-site) with the access token `token` and writes it to the file `to`; `import` writes `file` to the site at `to`, with `collection`, `map` and `path` as the options of the command give them: its `format` is `wxr`, a [WordPress export](#import-from-wordpress), `markdown`, a [folder](#import-a-folder-of-markdown), or `archive`, an [archive](#import-an-archive). Without `cms()` in `use` it throws `hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use`.

## `@hamur/cms/diagnostics`

Internal: an app never imports it, and any release may change it. The rows of the package's diagnostic codes, `DIAGNOSTICS`, each a `DiagnosticRow` of `hamur/kit`. `hamur`'s CLI and the error pages read them.
