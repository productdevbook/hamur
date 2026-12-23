import { exportsOf } from "./engine.ts"
import { capital, code, configKeys, exported, importedFrom, imports } from "./next.ts"
import { convention, ENDPOINT_METHODS, lift } from "./sveltekit.ts"
import type { FixResult, MigrationRow, MigrationSource, SourceFile, Status } from "./types.ts"

const APP = "hamur/app"
const SERVER = "hamur/server"
const SPECIFIERS = /^(?:astro(?:[:/].*)?|@astrojs\/.*)$/
const OWNED = /^(?:astro(?:[:/]|$)|@astrojs\/)/

const ENDPOINT_FILE = /^src\/pages\/(.+)\.[cm]?[jt]s$/

/** Each exported method of an endpoint of `src/pages/` becomes a raw handler with its `route` and `method`, in `server/routes/`, exported from `server/index.ts`. */
function endpoint(file: SourceFile): FixResult {
  const leave = (reason: string): FixResult => ({ edits: [], left: [{ at: 0, reason }] })
  const found = ENDPOINT_FILE.exec(file.path)
  if (!found) return leave("not a script of `src/pages/`; write `defineHandler({ route, method, raw: true })` by hand")
  const rel = found[1]!
  const segments = rel.split("/")
  if (segments.at(-1) === "index") segments.pop()
  const route: string[] = []
  const words: string[] = []
  for (const segment of segments) {
    if (segment.startsWith("_")) return leave("is not a route: Astro skips a file or folder whose name starts with `_`")
    const rest = /^\[\.\.\.([A-Za-z_$][\w$]*)\]$/.exec(segment)
    const param = /^\[([A-Za-z_$][\w$]*)\]$/.exec(segment)
    if (rest || param) {
      route.push(rest ? `**:${rest[1]}` : `:${param![1]}`)
      words.push((rest ?? param)![1]!)
      continue
    }
    if (/[[\]]/.test(segment))
      return leave(
        "the file or folder name is not a route Hamur can write; write `defineHandler({ route, method, raw: true })` by hand",
      )
    route.push(segment)
    words.push(...segment.split(/[^A-Za-z0-9]+/).filter(Boolean))
  }
  const names = exportsOf(file.masked).map((entry) => entry.name)
  if (names.includes("ALL")) return leave('exports `ALL`; write a handler with `method: "*"` by hand')
  const methods = ENDPOINT_METHODS.filter((method) => names.includes(method))
  if (!methods.length) return leave("exports none of `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` and `OPTIONS`")
  const serverPath = `server/routes/${rel}.ts`
  const copied = new Set<string>()
  const parts: string[] = []
  const door: string[] = []
  for (const method of methods) {
    const lifted = lift(file, method, ["params", "url", "request"], serverPath, OWNED)
    if (typeof lifted === "string") return leave(`\`${method}\` ${lifted}`)
    for (const line of lifted.copied) copied.add(line)
    const name = `${method.toLowerCase()}${words.map(capital).join("") || "Index"}`
    door.push(name)
    parts.push(
      `${lifted.text}\n\nexport const ${name} = defineHandler({\n  route: ${JSON.stringify(`/${route.join("/")}`)},\n  method: "${method}",\n  raw: true,\n  handler: (_, { event }) => ${method}({ params: event.params, url: event.url, request: event.request }),\n});\n`,
    )
  }
  const text = `${[`import { defineHandler } from "${SERVER}";`, ...copied].join("\n")}\n\n${parts.join("\n")}`
  return { edits: [], left: [], files: [{ path: serverPath, text, door }] }
}

const astroGlobal = (name: string, hamur: string, status: Status, note: string): MigrationRow => ({
  match: { kind: "global", name },
  hamur: status === "none" ? "–" : hamur,
  status,
  note,
})
const attribute = (name: string, hamur: string, note: string): MigrationRow => ({
  match: { kind: "attribute", name },
  hamur,
  status: "manual",
  note,
})
const dependency = (name: string, hamur: string, status: Status, note: string): MigrationRow => ({
  match: { kind: "dependency", name },
  hamur: status === "none" ? "–" : hamur,
  status,
  note,
})

