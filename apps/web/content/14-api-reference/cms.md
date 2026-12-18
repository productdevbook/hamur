# `@hamur/cms`

The first-party CMS module: pages, posts, menus and media edited while the site runs. Add it to `use` after `content()`, `db()`, `auth()` and `blob()`, which it needs, and pass its options to its call, `cms({ … })`. `@hamur/image` is used when it is in `use` too.

@include samples/cms/config.ts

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

A route rule with `isr` fails the build where `@hamur/cms` cannot purge it:

- `vercel` keeps `isr` pages in its CDN by path and `cache.allowQuery`, ignores `Vary` and reads no tag: `routeRules["/blog/**"] sets isr, which the vercel preset keeps in its CDN by path and @hamur/cms cannot purge; use swr or cache`.
- `netlify` answers `isr` with the tags, so a rule is allowed without tenants. With tenants, from `site.tenants` or a tenant source such as the one `cms.tenancy` adds, it fails: `routeRules["/blog/**"] sets isr; with site.tenants the netlify preset's durable cache is not known to key on the host; use swr or cache`.

The checks run in a build, not in `hamur dev`. A message names the first rule that sets `isr`.

### `CmsOptions`

```ts
interface CmsOptions {
  connection?: string // default "default": the db connection that holds the CMS tables
  admin?: { path?: string; deployment?: "same" | "separate" } // "/admin", "same"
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
  extensions?: string[] // []
  themes?: string[] // []
  retentionDays?: number // 30
}
```

A key the module does not have fails with `cms.tenants is not an option` (a nested one with its path, `cms.admin.mount is not an option`). The other messages, each with the value it got:

