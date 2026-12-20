import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E7101: {
    title: "A cms option does not exist",
    message: "cms.{key} is not an option",
    cause: "A `cms` option names a key the module does not have.",
    fix: "Remove it, or use a key of the options of `cms()`.",
  },
  HAMUR_E7102: {
    title: "cms.connection names a connection db does not set",
    message: 'cms.connection "{name}" is not a connection of db.connections',
    cause: "`cms.connection` is not a connection in `db.connections`.",
    fix: "Set `cms.connection` to a connection of `db.connections`, or add the connection.",
  },
  HAMUR_E7103: {
    title: "cms.admin.path is not a path",
    message: 'cms.admin.path must start with "/" and not end with "/" (got {shown})',
    cause: "`cms.admin.path` does not start with `/`, or ends with `/`.",
    fix: 'Write it as `"/admin"`.',
  },
  HAMUR_E7104: {
    title: "cms.admin.deployment is neither same nor separate",
    message: 'cms.admin.deployment must be "same" or "separate" (got {shown})',
    cause: '`cms.admin.deployment` is not `"same"` or `"separate"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E7105: {
    title: "cms.rebuildHook is not an https URL",
    message: "cms.rebuildHook must be an https URL (got {shown})",
    cause: '`cms.rebuildHook` is not an `https:` URL or `env("NAME")`.',
    fix: 'Give an `https:` URL, or read it with `env("NAME")`.',
  },
  HAMUR_E7106: {
    title: "cms.rebuildHook is set on the same deployment",
    message:
      'cms.rebuildHook is set but cms.admin.deployment is "same"; the hook runs only from the admin deployment of a static site',
    cause: '`cms.rebuildHook` is set and `cms.admin.deployment` is `"same"`.',
    fix: 'Set `cms.admin.deployment` to `"separate"` on the admin deployment, or remove the hook.',
  },
  HAMUR_E7107: {
    title: "cms.tenancy.baseDomain is not a host name",
    message: "cms.tenancy.baseDomain must be a host name in lower case, without a port or wildcard (got {shown})",
    cause: "`cms.tenancy.baseDomain` is missing, or is not a lower-case host name.",
    fix: 'Write the domain a tenant\'s address is made under, such as `"sites.example.com"`.',
  },
  HAMUR_E7108: {
    title: "A cms isolation is neither rows nor database",
    message: '{subject} must be "rows" or "database" (got {shown})',
    cause: '`cms.tenancy.isolation` or the `isolation` of a plan is not `"rows"` or `"database"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E7109: {
    title: "A cms limit is not a positive integer",
    message: "{subject} must be a positive integer (got {shown})",
    cause: "A numeric `cms` option, or a limit of a plan, is not a positive integer.",
    fix: "Give a whole number above 0.",
  },
  HAMUR_E7110: {
    title: "cms.search.collections names a collection without store db",
    message: 'cms.search.collections[{index}] {name} is not a collection with store: "db"',
    cause: 'An entry of `cms.search.collections` is not a collection defined with `store: "db"`.',
    fix: 'Name a collection with `store: "db"`, or remove the entry.',
  },
  HAMUR_E7111: {
    title: "cms.plans names no plan",
    message: "cms.plans must name at least one plan",
    cause: "`cms.plans` is an empty object.",
    fix: "Name a plan, such as `{ free: {} }`, or leave `plans` out.",
  },
  HAMUR_E7112: {
    title: "A cms option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `cms` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E7113: {
    title: "@hamur/cms needs a module that is not in use",
    message: "@hamur/cms needs @hamur/{name} in use; add {name}() to use",
    cause: "`cms()` is in `use`, and one of `content()`, `db()`, `auth()` or `blob()` is not.",
    fix: "Add the module to `use`.",
  },
  HAMUR_E7114: {
    title: "hamur cms runs in an app without cms() in use",
    message: "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use",
    cause: "`hamur cms` is run, and `@hamur/cms` is not in the app's `use`.",
    fix: "Install `@hamur/cms` and add `cms()` to `use`.",
  },
  HAMUR_E7115: {
    title: "App SQL names a CMS table",
    message:
      "{file}: SQL names the CMS table {table}; read CMS content with queryCollection, which scopes it to the request's tenant",
    cause:
      "A tagged template of a `server` file, outside `@hamur/cms`, names a table that starts with `cms_`. The prefix is the CMS's: SQL written by hand has no tenant scope, so it could read or change another tenant's rows.",
    fix: "Read CMS content with `queryCollection`, which scopes it to the request's tenant. Rename a table of your own that starts with `cms_`.",
  },
  HAMUR_E7116: {
    title: "@hamur/cms needs a tag index shared by every instance",
    message:
      '@hamur/cms needs storage "cache:tags" shared by every instance, with an atomic increment; mount it on redis, planetscale or dbStorage (got {driver})',
    cause:
      "`@hamur/cms` is in use on a preset whose instances share no memory (vercel, netlify or cloudflare), and the `cache:tags` storage mount (else `cache`) is not on a driver whose `increment` is atomic across instances. A publish on one instance would not drop the cached pages of the others.",
    fix: 'Mount `storage["cache:tags"]` on `redis`, `planetscale` or `dbStorage(...)` from `@hamur/db/storage`. The entries in `cache:pages` and `cache` may stay per instance.',
  },
  HAMUR_W7117: {
    title: "The tag index of @hamur/cms is in one process",
    message: '@hamur/cms: storage "cache:tags" is {driver}; a publish drops the cached pages of this process only',
    cause:
      "`@hamur/cms` runs on the bun or node preset, and the `cache:tags` storage mount (else `cache`) is `memory`, and `server.pubsub` is off. A publish in this process drops its own cached pages, and no other process sees it.",
    fix: 'Run one process, set `server.pubsub`, or mount `storage["cache:tags"]` on `redis`, `planetscale` or `dbStorage(...)` from `@hamur/db/storage`.',
  },
  HAMUR_E7118: {
    title: "An isr rule on vercel with @hamur/cms",
    message:
      "routeRules[{pattern}] sets isr, which the vercel preset keeps in its CDN by path and @hamur/cms cannot purge; use swr or cache",
    cause:
      "A route rule sets `isr` on the vercel preset, in an app without tenants. Vercel keeps ISR pages by path and `cache.allowQuery`, ignores `Vary` and reads no tag, so a publish cannot drop them.",
    fix: "Use `swr` or `cache` in the rule.",
  },
  HAMUR_E7119: {
    title: "An isr rule on netlify with tenants and @hamur/cms",
    cause:
      "A route rule set `isr` on the netlify preset while the app had tenants. The core refuses `isr` with tenants now, for every app, on vercel and netlify.",
    fix: "Use `swr` or `cache` in the rule.",
    retired: true,
  },
  HAMUR_W7120: {
    title: "The admin of @hamur/cms is not built",
    message:
      "@hamur/cms: admin-dist/manifest.json is missing, so the admin's pages have no script; bun scripts/build-admin.ts builds it",
    cause:
      "`@hamur/cms` runs from its repository, where `admin-dist/` is not committed, and `scripts/build-admin.ts` has not run. A released `@hamur/cms` always holds it.",
    fix: "Run `bun scripts/build-admin.ts` in the repository, then build or start the app again.",
  },
  HAMUR_E7121: {
    title: "cms.search.collections names a data collection",
    message: "cms.search.collections[{index}] {name} is not a page collection; only pages have sections",
    cause: 'An entry of `cms.search.collections` is a collection of `type: "data"`, whose entries have no page.',
    fix: "Remove the entry, or make the collection a page collection.",
  },
  HAMUR_E7122: {
    title: "cms.search.collections names a collection with expose false",
    message:
      "cms.search.collections[{index}] {name} is not exposed to the client (expose: false); the search index is served to the browser",
    cause: "An entry of `cms.search.collections` is a collection with `expose: false`, and the index is a public file.",
    fix: "Remove the entry, or remove `expose: false` from the collection.",
  },
  HAMUR_E7123: {
    title: "useSearchCollection on a page without a search index",
    message:
      "useSearchCollection({name}): this page names no search index; a prerendered page has none, and neither has a page whose index could not be read (see the server log)",
    cause:
      "The server writes the hash of each site's search index into the payload of a page it renders for a request. A prerendered page is one file for every site and time, so it has no hash.",
    fix: "Render the page on request, with `swr` or `cache` in its route rule instead of `prerender`. When the page is rendered on request, read the server's log: the data storage did not answer.",
  },
  HAMUR_E7124: {
    title: "hamur cms pull runs in an app with tenants",
    message:
      "hamur cms pull needs cms.tenancy: false; with tenants the collections made in the admin belong to each site",
    cause:
      "`hamur cms pull` writes one type per collection made in the admin, and `cms.tenancy` is set. Two sites may each have a collection of one name with other fields, so no one type holds for both.",
    fix: "Read the entries as `CmsEntry`, the type `queryCollection(event, name)` gives them without the command.",
  },
  HAMUR_E7125: {
    title: "The file of cms.users is missing",
    message: "Cannot find cms.users {file}",
    cause: "`cms.users` names a file that does not exist under the app's root.",
    fix: 'Set `cms.users` to the path of the file that default-exports `CmsUsers`, such as `"server/cms-users.ts"`.',
  },
  HAMUR_E7126: {
    title: "A static build whose admin has no server",
    message:
      '@hamur/cms on the static preset needs cms.admin.deployment "separate" and a server deployment of the same app for the admin',
    cause:
      'The app is built on a static preset, whose output is files, and `cms.admin.deployment` is `"same"`. The admin needs a server to write with, so this site could never be edited.',
    fix: 'Set `cms.admin.deployment` to `"separate"` and deploy the same app a second time on a server preset with the same database. Set `cms.rebuildHook` to the URL that builds the site again.',
  },
  HAMUR_E7127: {
    title: "The propsSchema of a block is not a Standard Schema",
    message: "propsSchema of {file} must be a Standard Schema; the CMS admin builds the form of the block from it",
    cause:
      "A component of `components/content/` exports a `propsSchema` without a `~standard.validate` function. The CMS checks the props of the block with it at every save and read.",
    fix: "Export a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType, or rename the export.",
  },
  HAMUR_E7128: {
    title: "A collection of rows is named media",
    message: 'collection "media" has store: "db", but /api/_cms/media is the media library; give it another name',
    cause:
      'A collection of `content.config.ts` with `store: "db"` is named `media`. Its entries would answer at `/api/_cms/media`, where the media library answers.',
    fix: "Rename the collection.",
  },
  HAMUR_W7129: {
    title: "A media file is left out of a static build",
    message:
      "@hamur/cms: left out of the output: {files}; a browser could run them as pages of the site, and the {preset} preset cannot have its host send them as downloads",
    cause:
      "A page of a static build names an SVG file of the media library, or one of a type the CMS does not know. Either can carry script, so a server sends it with `content-disposition: attachment`. The host of this preset reads no header from the build and would show the file as a page of the site.",
    fix: "Build with `vercel-static`, `netlify-static`, `cloudflare-static` or `cloudflare-pages-static`, whose hosts read the header, or with a server preset, or name another file in the page.",
  },
  HAMUR_E7130: {
    title: "hamur cms export lacks an option",
    message: "hamur cms export needs --to <file>, --site <site URL> and --token <access token>",
    cause:
      "`hamur cms export` was run without `--to`, `--site` or `--token`, or `--site` is not an `http:` or `https:` URL.",
    fix: "Name the file to write, the URL of the site and an access token of a user who may change its settings.",
  },
  HAMUR_E7131: {
    title: "hamur cms export could not fetch the export",
    message: "hamur cms export: {site} {problem}",
    cause:
      "The site refused the request, its export failed, the archive was not there after an hour, or `--site` is a plain `http:` URL of another machine, to which no token is sent. The message says which.",
    fix: "Use the `https:` URL of the site, and check that the token is of an admin of the site whose token may be used there. For a failed export read the log of the site's server.",
  },
  HAMUR_E7132: {
    title: "hamur cms import lacks an option",
    message:
      "hamur cms import needs wxr <file>, markdown <folder> or archive <file>, --to <site URL> and --token <access token>; with --dry-run the file or the folder alone",
    cause:
      "`hamur cms import` was run without one of the formats `wxr`, `markdown` and `archive`, without a file or a folder, or without `--to` or `--token`, or `--to` is not an `http:` or `https:` URL.",
    fix: "Name what is read, such as the export of WordPress, the URL of the site and an access token of a user who may publish there. Add `--dry-run` to see what would be imported first.",
  },
  HAMUR_E7133: {
    title: "hamur cms import cannot read the file",
    message: "hamur cms import: {file} {problem}",
    cause:
      "The file is not there, is not the export WordPress writes (WXR) or the archive `hamur cms export` writes, is cut off or damaged, was made by a later version, or holds what an export does not: a document type declaration, a link, or a path outside the archive. Or the folder holds no `.md` file. The message says which. Nothing was sent to the site.",
    fix: "Export the site again in WordPress under Tools, Export, All content, and give the `.xml` file. An export in several files is imported one file at a time. Download an archive again with `hamur cms export`.",
  },
  HAMUR_E7134: {
    title: "hamur cms import was stopped by the site",
    message: "hamur cms import: {site} {problem}",
    cause:
      "The site refused the token, has no collection for what is imported, did not answer, or `--to` is a plain `http:` URL of another machine, to which no token is sent. The message says which.",
    fix: "Correct what the message names and run the same command again: what is on the site already is passed over, and an entry that was left half written is finished.",
  },
  HAMUR_E7135: {
    title: "An option of hamur cms import has another form",
    message: "hamur cms import --{option} takes {form} (got {value})",
    cause:
      "`--map` or `--path` of `hamur cms import` got a value that is no pair of the two names it connects, `--collection` got no name of a collection, or the option is not for this format.",
    fix: "Write `--map <type>=<collection>`, with a folder in the place of the type for `markdown`, or `--path <collection>=<path>`; repeat the option for another pair. An archive takes neither.",
  },
  HAMUR_E7136: {
    title: "A file of cms.extensions is no extension",
    message: "{subject} does not default-export defineCmsExtension(…)",
    cause:
      "A file of `cms.extensions`, or one a module added in `cms:extensions`, has no default export, or one that `defineCmsExtension` did not make.",
    fix: "Write `export default defineCmsExtension({ name: … })` in the file, with `defineCmsExtension` from `@hamur/cms/client`.",
  },
  HAMUR_E7137: {
    title: "A file of cms.extensions cannot be read",
    message: "{subject} could not be read: {problem}",
    cause:
      "A file of `cms.extensions`, or one a module added in `cms:extensions`, does not exist or throws when the build runs it. The build has no DOM, so `HTMLElement is not defined` means that the file holds the class of an element.",
    fix: 'Correct the path, which starts at the app\'s root. Put the class of an element in a module of its own and load it with `element: () => import("./my-element.ts")`.',
  },
  HAMUR_E7138: {
    title: "An extension of the CMS admin is not valid",
    message: "{subject} is not valid: {problem}",
    cause:
      "A name, a page path, a right or a schema of the extension has another form than the admin takes, is taken by the admin itself, or is claimed by another extension too. The message names it, and both files where two claim it.",
    fix: "Rename what the message names, or remove one of the two extensions. The name of a field type and the path of a page have a hyphen, such as `acme-color`.",
  },
  HAMUR_E7139: {
    title: "The extensions of the CMS admin do not bundle",
    message: "The extensions of the CMS admin could not be bundled:\n{result}",
    cause:
      "An import of an extension does not resolve for the browser, a file has a syntax error, or an extension imports a file that is neither script nor CSS, such as a picture.",
    fix: "Correct the import the message names. Serve a picture from `public/`, or write it in the code as an SVG.",
  },
  HAMUR_E7140: {
    title: 'cms.tenancy.isolation "database" is set on Cloudflare',
    message:
      '{subject} "database" needs the bun or node preset; on cloudflare a D1 database is a binding fixed at deploy, so every tenant shares the d1 connection',
    cause:
      '`isolation: "database"` makes a database at each signup, and a Worker opens only the databases its `wrangler` config names when it is deployed.',
    fix: 'Leave `isolation` out, or set it to `"rows"`: every site then shares the `d1` connection, its rows kept apart by site. For a database per site, deploy with the `bun` or the `node` preset.',
  },
  HAMUR_E7141: {
    title: "The preset has no local file for a database per site",
    message:
      '{subject} "database" needs the bun or node preset; the {preset} preset has no local file for a database per tenant',
    cause:
      '`isolation: "database"` keeps a database for each site, which needs a server with a disk that stays. A function host gives each instance its own, and loses it.',
    fix: 'Leave `isolation` out, or set it to `"rows"`, or deploy with the `bun` or the `node` preset.',
  },
  HAMUR_E7142: {
    title: "A database per site needs the url of the Postgres connection",
    message:
      '{subject} "database" needs a url on db.connections.{name}: each site gets a schema of its own in that Postgres database',
    cause:
      "The connection the CMS uses is a `bun-sql` one without a `url`, which Bun fills from its environment, so the CMS cannot open the same database a second time for a site.",
    fix: 'Give the connection its `url`, such as `url: env("DATABASE_URL")`.',
  },
  HAMUR_E7143: {
    title: "The database of a site cannot be used",
    message: "the database of site {tenant} cannot be used: {problem}",
    cause:
      'The site has a database of its own, from `isolation: "database"`, and it is missing, empty, behind the migrations of this build or not reachable. Its visitors and its admin get a 503 until it can be used; the other sites are not touched.',
    fix: "Do what the message says. Migrations that are not applied are applied by `hamur cms migrate --all-tenants`. A database without tables was lost: put its file or its schema back from a backup. The cause in the log says why one cannot be opened.",
  },
  HAMUR_E7144: {
    title: "cms.search.collections names a collection that not everyone reads",
    message: "cms.search.collections[{index}] {name} has read {read}; a search index is one file for every visitor",
    cause:
      'An entry of `cms.search.collections` is a collection whose `read` is `"signedIn"` or `"policy"`, and its index would show what the entries say to everyone.',
    fix: 'Remove the entry, or set `read: "everyone"` on the collection. A route of the app can search it for the one who asks.',
  },
} as const satisfies Record<string, DiagnosticRow>