const ISLAND =
  'the component goes in an `Island` of `app/islands/`, and the app sets `app.hydrate: "islands"` (one page: `meta.hydrate`)'
const LAZY = ISLAND
const PRESET =
  "set the `preset` key of `hamur.config.ts`, which is `bun` when there is none; `node` needs Node 26 or newer"

/** What an Astro app uses, and its Hamur equivalent. `apps/web/content/15.3-migrating-from-astro.md` agrees row by row (`astro.test.ts`). */
export const astro: MigrationSource = {
  id: "astro",
  name: "Astro",
  config: ["astro.config.ts", "astro.config.mts", "astro.config.js", "astro.config.mjs"],
  packages: ["astro"],
  dirs: [
    "src/pages",
    "src/layouts",
    "src/components",
    "src/content",
    "src/actions",
    "src/content.config.ts",
    "src/content.config.js",
    "src/middleware.ts",
    "src/middleware.js",
  ],
  skip: ["node_modules", ".astro", "dist"],
  specifiers: SPECIFIERS,
  rows: [
    convention(
      "astro.config.*",
      "hamur.config.ts",
      "with `defineConfig` of `hamur` and a `framework`; each key has a row of its own",
    ),
    convention(
      "src/pages/404.astro",
      "app/pages/[...slug].tsx",
      "`app/pages/_not-found.tsx` also works; the page is a component of your library, written by hand",
    ),
    convention(
      "src/pages/500.astro",
      "app/error.<ext>",
      "the app error page, rendered without a layout; it is a component of your library, written by hand",
    ),
    ...["src/pages/*.astro", "src/pages/**/*.astro"].map((glob) =>
      convention(
        glob,
        "app/pages/**",
        "an `.astro` page is rewritten as a component of your library, or moved to the html adapter; `--write` leaves it",
      ),
    ),
    ...["ts", "js"].flatMap((extension) =>
      [`src/pages/*.${extension}`, `src/pages/**/*.${extension}`].map((glob) =>
        convention(
          glob,
          "defineHandler({ route, method, raw: true })",
          "each exported method becomes a handler with that `method`, exported from `server/index.ts`; the original file stays",
          { transform: "endpoint" },
        ),
      ),
    ),
    convention(
      "src/layouts/**",
      "app/layouts/<name>.<ext>",
      "a layout is a component of your library that renders `children`; a page picks it with `meta.layout`",
    ),
    convention(
      "src/components/**",
      "app/components/**",
      "an `.astro` component is rewritten as a component of your library; the others move as they are, with their imports fixed by hand",
    ),
    convention(
      "src/content.config.ts",
      "content.config.ts",
      "with `defineCollection` and `defineContentConfig` of `@hamur/content`; the Markdown and data files move to `content/`",
    ),
    convention(
      "src/content.config.js",
      "content.config.ts",
      "with `defineCollection` and `defineContentConfig` of `@hamur/content`; the Markdown and data files move to `content/`",
    ),
    convention(
      "src/content/**",
      "content/**",
      "the entries of a collection of `@hamur/content`; a loader written in a script is a loader of the same package",
    ),
    convention(
      "src/middleware.ts",
      "defineServer({ middleware })",
      "a request step in `server/index.ts`; `context.locals` is `event.context`",
    ),
    convention(
      "src/middleware.js",
      "defineServer({ middleware })",
      "a request step in `server/index.ts`; `context.locals` is `event.context`",
    ),
    convention(
      "src/actions/index.ts",
      "server/index.ts",
      "a handler for each action, exported from `server/index.ts`; a form posts to it with `Form action={fn}`",
    ),
    dependency(
      "astro",
      "`hamur`, `@hamur/adapter-<library>`",
      "manual",
      "`bun remove astro`, then `bun add hamur @hamur/adapter-react`, or the adapter of the library most of your components use",
    ),
    ...["node", "cloudflare", "vercel", "netlify"].map((name) =>
      dependency(`@astrojs/${name}`, code("preset"), "manual", PRESET),
    ),
    dependency(
      "@astrojs/mdx",
      code("@mdx-js/mdx"),
      "manual",
      "`bun add -d @mdx-js/mdx`; `.mdx` pages and imports compile with no integration, on an adapter that sets `mdx`: React, Preact, Vue or Solid",
    ),
    dependency("@astrojs/sitemap", code("@hamur/seo"), "manual", "the sitemap of `@hamur/seo`"),
    dependency("@astrojs/rss", code("@hamur/seo"), "manual", "the feeds of `@hamur/seo`, or a raw handler"),
    dependency("@astrojs/db", code("@hamur/db"), "manual", "its tables are SQL migrations of `@hamur/db`"),
    ...[
      ["react", "react"],
      ["preact", "preact"],
      ["vue", "vue"],
      ["svelte", "svelte"],
      ["solid-js", "solid"],
    ].map(([name, library]) =>
      dependency(
        `@astrojs/${name}`,
        code(`@hamur/adapter-${library}`),
        "manual",
        "the library of the app is `framework` in `hamur.config.ts`; the components of another one are islands of `app/islands/<library>/`",
      ),
    ),
    ...["@tailwindcss/vite", "@astrojs/tailwind"].map((name) =>
      dependency(
        name,
        code("@hamur/tailwind"),
        "manual",
        "`bun add -d tailwindcss @tailwindcss/node @tailwindcss/oxide @hamur/tailwind` and `use: [tailwind()]`; it runs Tailwind 4",
      ),
    ),
    ...exported([
      {
        name: "getStaticPaths",
        hamur: code("entries"),
        status: "manual",
        note: "`export const entries` of the page is a literal list of the params of each path, or a handler imported from `#server` that returns it; the `props` come from a handler the page names in its `reads`",
      },
    ]),
    attribute("client:load", code('on="load"'), LAZY),
    attribute("client:idle", code('on="idle"'), LAZY),
    attribute("client:visible", code('on="visible"'), LAZY),
    attribute("client:media", code('on={{ media: "(max-width: 50em)" }}'), LAZY),
    attribute("client:only", code('on="only"'), `${LAZY}; it renders \`fallback\` on the server`),
    attribute(
      "server:defer",
      code("ServerIsland"),
      "a component of `app/server-islands/` that renders in its own request, with a `fallback`",
    ),
    astroGlobal(
      "Astro.props",
      code("meta.props"),
      "manual",
      "a page has no props by default, and `meta.props: true` passes the route's params; a component takes its own props",
    ),
    astroGlobal(
      "Astro.params",
      code("useRoute().params"),
      "manual",
      "`param(name)` in the input of a page's `reads`; a catch-all is a `string[]`",
    ),
    astroGlobal(
      "Astro.url",
      code("useRoute()"),
      "manual",
      "`searchParam(name)` in the input of a page's `reads`; in a server file `getRequestURL(event)` of `hamur/server`",
    ),
    astroGlobal("Astro.request", code("event.request"), "manual", "`event` is `ctx.event` of a handler"),
    astroGlobal("Astro.cookies.get", code("getCookie(event, name)"), "manual", "`useCookie(name)` in a component"),
    astroGlobal(
      "Astro.cookies.set",
      code("setCookie(event, name, value, options)"),
      "manual",
      "`useCookie` in a component",
    ),
    astroGlobal(
      "Astro.cookies.delete",
      code("deleteCookie(event, name)"),
      "manual",
      "`deleteCookie` of `hamur/server`",
    ),
    astroGlobal(
      "Astro.locals",
      code("event.context"),
      "manual",
      "a middleware writes `event.context.user`, a handler reads it; type the keys with `HamurEventContext`",
    ),
    astroGlobal(
      "Astro.redirect",
      importedFrom("redirect", APP),
      "manual",
      "the status is the optional second argument: `redirect(location, status)`",
    ),
    astroGlobal(
      "Astro.rewrite",
      importedFrom("rewrite", APP),
      "manual",
      "the address stays; a loop of six rewrites answers 508",
    ),
    astroGlobal(
      "Astro.clientAddress",
      importedFrom("getRequestIP", SERVER),
      "manual",
      "behind a proxy, set `trustedHops`",
    ),
    astroGlobal("Astro.site", code("site.url"), "manual", "with `@hamur/seo`"),
    astroGlobal(
      "Astro.currentLocale",
      code("useI18n()"),
      "manual",
      "with `@hamur/i18n`; `event.context.locale` on the server",
    ),
    astroGlobal(
      "Astro.preferredLocale",
      code("useI18n()"),
      "manual",
      "with `@hamur/i18n`; `event.context.locale` on the server",
    ),
    astroGlobal(
      "Astro.getActionResult",
      code("useAction"),
      "manual",
      "`state`, `failure`, `error`, `pending` and `result` of `useAction`",
    ),
    astroGlobal(
      "Astro.callAction",
      "the handler, called as a function on the server",
      "manual",
      "on the server a handler is a function call",
    ),
    astroGlobal("Astro.slots", "–", "none", "pass the content as a prop"),
    astroGlobal("Astro.generator", "–", "none", "add a generator tag with `useHead` if you want one"),
    astroGlobal("Astro.self", "–", "none", "a component that imports itself"),
    ...imports("astro", [
      {
        status: "none",
        note: "Astro's own types; remove the import and type an endpoint's `Request` and `Response` as the Web platform does",
      },
    ]),
    ...imports("astro/config", [
      {
        name: "defineConfig",
        hamur: importedFrom("defineConfig", "hamur"),
        status: "manual",
        note: "the config is `hamur.config.ts`; the keys of the Astro config have rows of their own",
      },
    ]),
    ...imports("astro/loaders", [
      {
        name: "glob",
        hamur: importedFrom("glob", "@hamur/content"),
        status: "manual",
        note: "or the `source` of the collection, which is the same loader",
      },
      {
        name: "file",
        hamur: importedFrom("file", "@hamur/content"),
        status: "manual",
        note: "an array gives one entry per item",
      },
    ]),
    ...["astro/zod", "astro:schema"].flatMap((from) =>
      imports(from, [{ name: "z", hamur: importedFrom("z", "zod"), status: "manual", note: "`bun add zod`" }]),
    ),
    ...imports("astro:assets", [
      {
        name: "Image",
        hamur: importedFrom("Img", "@hamur/image/react"),
        status: "manual",
        note: "with `@hamur/image` in `use`; `alt` is required",
      },
      {
        name: "Picture",
        hamur: importedFrom("Picture", "@hamur/image/react"),
        status: "manual",
        note: "with `@hamur/image` in `use`",
      },
      {
        name: "getImage",
        hamur: importedFrom("getImage", "@hamur/image/server"),
        status: "manual",
        note: "`getImage(src, modifiers)` for a handler, an OpenGraph tag or a component",
      },
    ]),
    ...imports("astro:content", [
      {
        name: "defineCollection",
        hamur: importedFrom("defineCollection", "@hamur/content"),
        status: "manual",
        note: 'in `content.config.ts` at the app root, with `type: "page"` or `"data"`',
      },
      {
        name: "getCollection",
        hamur: importedFrom("queryCollection", "@hamur/content/query"),
        status: "manual",
        note: "`queryCollection(name).all()`, with `.where(field, op, value)` for a filter",
      },
      {
        name: "getEntry",
        hamur: importedFrom("queryCollection", "@hamur/content/query"),
        status: "manual",
        note: "`queryCollection(name).path(path).first()`",
      },
      {
        name: "getEntries",
        hamur: importedFrom("queryCollection", "@hamur/content/query"),
        status: "manual",
        note: '`.where("id", "IN", ids).all()`',
      },
      {
        name: "reference",
        hamur: "a field that holds the id, read with a second `queryCollection`",
        status: "manual",
        note: "there is no reference type",
      },
      { name: "z", hamur: importedFrom("z", "zod"), status: "manual", note: "`bun add zod`" },
      {
        hamur: importedFrom("queryCollection", "@hamur/content/query"),
        status: "manual",
        note: "collections are `@hamur/content`; the schema is any Standard Schema",
      },
    ]),
    ...imports("astro:actions", [
      {
        hamur: importedFrom("defineHandler", SERVER),
        status: "manual",
        note: "an action is a handler exported from `server/index.ts`; a form posts to it with `Form action={fn}`",
      },
    ]),
    ...imports("astro:middleware", [
      {
        hamur: importedFrom("defineMiddleware", SERVER),
        status: "manual",
        note: "`defineMiddleware(({ event, next }) => …)`; `sequence(a, b)` is `middleware: [a, b]`",
      },
    ]),
    ...["astro:transitions", "astro:transitions/client"].flatMap((from) =>
      imports(from, [
        {
          hamur: code("app.viewTransition"),
          status: "manual",
          note: "Hamur navigates in the browser and can run each navigation in a view transition",
        },
      ]),
    ),
    ...imports("astro:i18n", [{ hamur: code("useI18n()"), status: "manual", note: "with `@hamur/i18n` in `use`" }]),
    ...imports("astro:env/server", [
      {
        hamur: code("#hamur/env/private"),
        status: "manual",
        note: "typed by `defineEnv` of `hamur`; the value is read once, at server start",
      },
    ]),
    ...imports("astro:env/client", [
      { hamur: code("#hamur/env/public"), status: "manual", note: "read once, when the page loads" },
    ]),
    ...configKeys([
      { key: "site", to: "site.url", status: "manual", note: "with `@hamur/seo`" },
      { key: "base", to: "app.baseURL", status: "manual", note: "it ends with `/`" },
      {
        key: "trailingSlash",
        to: "app.trailingSlash",
        status: "manual",
        note: '`"ignore"`, `"redirect"`, `"always"` or `"strict"`',
      },
      {
        key: "redirects",
        to: "routeRules",
        status: "manual",
        note: "`routeRules[source] = { redirect: { to, status } }`",
      },
      { key: "output", to: "preset", status: "manual", note: "the build target is a preset" },
      { key: "adapter", to: "preset", status: "manual", note: "the build target is a preset" },
      {
        key: "integrations",
        to: "use",
        status: "manual",
        note: "one UI library for the app: its `framework` and `@hamur/adapter-<library>`",
      },
      { key: "server.port", to: "devServer", status: "manual", note: "or `hamur dev --port`" },
      { key: "server.host", to: "devServer", status: "manual", note: "or `hamur dev --host`" },
      { key: "outDir", to: "outputDir", status: "manual", note: "the build output is `.output/`" },
      { key: "publicDir", to: "publicDir", status: "manual", note: "the same key" },
      { key: "srcDir", to: "srcDir", status: "manual", note: "the same key" },
      {
        key: "vite",
        to: "build",
        status: "manual",
        note: "`build` is `Bun.build` options; a Vite plugin needs `@hamur/vite-compat`",
      },
      { key: "markdown", to: "markdown", status: "manual", note: "`remark` and `rehype` plugins go under `markdown`" },
      { key: "fonts", to: "@hamur/fonts", status: "manual", note: "the families go in the call of `fonts()` in `use`" },
      {
        key: "security.checkOrigin",
        to: "server.originCheck",
        status: "manual",
        note: "the origin check is on by default",
      },
      {
        key: "security.allowedDomains",
        to: "server.allowedHosts",
        status: "manual",
        note: "the hosts whose `x-forwarded-host` is trusted, with `server.trustProxy`",
      },
      { key: "image", to: "image", status: "manual", note: "with `@hamur/image` in `use`" },
      { key: "env.schema", to: "app/env.ts", status: "manual", note: "`defineEnv` of `hamur`" },
      {
        key: "i18n",
        to: "i18n",
        status: "manual",
        note: "with `@hamur/i18n` in `use`; messages use ICU MessageFormat",
      },
      { key: "devToolbar", to: "@hamur/devtools", status: "manual", note: "in `use`" },
      { key: "prefetch", to: "app.link", status: "manual", note: "`Link prefetch` sets it for one link" },
      {
        key: "experimental",
        to: "experimental",
        status: "manual",
        note: "each flag has its own entry under `experimental`",
      },
    ]),
  ],
  transforms: { endpoint },
}