| Option                                                                                         | Message                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin.path`                                                                                   | `cms.admin.path must start with "/" and not end with "/" (got "admin/")`                                                                                                                                       |
| `admin.deployment`                                                                             | `cms.admin.deployment must be "same" or "separate" (got "x")`                                                                                                                                                  |
| `rebuildHook`                                                                                  | `cms.rebuildHook must be an https URL (got "x")`; with `admin.deployment` `"same"`: `cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site` |
| `tenancy.baseDomain`                                                                           | `cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got "*.a.com")`                                                                                                         |
| `tenancy.isolation`, `plans.<name>.isolation`                                                  | `cms.tenancy.isolation must be "rows" or "database" (got "x")`                                                                                                                                                 |
| `mixed.maxRows`, `search.maxBytes`, `tenancy.graceDays`, `retentionDays`, each limit of a plan | `cms.mixed.maxRows must be a positive integer (got 0)`                                                                                                                                                         |
| `plans`                                                                                        | `cms.plans must name at least one plan`                                                                                                                                                                        |
| `search.collections`                                                                           | `cms.search.collections[0] "x" is not a collection with store: "db"`                                                                                                                                           |
| any other value of the wrong type                                                              | `cms.tenancy.signup must be a boolean (got "yes")`                                                                                                                                                             |

### Tables and app SQL

The tables of the CMS start with `cms_`, and the prefix is the module's. The build refuses a tagged template (`.sql`, `.first` or `.run`) of a server file outside `@hamur/cms` that names a table starting with `cms_`, one of the app's own too, since SQL written by hand has no tenant scope:

```
server/api/stats.ts: SQL names the CMS table cms_entries; read CMS content with queryCollection, which scopes it to the request's tenant
```

A template whose text the build cannot read, such as a table name given by `${value}`, is not checked. Scope an app's own tables with `useSiteConfig(event).tenant`.

### `CmsEntry`

```ts
interface CmsEntry {
  id: string
  collection: string
  locale: string // "" without i18n
  path: string | null
  data: Record<string, unknown>
  body: unknown // the Markdown AST of the document
}
```

An entry as a query returns it. The columns of publishing (status, dates, version) are not fields of it.

### `CmsTenant`

```ts
interface CmsTenant {
  id: string
  slug: string
  name: string
  plan: string
  status: "provisioning" | "active" | "suspended" | "deleting"
  settings: Record<string, unknown>
}
```

### Tables

The module adds `migrations/<dialect>/` of `@hamur/cms`, for the dialect of `cms.connection` (`sqlite`, `postgres` or `mysql`), in the `db:migrations:dirs` hook of `@hamur/db`, under the namespace `cms`: four files numbered from `0001`, `0001_tenants`, `0002_content`, `0003_media` and `0004_site`, the same on every connector (`bun-sql`, `bun-sqlite`, `node-sqlite`, `d1`, `client`). They are recorded as `cms:0001` to `cms:0004` and apply before the app's own files, so an app migration may refer to a `cms_*` table, and the app's own `0001_init.sql` keeps its number.

Every table has `tenant_id`, first in its primary key and in each unique index, so a path, a slug or a media name is unique per tenant. `cms_domains` is keyed by `host`, which belongs to one tenant, and `cms_tenants` by `id`, the tenant id. `cms_entries` is keyed by `tenant_id`, `collection` and `id`, so two collections of one site may each hold an entry `index`.

| Table                                                                        | Holds                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `cms_tenants`, `cms_domains`, `cms_memberships`, `cms_invites`               | sites, their hosts, their members and invitations                        |
| `cms_collections`, `cms_entries`, `cms_revisions`                            | admin collections, entries (one row each) and copies of earlier versions |
| `cms_media`, `cms_media_usage`, `cms_menus`                                  | files, where an entry uses them, menus                                   |
| `cms_redirects`, `cms_audit`, `cms_usage`, `cms_submissions`, `cms_comments` | redirects, the audit log, counters, form submissions, comments           |

Dates are ISO 8601 text on SQLite and `timestamptz` (postgres) or `datetime(3)` (mysql) elsewhere; JSON columns are text on SQLite and D1, `jsonb` on postgres and `json` on mysql; a flag is a whole number, `0` or `1`. A MySQL table is `utf8mb4_bin`, so a path is case-sensitive as on the other databases, and the one primary domain of a tenant is a unique index over an expression, which needs MySQL 8.0.13.

An entry is one row: a save whose row would pass 1,900,000 bytes (the byte length of its text and JSON columns as written) is refused on every connector, whatever the database holds, with status 413 and `This entry is 2.1 MB; an entry holds at most 1.9 MB of text and blocks. Move images to the media library or split the page.`

### Collections read from rows

A collection of `content.config.ts` with `store: "db"` is rows of `cms_entries` on `cms.connection`: `id`, `path`, `locale` and `body` are their own columns, every other field is read from `data`. `queryCollection` (both forms), `POST /_hamur/content/query`, REST and GraphQL run its queries as one SQL statement, with three conditions taken from the request and never from the query:

1. the request's tenant (`useSiteConfig(event).tenant`, `"base"` without tenants);
2. `status` published or scheduled, `published_at` past and `unpublish_at` not yet past, unless the request is in draft mode and `can(event, "cms:readDrafts", { type: "Tenant", id })` allows it; an app whose `server/policies/` schema declares no action `"cms:readDrafts"` (principal the signed-in type, resource `Tenant`), or that has no policies, allows no one, and its draft requests read the published rows;
3. not hidden and not in the trash.

`status`, `published_at`, `unpublish_at`, `hidden`, `version`, `write_id`, `tenant_id`, `trashed_at`, `announced_version`, `review` and `translation_of` are not fields: a `where`, `order` or `select` that names one is refused with `queryCollection("posts"): "status" is not a field of the collection` (400 from the door and REST). On a `d1` connection a query binds at most 100 values, the most D1 takes in one statement, and one that would bind more is refused before it runs: `queryCollection("posts"): this query is too large for D1 (140 bound values, at most 100); use fewer conditions` (400 from the door and REST). The other connectors take every query `queryCollection` accepts.

In a cached answer the query first awaits `cacheTag(event, "cms:<tenant>:<collection>")`, and a lookup of one entry (`first()`, `path()`, a `where` on `id` or `path` with `=`) adds `cms:<tenant>:<collection>:<id>` for the entry it finds. Each part of a tag is percent-encoded as `encodeURIComponent` writes it, so the entry `post one` is `cms:<tenant>:posts:post%20one`, and an entry tag past the 256 characters of a tag is left out: the collection's tag, set beside it, reaches the entry. A prerender that reads one fails, through a cached function or an in-process `$fetch` too: `/docs/a was prerendered and read collection "docs", which has store: "db"; a prerendered file never shows a publish; remove prerender from its route rule or use swr`. On the static preset the build reads the base site's published rows through the connection as the prerender opens it, at its first read and after the migrations the build applies before its prerender, and `@hamur/content` writes them as it writes files; `hamur dev` and `hamur db` open nothing for it, and under `hamur dev` the rows are read at run time.

### Collections of files and rows

A collection with `source` and `store: "db"` keeps its files as the base, shared by every site, and each site changes it in its own rows of `cms_entries`. A row with the `id` of a file entry holds under `data` only the fields it changes, and `body` when the body changed: a query sees the file entry with those fields replaced, `body` whole. A hidden row removes the file entry from every query, and the file is never touched; once the row is gone the file entry is back. A row whose `id` no file has is an entry of its own, after the files.

Each query reads the site's rows of the collection, merges them over the file entries and runs the in-memory engine, so `where`, `order`, `skip` and `limit` see the merged entries. The published rows are read through a cached function keyed `["<tenant>","<collection>"]` and tagged `cms:<tenant>:<collection>`, so a revalidation of that tag reaches them, and they expire when the next published row of the collection reaches its `published_at` or `unpublish_at`, so a scheduled edit shows on time; a request that reads drafts reads them each time. In a cached answer the query awaits `cacheTag(event, "cms:<tenant>:<collection>")`, and a prerender that reads one fails as above.

A save of a file entry writes its row through the write batch below: the fields the edit changes from the file, `null` for one it drops, `body` when it changed, and the SHA-256 of the file entry under `data.$fileHash`, written again at every save. The fields a save gives are set over the entry as it reads; until its first save inserts the row the entry is at version 0, so of two first saves one answers 409 `This entry changed since you opened it (version 0, now 1). Reload to see the changes.` A trash of a file entry writes its hidden row instead, `published` from that moment so the entry is gone at once; a save of a hidden entry answers 404 `docs/a does not exist`, and a create with the id of a file entry 409 `docs/a exists already`. A save answers the entry's state in the admin: `file, edited` for a file entry, `admin` for one of its own. A write that adds a row once the site holds `cms.mixed.maxRows` (default 5000) in the collection answers 403:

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

The trash is not a status: a trashed entry is hidden in every status, a restore brings it back in the status it had, and a delete from the trash removes the row and keeps its revisions in `cms_revisions`. A delete that a restore beats answers 409 and writes no audit row. A new entry is at version 1; one created with the id of an entry deleted from the trash goes on from the last version kept of it.

Every write of an entry (a create, a save, a publish or schedule, an unpublish, an archive, a trash, a restore) is one `db.batch`, atomic on every connector, D1 included: an `UPDATE` of the row that requires the version the editor loaded and stamps the write's own id, then the revision and the `cms_audit` row, both selected by that id. A write that lost to another one changes nothing and answers 409 with the version it had and the version now:

```
This entry changed since you opened it (version 7, now 8). Reload to see the changes.
```

A create whose id is taken answers 409 `posts/a exists already`, and one whose path another entry of the collection and locale holds `/a is the path of posts/b`. A move the status refuses is a 409 too (`posts/a is scheduled; publish takes a draft entry`: only `cms:due` publishes a scheduled entry, while a schedule takes a draft or scheduled one), and so is a write to an entry in the trash (`posts/a is in the trash; restore it first`).

Once the batch has committed, never inside it, the write enqueues the task `cms:announce` with `{ tenant, collection, id, version }`. It revalidates `cms:<tenant>:<collection>` and `cms:<tenant>:<collection>:<id>` with `{ mode: "expire" }`, then sets the row's `announced_version` to the version, where it is lower. A delete has no row left to mark: its batch adds a row to `cms_deletes` with the row's `announced_version`, which the announce removes once the tags are revalidated and the events of the writes it had not announced are emitted. Each step is safe to repeat.

Before it marks a version, the announce emits an [app event](/events) for each write after `announced_version` up to the version, in order, decided by the revision of that write's version and the one before it at the moment of that write, so an announce that runs late emits what each write did. `cms.published` with `{ tenant, collection, id, version, path }` when visitors read the entry the write left: a publish, the sweep's move of a scheduled entry, a save or a restore of a published one. `cms.unpublished` with the same payload when the write took from visitors an entry they read: an unpublish, an archive, the trash, and an entry the sweep announces past its `unpublish_at`. In a mixed collection visitors read a file entry wherever they do not read the row over it: the unpublish or archive of a published edit of a file entry, or the sweep's announce of one past its `unpublish_at`, emits `cms.published`, since visitors read the file entry again; the trash of a file entry writes its hidden row, so it emits `cms.unpublished`: the file entry stops being public. A write that leaves what visitors read as it was emits nothing, unless they read its row: a draft saved or trashed, a publish scheduled, a scheduled entry unpublished before its time, a second unpublish, a draft edit of a file entry. A synchronous listener that throws fails the announce with the writes before its own marked, so the retry, or the announce of a later version, emits that write's event again. A queued listener runs later, outside the announce, with a queue's retries where the platform has them: its failure fails no announce, and no announce emits its event again.

The module adds the task `cms:due` to `scheduledTasks` at `"* * * * *"`, after the app's own tasks of that expression. Each minute it moves each `scheduled` entry whose `published_at` has come to `published`, through the same batch, so an edit at the same moment wins or loses as a whole; announces each entry whose `unpublish_at` has passed since the last sweep, which stays in its status, hidden by the read gate; then runs `cms:announce` for every entry whose `announced_version` is behind its version and every delete left in `cms_deletes`: a queue run lost after the commit is announced within a minute. A page read after `published_at` shows the entry without waiting for the sweep; a cached one shows it at most one sweep late. `cms:due` runs under `withLock("cms:due")` with a 60-second lease, so of several instances one sweeps at a time; a sweep stops taking steps 10 seconds before the lease ends and the next minute's sweep does the rest. The lock needs the `data` storage mount on a driver with an atomic increment, and the sweep keeps there where its announces of expired entries stopped, the time it last finished or the last entry it announced (entries of one `unpublish_at` in the order of tenant, collection and id), and writes it only while the lease holds. An expired entry whose announce failed holds that point, so the next sweep announces it again. On a preset that runs no scheduled tasks (`runsScheduledTasks` of `hamur/kit`), `cloudflare-pages` and the static presets among them, nothing is scheduled.

### Outputs at run time

On a server preset the build writes no file of a collection with `store: "db"`, so the module answers its pages' outputs at run time, each read for the request's site:

- **`<path>.md`.** A `GET` or `HEAD` of `<path>.md` (`/index.md` for `/`, below `app.baseURL`) of a published entry of a page collection with `store: "db"`, mixed ones too, answers `text/markdown; charset=utf-8` with the entry's body written by `stringifyMarkdown` and the fields an editor writes as its frontmatter (not `id`, `path`, `locale`, `body` or a field `@hamur/content` makes). Any other path passes on to the app, as does a page under a `basicAuth` or `ipRestriction` rule, which `content.raw` writes no file for either. `content.raw` stays off: on a server preset it fails the build with such a collection.
- **The sitemap.** With `seo()` in `use` the module adds a sitemap source (`addSitemapSource` of `@hamur/seo`) that lists the path of every published entry of those collections.

Each is a cached function whose first argument is the site's tenant id, tagged `cms:<tenant>:<collection>`, read without the visitor's cookies, so a draft never reaches it. A write's `cms:announce` revalidates the tag, so the next request after it shows the change.

### Tenants

With `cms.tenancy` the module adds a tenant source (`addTenantSource` of `hamur/kit`), so the sites made at run time are tenants as `site.tenants` entries are: their head, canonical, robots, sitemap, payload site, cache keys and access tokens follow them. A host the config list does not hold is answered from `cms_domains` joined to `cms_tenants`: a verified domain of a tenant whose status is `active` or `suspended` is `{ id, hosts: [host], url: "https://<primary host>", name, indexable }`, with `indexable` from the tenant's `settings.indexable` (default `true`). A tenant that is `provisioning` or `deleting`, and a domain not verified, answer nothing. `siteOfTenant(id)` finds a tenant by its primary verified domain in any instance, in a task or a queued mail too. Each instance keeps an answer 30 seconds, so a change of status or domain takes effect within that time.

With `cms.tenancy`, the source's `gate` answers every request but a prerender's before anything else does: the `request` hook, static and prerendered files, `_payload.json` files, `isr` seeds, route rules, the app's middleware and the cache.

- 404 `No site answers at this address.` (`text/plain`) on a host that is neither a tenant's nor the base site's (the hosts of `site.url` and `app.origin`), so the base site's content, its prerendered pages too, is never served on a host nobody owns; not under `hamur dev`, whose host is the dev server's. A platform that serves prerendered files from its CDN before the server runs serves them on any host it routes to the deployment.
- 503 `This site is suspended.` (`text/plain`, `Retry-After: 3600`) on a `suspended` tenant's site; its admin, `cms.admin.path` and below, stays reachable. An instance keeps every suspended status its source answered, however many tenants it serves.

Before any cache, on every request but a prerender's, the module's request step answers a `GET` or `HEAD` of a path that a `cms_redirects` row of the site holds, with the row's status (301, 302, 307 or 308) to its `to_path` below `app.baseURL` and the request's query (before a `#` fragment, and only when `to_path` has no query of its own), with `cache-control: no-store`. The table refuses a row whose `to_path` is not a path on the site: it starts with one `/`, never `//`, `/\` or a scheme. A row stored before that rule, or one with another status, is skipped and logged once per instance: `cms: the cms_redirects row of <tenant> from "<path>" is skipped: <why>`.

Rate limits count per site: the core keys `rateLimit` and the route rule's `rateLimit` by tenant.

A session holds the tenant it was written on, and `@hamur/auth` refuses it on another tenant's host with 401 `This session is not valid for this site`, deleting the cookie. A session written before the app had tenants is the base site's: it is read there and refused on a tenant's host. A user signed in on the base host reaches a site's admin through a handoff: a one-time token of 60 seconds (`createAuthToken` with purpose `cms-handoff` and the tenant and user as data) on `https://<tenant host><admin.path>/handoff?token=…`, which spends it, writes that site's session for the user and sends the browser to the admin; a session cookie this site refuses is deleted first, so the link still signs in. A token that is used, expired, of another purpose or made for another site answers 400 `This sign-in link is used or expired. Open the site's admin again from your account.`

## `@hamur/cms/server`

Server code of the app. Nothing is exported yet.

## `@hamur/cms/client`

Browser code of the live preview. Nothing is exported yet.

## `@hamur/cms/cli`

### `runCmsCommand`

```ts
function runCmsCommand(args: { command: "migrate"; out(line: string): void }, hamur: HamurContext): Promise<number>
```

The body of `hamur cms`: the core CLI makes the context and calls it, so the core holds no `@hamur/cms` code. `migrate` runs `hamur db migrate --connection <cms.connection>`. Without `cms()` in `use` it throws `hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use`.

## `@hamur/cms/diagnostics`

The rows of the package's diagnostic codes, `DIAGNOSTICS`, each a `DiagnosticRow` of `hamur/kit`. `hamur`'s CLI and the error pages read them; an app does not import this entry.
