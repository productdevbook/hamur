import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { cp } from "node:fs/promises"
import { isAbsolute, join, relative, resolve } from "node:path"
import { linkAttributes } from "../../packages/hamur/src/adapter/index.ts"
import { functionInputHash } from "../../packages/hamur/src/shared/function-hash.ts"
import { parse, stringify } from "../../packages/hamur/src/shared/serialize.ts"
import {
  buildFixture,
  fixtureWorkspace,
  type Fixture,
  type FixtureOptions,
  type FixtureWorkspace,
  type WorkspaceFixture,
} from "../utils/app.ts"
import { NOT_STATIC } from "../utils/pages.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")

/** `HAMUR_CONFORMANCE_ADAPTER=tests/fixtures/<name>` runs the checks a third-party adapter passes, on that fixture alone. */
function thirdPartyFixture(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const name = relative(FIXTURES, resolve(import.meta.dir, "../..", value))
  if (
    name === "" ||
    name.startsWith("..") ||
    isAbsolute(name) ||
    name.includes("/") ||
    !existsSync(join(FIXTURES, name, "hamur.config.ts"))
  ) {
    throw new Error(
      `HAMUR_CONFORMANCE_ADAPTER=${value}: expected a fixture directory tests/fixtures/<name> with a hamur.config.ts`,
    )
  }
  return name
}

export const thirdParty = thirdPartyFixture(process.env.HAMUR_CONFORMANCE_ADAPTER || undefined)
const THIRD_PARTY_CHECKS = ["K1 ·", "K2 ·", "K3 ·", "K5 ·", "K12 ·"]

export const libraries = thirdParty
  ? []
  : readdirSync(FIXTURES)
      .filter((name) => name.startsWith("conformance-"))
      .map((name) => name.slice("conformance-".length))
      .sort()

const fixtureDir = (library: string) => (library === thirdParty ? library : `conformance-${library}`)

const pageFile = (library: string, name: string) =>
  readdirSync(join(FIXTURES, fixtureDir(library), "app/pages")).find((file) => file.startsWith(`${name}.`))
const hasPage = (library: string, name: string) => pageFile(library, name) !== undefined
const homeSetsTitle = (library: string) => {
  const file = pageFile(library, "index")
  return (
    file !== undefined &&
    /\b(?:use|inject)Head\(/.test(readFileSync(join(FIXTURES, fixtureDir(library), "app/pages", file), "utf8"))
  )
}

const rendersMdx = (library: string) => pageFile(library, "docs-intro")?.endsWith(".mdx") === true

const pageSetsMarker = (library: string, name: string) => {
  const file = pageFile(library, name)
  return (
    file !== undefined &&
    readFileSync(join(FIXTURES, fixtureDir(library), "app/pages", file), "utf8").includes("window.marker")
  )
}

const PAGE_SCRIPT_TAG = /<script\b[^>]*\bdata-hamur-script\b[^>]*>/g
const PAGE_SCRIPT_LINK = /<link\b[^>]*\bdata-hamur-script\b[^>]*>/g

const rootContent = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""
const visible = (html: string) => rootContent(html).replace(/<!--[\s\S]*?-->/g, "")
const decodeText = (text: string) =>
  text
    .replace(/&(?:quot|#34|#x22);/g, '"')
    .replace(/&(?:#39|#x27|apos);/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
const anchor = (html: string, text: string) => visible(html).match(new RegExp(`<a\\s([^>]*)>${text}</a>`))?.[1] ?? ""
const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)
const stripped = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=[^\s>]+/g, "")

interface TimedChunk {
  at: number
  text: string
}

/** The body's chunks with the milliseconds since the headers arrived, so a test can tell what was sent before a slow part resolved. */
async function timedChunks(response: Response): Promise<TimedChunk[]> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const started = performance.now()
  const chunks: TimedChunk[] = []
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    chunks.push({ at: performance.now() - started, text: decoder.decode(chunk.value, { stream: true }) })
  return chunks
}

/** Milliseconds from the first chunk to the chunk that completes the first `text` of the body; `undefined` when the body never holds it. */
function arrivalOf(chunks: TimedChunk[], text: string): number | undefined {
  let seen = ""
  for (const chunk of chunks) {
    seen += chunk.text
    if (seen.includes(text)) return chunk.at - chunks[0]!.at
  }
  return undefined
}

/** In process, the built output run as a real server (preset bun by `bun`, preset node by `node`), and the cloudflare worker module in process. */
const DEFAULT_RUNS: Array<{ label: string; options: FixtureOptions }> = [
  { label: "", options: {} },
  { label: " · served by bun", options: { serve: "bun" } },
  { label: " · preset node served by node", options: { preset: "node", serve: "node" } },
  { label: " · preset cloudflare in process", options: { preset: "cloudflare" } },
]

const PRESET_OPTIONS = {
  bun: {},
  node: { preset: "node", serve: "node" },
  static: { preset: "static", config: { ignore: NOT_STATIC, prerender: { failOnError: false } } },
  cloudflare: { preset: "cloudflare", serve: "workerd" },
  vercel: { preset: "vercel" },
  netlify: { preset: "netlify" },
  standard: { preset: "standard" },
  "aws-lambda": { preset: "aws-lambda" },
} satisfies Record<string, FixtureOptions>

type PresetName = keyof typeof PRESET_OPTIONS

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const requested = process.env.CONFORMANCE_PRESET || undefined
if (requested !== undefined && !Object.hasOwn(PRESET_OPTIONS, requested)) {
  throw new Error(`CONFORMANCE_PRESET=${requested}: expected one of ${Object.keys(PRESET_OPTIONS).join(", ")}`)
}
const selected = requested as PresetName | undefined

const RUNS: typeof DEFAULT_RUNS = selected
  ? [
      { label: ` · preset ${selected}`, options: PRESET_OPTIONS[selected] },
      ...(selected === "bun" ? [{ label: " · preset bun served by bun", options: { serve: "bun" as const } }] : []),
    ]
  : DEFAULT_RUNS

const NO_SERVER_ROUTES = "no server routes, the API paths are not files"
const NOT_PRERENDERED = "the build knows no value of /blog/:slug, so a static build leaves the page out"
const PER_REQUEST = "each page is rendered once at build, for every visitor"

const BUILDS_STATIC = {
  "K48 ·": "K48 builds with the static preset whatever the selected one is",
  "K75 · static": "K75 builds with the static preset whatever the selected one is",
}

/** K-checks a preset cannot run, by test-name prefix, each with its reason; the test is registered as skipped and says why. */
const EXCLUDED: Partial<Record<PresetName, Record<string, string>>> = {
  static: {
    "K106 ·": "the 308 is the host's _redirects rule, not a server answer",
    "K3 ·": NOT_PRERENDERED,
    "K25 ·": `${NOT_PRERENDERED}; ${NO_SERVER_ROUTES}`,
    "K31 ·": PER_REQUEST,
    "K6 ·": "the read of /boom throws, so a static build leaves the page out",
    "K16 · qwik:": "/boundary answers 500, so the build does not write it",
    "K47 · qwik:": "/lay-throw answers 500, so the build does not write it",
    "K7 ·": "a middleware redirect depends on the request; the build skips /admin",
    "K50 · a page with meta.middleware": "a middleware redirect depends on the request; the build skips /guarded",
    "K30 ·": PER_REQUEST,
    "K86 ·": "a static site has no server to post to",
    "K87 ·": "a static site has no server to post to",
    "K90 ·": "a static site has no server to post to",
    "K88 ·": "a static site has no server to post to",
    "K55 ·": "a static site has no server to post to",
    "K56 ·": "a static site has no server to post to",
    "K57 ·": "a static site has no server to post to",
    "K36 ·": "the throwing pages fail at build, so no files are written",
    "K37 ·": "a static page cannot set a cookie",
    "K46 ·": "a page is prerendered once per path, so the query is never on screen at build",
    "K58 · /request": PER_REQUEST,
    "K98 · /boom": "the read of /boom throws, so a static build leaves the page out",
    "K98 · /route-status-loader": "no page links to it, so the build does not write it",
    "K58 · a catch-all":
      "a static site has no request to answer with a status; the prerendered page keeps its own status",
    "K58 · useResponseHeader": "a static site has no request to answer with a header",
    "K12 ·": NO_SERVER_ROUTES,
    "K52 ·": "no server code runs after the build, so no request id, request log or /api/k52-logs",
    "K53 ·": "no server code runs after the build, so no request span or /api/k53-spans",
    "K71 ·": "a static site has no server to post to",
    "K72 ·": "the input is the request's query, and a static page has no request",
    "K73 ·": "a data call's redirect depends on the request; the build skips /k73",
    "K91 ·": "a Navigate redirect answers a request; no page links to /navigate, so the build does not write it",
    "highlight hook ·": "no page links to /highlight-hook, so the build does not write it",
    "K74 · the endpoints": "a static site has no handler endpoint",
    "K75 · /v1/k75": "a route is a server route, which a static build drops",
    "K76 ·": "a static site has no server to post to",
    "K77 ·": "the handler a page reads decides the status per request; a static site has one answer for all",
    "K78 ·": "a guard depends on the request's cookie; a static site has no request",
    "K79 ·": "a static site has no server to post to",
    "K80 ·": "no page links to /k80, so the build does not write it",
    "K81 ·": "a decision is made per request; no page links to /k81, so the build does not write it",
    "K94 ·": "no page links to /static or /legal, so the build does not write them",
    "K99 ·": "no page links to /client-parts, so the build does not write it",
    "K100 ·": "no page links to /hydrated, so the build does not write it",
    "K101 ·": "no page links to /ids, so the build does not write it",
    "K102 ·": "no page links to /prehydrate, and a static file has no request for the nonce middleware",
    "K103 ·": "no page links to /client-fallback, so the build does not write it",
    "K104 ·": "no page links to /lazy-hydration, so the build does not write it",
    "K105 ·": "no page links to /lazy-data-never or /lazy-data-visible, so the build does not write them",
    "K61 ·":
      "a boundary, a not-found component, a redirect and a pending component answer a request; a static build leaves out the pages whose read refuses or redirects",
    "K62 ·": "a guard depends on the request's cookie; a static site has no request",
    "K63 ·": "only the pages the build crawled from / are files; no page links to /k63-nav or /items/:id",
    "K67 ·":
      "no page links to /stream or /stream-off, so the build does not write them; a prerendered page is written whole",
    "K68 ·":
      "no page links to /deferred, /deferred-fail or /k68-nav, so the build does not write them; a prerendered page is written whole",
    "K69 ·": "no page links to /k69-lazy, so the build does not write it",
    "K70 ·":
      "no page links to /islands or /server-island, so the build does not write them; a static site has no server island endpoint",
    "K95 · /posts gives": "a prerendered file cannot see a search param, so ?page=3 reaches no schema",
    "K95 · /posts?page=abc": "a prerendered file cannot see a search param, so a 400 cannot exist on a static site",
  },
  node: BUILDS_STATIC,
  cloudflare: {
    ...BUILDS_STATIC,
    "K77 · signal":
      "workerd stops a request's work when its client goes, so the read sees no abort, which bun and node do give it",
  },
  vercel: BUILDS_STATIC,
  netlify: BUILDS_STATIC,
  standard: BUILDS_STATIC,
  "aws-lambda": {
    ...BUILDS_STATIC,
    "K67 · (1) /stream sends":
      "the buffered handler answers once the whole body is read, so no chunk reaches the client early",
    "K68 · (1) /deferred sends":
      "the buffered handler answers once the whole body is read, so no chunk reaches the client early",
    "K77 · signal": "an API Gateway event carries no client connection, so the read sees no abort",
  },
}

const exclusion = (name: string): string | undefined => {
  if (!selected) return undefined
  const entry = Object.entries(EXCLUDED[selected] ?? {}).find(([prefix]) => name.startsWith(prefix))
  return entry?.[1] || undefined
}

/** The clauses angular reads differently, by test-name prefix, each with its reading; the test is registered as skipped and says why. */
const ANGULAR_READINGS: Record<string, string> = {
  "K67 · (1) /stream sends":
    "angular: renderApplication returns one string, so no shell is sent before the child; its own K67 (1) asserts the complete page",
  "K67 · (1) /stream is a streamed document":
    "angular: renderApplication returns one string; its own K67 (1) asserts the complete page",
  "K69 · (1) /k69-lazy's server HTML holds the counter's markup inside <hamur-hydrate":
    "angular: lazy hydration is @defer (hydrate on viewport), with no <hamur-hydrate>; its own K69 (1) asserts the deferred block's markup",
  "K69 · (4) /k69-lazy renders a never component's markup but leaves":
    "angular: a component cannot tell it sits in @defer (hydrate never), so its injectFetch entry is in the payload; its own K69 (4) asserts the markup",
  "K99 · a production build holds no marker of a DevOnly's children":
    "angular: a component in a DevOnly template is a static import of the compiled one, so a production client keeps its code",
  "K47 · /lay-throw answers 200":
    "angular: the layout's boundary is @boundary, so its own K47 asserts the @error block in the page's place",
  "K61 · /dash/render-broken, whose render throws":
    "angular: the level's boundary is its onError, so its own K61 asserts dash.error in the page's place",
  "K55 · /portal renders a ClientOnly-wrapped portal":
    "angular: there is no ClientOnly, so its own K55 asserts the @defer (on immediate) block",
  "K104 ·":
    "angular: lazy hydration is @defer (hydrate on …), with no <hamur-hydrate>; its own K104 asserts the deferred blocks' markup",
  "K68 · (2)":
    "angular: the render awaits the deferred value, so no __hamur_resolve script follows; its own K68 (2) asserts the settled $Q form",
  "K55 · /teleport":
    "angular: a server render cannot move a node out of the app root, so its fixture has no /teleport or /teleport-body",
  "K103 ·": "angular: there is no ClientFallback, so its fixture has no /client-fallback",
  "K105 ·":
    "angular: a component cannot tell it sits in @defer (hydrate never), so its fixture has no /lazy-data-never or /lazy-data-visible",
}

const NOT_EXPORTED = "qwik: @hamur/adapter-qwik exports no "

/** The clauses qwik reads differently or does not have, by test-name prefix, each with its reason. */
const QWIK_READINGS: Record<string, string> = {
  "K13 · /app-info shows the runtime config": `${NOT_EXPORTED}useRuntimeConfig or useApp, so its /app-info shows the navigation state alone`,
  "mdx · /docs-intro": `${NOT_EXPORTED}useMarkdownPage, so its fixture has no /docs-intro`,
  "K55 · a native post of createTodo with no title": `${NOT_EXPORTED}useForm, so /todos cannot show the failure of a post`,
  "K55 · a native post of removeTodo": `${NOT_EXPORTED}useForm, so /todos cannot show the value of a post`,
  "K56 · /fetcher and /submit": `${NOT_EXPORTED}useForm or useAction, so /fetcher and /submit show no run state`,
  "K57 ·": `${NOT_EXPORTED}useAction or useFormStatus`,
  "K87 ·": `${NOT_EXPORTED}useForm, so its fixture has no /signup`,
  "K88 ·": `${NOT_EXPORTED}useForm, so its fixture has no /signup or /todoforms`,
  "K89 ·": `${NOT_EXPORTED}useForm, so /fetcher's forms have no instance state to show`,
  "K71 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function or useAction, so its fixture has no /k71`,
  "K72 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k72`,
  "K73 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k73`,
  "K74 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k74`,
  "K75 ·": `${NOT_EXPORTED}useAsyncData(handler) form for a server function, so its fixture has no /k75`,
  "K76 ·": `${NOT_EXPORTED}useAction, so its fixture has no /k76`,
  "K79 ·": `${NOT_EXPORTED}useAction, so its fixture has no /k79`,
  "K81 ·": `${NOT_EXPORTED}useAction or useAsyncData(handler) form, so its fixture has no /k81`,
  "K69 ·": "qwik: resumable, no hydration, so there is no lazy hydration to defer and its fixture has no /k69-lazy",
  "K70 ·":
    "qwik: resumable, no hydration, so islands have nothing to save and its fixture has no /islands or /server-island",
  "K16 ·/boundary":
    "qwik: ErrorBoundary is Qwik's Catch, which sets the status when it catches before the first byte; its own K16 asserts 500",
  "K47 · /lay-throw answers 200":
    "qwik: keep's ErrorBoundary is Qwik's Catch, which sets the status when it catches before the first byte; its own K47 asserts 500",
}

const NOT_WRITTEN =
  "qwik: ErrorBoundary is Qwik's Catch, which answers 500 when it catches before the first byte, so a static build does not write "

/** The qwik clauses a static build reads differently. */
const QWIK_STATIC_READINGS: Record<string, string> = {
  "K32 · /head-leak": `${NOT_WRITTEN}/head-boundary`,
  "K35 · the production server HTML": `${NOT_WRITTEN}/boundary or /head-boundary`,
}

/** By library, and by `<library>/<preset>` for what one preset reads differently. */
const READINGS: Record<string, Record<string, string>> = {
  angular: ANGULAR_READINGS,
  qwik: QWIK_READINGS,
  "qwik/static": QWIK_STATIC_READINGS,
}

/** A named reading, `K68 · (2) angular: …`, is the test that replaces the generic one. */
const NAMED_READING = /^[^·]+· (?:\(\d\) )?(?:angular|qwik):/

const libraryReading = (library: string, name: string): string | undefined => {
  if (NAMED_READING.test(name)) return undefined
  for (const table of [library, `${library}/${selected}`]) {
    const reading = Object.entries(READINGS[table] ?? {}).find(([prefix]) => name.startsWith(prefix))?.[1]
    if (reading) return reading
  }
  return undefined
}

type CaseBody = () => Promise<void>
const kCase = (skip: boolean, library?: string) => (name: string, body: CaseBody, timeout?: number) => {
  if (thirdParty && !THIRD_PARTY_CHECKS.some((prefix) => name.startsWith(prefix))) return
  const reading = library ? libraryReading(library, name) : undefined
  if (reading) return void test.skip(`${name} [${reading}]`, body)
  const reason = exclusion(name)
  if (reason) test.skip(`${name} [excluded on ${selected}: ${reason}]`, body)
  else test.skipIf(skip)(name, body, timeout)
}
const kTestOf = (library: string) =>
  Object.assign(kCase(false, library), { skipIf: (skip: boolean) => kCase(skip, library) })

const kDescribe = (id: string, name: string, body: () => void, skip = false) => {
  const reason = exclusion(`${id} ·`)
  if (reason) describe.skip(`${name} [excluded on ${selected}: ${reason}]`, body)
  else describe.skipIf(skip)(name, body)
}

const workspaces = new Map<string, FixtureWorkspace>()

const workspace = (name: string): FixtureWorkspace => {
  let found = workspaces.get(name)
  if (!found) workspaces.set(name, (found = fixtureWorkspace(name)))
  return found
}

const forPreset = (options: FixtureOptions): FixtureOptions => {
  const base: FixtureOptions = selected ? PRESET_OPTIONS[selected] : {}
  return { ...base, ...options, config: { ...base.config, ...options.config } }
}

/** The fixture for the selected preset, built once per set of options; a build's own options win, its `config` is merged over the preset's. */
const fixture = (name: string, options: Omit<FixtureOptions, "prepare"> = {}): Promise<WorkspaceFixture> =>
  workspace(name).open(forPreset(options))

const REACT_COMPILER_RUN = {
  label: " · experimental.reactCompiler",
  options: { config: { experimental: { reactCompiler: true } } } as FixtureOptions,
}

function pages(library: string) {
  for (const run of library === "react" ? [...RUNS, REACT_COMPILER_RUN] : RUNS) {
    describe(`${fixtureDir(library)}${run.label}`, () => {
      const kTest = kTestOf(library)
      let app: WorkspaceFixture

      beforeAll(async () => {
        app = await fixture(fixtureDir(library), run.options)
      }, 120_000)

      afterAll(() => app.close())

      kTest("K1 · / returns 200 HTML with Home in #__hamur", async () => {
        const response = await app.fetch("/")
        expect(response.status).toBe(200)
        expect(response.headers.get("content-type")).toContain("text/html")
        expect(rootContent(await response.text())).toContain("Home")
      })
      kTest.skipIf(!homeSetsTitle(library))("K1 · / has the title Home · Conformance", async () => {
        expect(await app.html("/")).toContain("<title>Home · Conformance</title>")
      })

      kTest("K2 · the default layout wraps the page", async () => {
        const html = visible(await app.html("/"))
        expect(html).toMatch(/<header[^>]*>Conformance<\/header>[\s\S]*Home/)
      })

      kTest(
        "page scripts · /page-script-static, a script-free page, holds the one tag of copy.ts?script and no other module",
        async () => {
          const html = await app.html("/page-script-static")
          expect(html.match(/<button\b[^>]*\bdata-copy\b/g)).toHaveLength(2)
          expect(html.match(PAGE_SCRIPT_TAG)).toHaveLength(1)
          expect(html.match(PAGE_SCRIPT_LINK)).toBeNull()
          expect(html.match(/<script\b[^>]*\btype="module"/g)).toHaveLength(1)
          expect(html).not.toContain("modulepreload")
        },
      )

      kTest(
        "page scripts · /page-script, a page the client runs, names its script once: a link before hydration, and qwik's resumed page the tag",
        async () => {
          const html = await app.html("/page-script")
          expect(html.match(/<button\b[^>]*\bdata-copy\b/g)).toHaveLength(2)
          const tags = html.match(PAGE_SCRIPT_TAG) ?? []
          const links = html.match(PAGE_SCRIPT_LINK) ?? []
          if (library === "qwik") {
            expect(tags).toHaveLength(1)
            expect(links).toHaveLength(0)
          } else {
            expect(tags).toHaveLength(0)
            expect(links).toHaveLength(1)
            expect(links[0]).toContain('rel="modulepreload"')
          }
        },
      )

      kTest(
        "K82 · /about, a Markdown page, renders inside the default layout with the title and description of its frontmatter",
        async () => {
          const html = await app.html("/about")
          const head = html.split("</head>")[0]!
          expect(head).toContain("<title>About · Conformance</title>")
          expect(head).toMatch(
            /<meta [^>]*name="description"[^>]*content="Conformance about page"|<meta [^>]*content="Conformance about page"[^>]*name="description"/,
          )
          expect(visible(html)).toMatch(
            /<header[^>]*>Conformance<\/header>[\s\S]*<h1[^>]*\bid="about"[^>]*>About<\/h1>/,
          )
          expect(anchor(html, "Calls")).toContain('href="/calls"')
          expect(anchor(html, "Calls")).toContain("data-hamur-prefetch")
        },
      )

      kTest(
        "K83 · /md-components renders ::alert and :badge as the app's Alert and Badge from app/components/content, with the title slot and an internal Link",
        async () => {
          const html = await app.html("/md-components")
          const body = visible(html)
          expect(body).toMatch(/<div\b[^>]*\bdata-type="info"[^>]*>/)
          if (library === "qwik")
            expect(body).toMatch(
              /<div\b[^>]*\bclass="alert-title ?"[^>]*>\s*<hamur-slot\b[^>]*\bq:slot="title"[^>]*>\s*<p\b[^>]*>Heads up<\/p>/,
            )
          else expect(body).toMatch(/<div\b[^>]*\bclass="alert-title ?"[^>]*>\s*<p\b[^>]*>Heads up<\/p>/)
          expect(body).toMatch(/<span\b[^>]*\bdata-color="green"[^>]*>New<\/span>/)
          expect(body).toMatch(/Heads up[\s\S]*Alert body with[\s\S]*>New<[\s\S]*inside\./)
          expect(body).not.toMatch(
            library === "qwik" ? /<(alert|badge)\b|<template\b(?![^>]*\sq:r=)/ : /<(alert|badge|template)\b/,
          )
          expect(anchor(html, "Markdown about")).toContain('href="/about"')
          expect(anchor(html, "Markdown about")).toContain("data-hamur-prefetch")
        },
      )

      kTest("K84 · the app's ProseA in app/components/content is used for every link of a Markdown page", async () => {
        expect(anchor(await app.html("/md-components"), "Markdown about")).toContain("data-prose-a")
        expect(anchor(await app.html("/about"), "Calls")).toContain("data-prose-a")
      })

      kTest(
        "K85 · a fence of a Markdown page is coloured at build, and the app's ProsePre gets its language, filename and highlights",
        async () => {
          const html = await app.html("/md-components")
          const gap = String.raw`(?:\s|<!--.*?-->)*`
          const pre = html.match(/<pre\b[^>]*>/)?.[0] ?? ""
          expect(pre).toContain('data-language="ts"')
          expect(pre).toContain('data-filename="hello.ts"')
          expect(pre).toContain('data-highlights="1"')
          expect(html).toMatch(/<span\b[^>]*\bclass="line line-highlight ?"[^>]*>/)
          expect(html).toMatch(new RegExp(`<span\\b[^>]*\\bclass="tok-keyword ?"[^>]*>${gap}const${gap}</span>`))
          expect(html).toMatch(new RegExp(`<span\\b[^>]*\\bclass="tok-number ?"[^>]*>${gap}1${gap}</span>`))
        },
      )

      kTest(
        "highlight hook · /highlight-hook, whose fence the markdown:highlight hook answers with a whole <pre>, has one pre with the hook's class, style and tabindex, and the app's ProsePre gets the source, language, class and style",
        async () => {
          const html = await app.html("/highlight-hook")
          const pres = html.match(/<pre\b[^>]*>/g) ?? []
          expect(pres).toHaveLength(1)
          const pre = pres[0]!
          expect(pre).toMatch(/\bclass="shiki nord ?"/)
          expect(pre).toContain("background-color:#2e3440ff")
          expect(pre).toContain("--shiki-dark:#d8dee9")
          expect(pre).toMatch(/\btabindex="0"/)
          expect(pre).toContain('data-language="shiki"')
          expect(pre).toMatch(/\bdata-code="const a = 1(?:\n|&#10;|&#xA;)"/)
          expect(html).toContain('<span class="line">')
        },
      )

      kTest(
        "mdx · /docs-intro, a Markdown or MDX page, has its frontmatter title and description, and its layout reads useMarkdownPage() for the table of contents",
        async () => {
          const html = await app.html("/docs-intro")
          const head = html.split("</head>")[0]!
          expect(head).toContain("<title>Docs intro · Conformance</title>")
          expect(head).toMatch(
            /<meta [^>]*name="description"[^>]*content="Intro to the docs"|<meta [^>]*content="Intro to the docs"[^>]*name="description"/,
          )
          const body = visible(html)
          expect(body).toContain("Toc layout")
          expect(body).toContain("Frontmatter title: Docs intro")
          expect(body).toContain("Toc: First section|Second section")
          expect(body).toMatch(/<h2[^>]*\bid="first-section"[^>]*>First section<\/h2>/)
          expect(anchor(html, "Docs guide")).toContain('href="/docs-guide"')
          const guide = await app.html("/docs-guide")
          expect(guide.split("</head>")[0]).toContain("<title>Docs guide · Conformance</title>")
          expect(visible(guide)).toContain("Frontmatter title: Docs guide")
          expect(visible(guide)).toContain("Toc: Install|Usage")
        },
      )

      kTest.skipIf(!rendersMdx(library))(
        "mdx · /docs-intro renders the app's component and the provider's pre in the MDX body",
        async () => {
          const body = visible(await app.html("/docs-intro"))
          expect(body).toMatch(/<h3\b[^>]*\bstyle="background-color:\s?#fff;?"/)
          expect(body).toMatch(/<div\b[^>]*\bdata-mdx-box="from MDX"[^>]*>\s*<b>from MDX<\/b>: Boxed text/)
          expect(body).toMatch(/<pre\b[^>]*\bdata-mdx-pre(?:=""|(?=[\s>]))[^>]*>\s*<code\b[^>]*>[^]*const answer = 42/)
        },
      )

      kTest("K46 · the server HTML marks the active and exact-active links", async () => {
        const about = await app.html("/about")
        expect(anchor(about, "About")).toMatch(/class="[^"]*\brouter-link-active\b[^"]*"/)
        expect(anchor(about, "About")).toMatch(/class="[^"]*\brouter-link-exact-active\b[^"]*"/)
        expect(anchor(about, "About")).toContain('aria-current="page"')
        expect(anchor(about, "Home")).toContain('href="/"')
        expect(anchor(about, "Home")).not.toMatch(/router-link|aria-current/)
        const child = await app.html("/nested/child")
        expect(anchor(child, "Parent")).toMatch(/class="[^"]*\brouter-link-active\b[^"]*"/)
        expect(anchor(child, "Parent")).not.toMatch(/router-link-exact-active|aria-current/)
        expect(anchor(child, "Child")).toContain('aria-current="page"')
      })

      kTest("K46 · of two links to one path, only the one with the query on screen is aria-current", async () => {
        const a = await app.html("/?view=a")
        expect(anchor(a, "View a")).toContain('aria-current="page"')
        expect(anchor(a, "View a")).toMatch(/class="[^"]*\brouter-link-exact-active\b[^"]*"/)
        expect(anchor(a, "View b")).not.toMatch(/aria-current|router-link-exact-active/)
        expect(anchor(a, "Home")).not.toMatch(/aria-current|router-link-exact-active/)
        const b = await app.html("/?view=b")
        expect(anchor(b, "View b")).toContain('aria-current="page"')
        expect(anchor(b, "View a")).not.toMatch(/aria-current|router-link-exact-active/)
        const plain = await app.html("/")
        expect(anchor(plain, "Home")).toContain('aria-current="page"')
        expect(anchor(plain, "View a")).not.toMatch(/aria-current|router-link-exact-active/)
      })

      kTest("link-attributes · the default link carries what linkAttributes() writes for the same props", async () => {
        const expected = linkAttributes({
          href: "/about",
          replace: true,
          prefetchOn: "visibility",
          viewTransition: true,
          pendingClass: "busy",
          prefetchedClass: "ready",
          scroll: false,
          prefetchDelay: 150,
          mask: "/",
          unmaskOnReload: false,
        })
        const written = new Map<string, string>()
        for (const [, name, value = ""] of anchor(await app.html("/link-attributes"), "Attributes probe").matchAll(
          /([\w:-]+)(?:="([^"]*)")?/g,
        ))
          written.set(name!, decodeText(value))
        const names = new Set([...Object.keys(expected), ...written.keys()])
        const differences = [...names]
          .filter((name) => name === "href" || (name.startsWith("data-hamur-") && name !== "data-hamur-link"))
          .filter((name) => written.get(name) !== expected[name])
          .map(
            (name) =>
              `${library}: ${name} is ${JSON.stringify(written.get(name))}, linkAttributes() writes ${JSON.stringify(expected[name])}`,
          )
        expect(differences).toEqual([])
      })

      kTest("K3 · /blog/hello has the value of its read in markup and payload", async () => {
        const html = await app.html("/blog/hello")
        expect(visible(html)).toContain("Post: hello")
        expect(payload(html).reads["blog-slug"]).toEqual({ blogSlug: { post: "hello" } })
      })

      kTest(
        "K25 · /api/echo/b answers the slug, /blog/hello fetches its own echo and links to Blog b and to the named route Blog c",
        async () => {
          expect(await app.json("/api/echo/b")).toEqual({ echo: "b" })
          const html = await app.html("/blog/hello")
          expect(visible(html)).toContain("Blog b")
          expect(anchor(html, "Blog c")).toContain('href="/blog/c"')
          expect(visible(html)).toContain("Echo: hello")
          expect(payload(html).data.$async).toEqual({ "$fetch:GET:/api/echo/hello": { data: { echo: "hello" } } })
        },
      )

      kTest("K31 · /whoami's useFetch carries the request's cookie to /api/whoami during SSR", async () => {
        const response = await app.fetch("/whoami", { headers: { accept: "text/html", cookie: "sid=k31" } })
        const html = await response.text()
        expect(visible(html)).toContain("Cookie: sid=k31")
        expect(payload(html).data.$async).toEqual({ "$fetch:GET:/api/whoami": { data: { cookie: "sid=k31" } } })
      })

      kTest("K5 · /missing returns 404 with the app's error page", async () => {
        const response = await app.fetch("/missing", { headers: { accept: "text/html" } })
        expect(response.status).toBe(404)
        const html = await response.text()
        expect(rootContent(html)).toContain("Conformance error page")
        expect(rootContent(html)).toContain("404")
        expect(payload(html).error.status).toBe(404)
        expect(html).toContain("<title>404 Not Found · Conformance</title>")
      })

      kTest("K6 · /boom returns 418 with the error page", async () => {
        const response = await app.fetch("/boom")
        expect(response.status).toBe(418)
        const html = await response.text()
        expect(visible(html)).toContain("Conformance error page")
        expect(visible(html)).toContain("418")
        expect(payload(html).error.status).toBe(418)
      })

      kTest("K7 · /admin redirects to /login through the auth middleware", async () => {
        const response = await app.fetch("/admin", { redirect: "manual" })
        expect(response.status).toBe(302)
        expect(response.headers.get("location")).toBe("/login")
      })

      kTest.skipIf(!hasPage(library, "head"))("K8 · /head renders title, meta and html attributes", async () => {
        const html = await app.html("/head")
        expect(html).toContain("<title>Head · Conformance</title>")
        expect(html).toMatch(
          /<meta [^>]*name="description"[^>]*content="Conformance head"|<meta [^>]*content="Conformance head"[^>]*name="description"/,
        )
        expect(html).toMatch(/<html[^>]*\blang="tr"/)
        expect(visible(html)).toContain("Head")
      })

      kTest.skipIf(!hasPage(library, "head"))(
        "K33 · the server names the html attributes it rendered and the page without any has none",
        async () => {
          expect(await app.html("/head")).toMatch(/<html[^>]*\bdata-hamur-head-attrs="lang"/)
          expect(await app.html("/")).not.toContain("data-hamur-head-attrs")
        },
      )

      kTest.skipIf(!hasPage(library, "head-leak"))(
        "K32 · /head-leak renders its meta and /head-boundary the fallback",
        async () => {
          const leak = await app.html("/head-leak")
          expect(leak).toMatch(/<meta [^>]*name="k32"/)
          expect(visible(leak)).toContain("Hello: world")
          const boundary = await app.html("/head-boundary")
          expect(visible(boundary)).toContain("Caught: Internal Server Error")
          expect(boundary).not.toContain("kaboom")
        },
      )

      kTest.skipIf(!hasPage(library, "state"))("K9 · /state has the value in payload and markup", async () => {
        const html = await app.html("/state")
        expect(visible(html)).toContain("State: server")
        expect(payload(html).state.greeting).toBe("server")
      })

      kTest("K10 · /nested/child renders the child through Outlet", async () => {
        const withChild = visible(await app.html("/nested/child"))
        expect(withChild).toMatch(/Parent[\s\S]*Child/)
        const parentOnly = visible(await app.html("/nested"))
        expect(parentOnly).toContain("Parent")
        // The parent links `Child` itself, so the child's own text is the one more occurrence.
        const children = (html: string) => html.match(/>Child</g)?.length ?? 0
        expect(children(withChild)).toBe(children(parentOnly) + 1)
      })

      kTest("K19 · a parent page without reads has no data in useMatches(), not the child's", async () => {
        expect(visible(await app.html("/nested/child"))).toContain("Parent data: null")
        expect(visible(await app.html("/nested"))).toContain("Parent data: null")
      })

      kTest("K20 · app/app wraps the layout and the page; its useRoute is the page's", async () => {
        const home = visible(await app.html("/"))
        expect(home).toMatch(
          /App root[\s\S]*Root route: index[\s\S]*Root count: 0[\s\S]*<header[^>]*>Conformance<\/header>[\s\S]*Home/,
        )
        const bare = visible(await app.html("/bare"))
        expect(bare).toMatch(/App root[\s\S]*Root route: bare[\s\S]*Bare/)
        expect(bare).not.toContain("<header")
      })

      kTest("K20 · the page's title wins over app/app's and app/app's meta stays", async () => {
        const head = (await app.html("/head")).split("</head>")[0]!
        expect(head).toContain("<title>Head · Conformance</title>")
        expect(head).toMatch(/<meta [^>]*name="x"[^>]*content="root"|<meta [^>]*content="root"[^>]*name="x"/)
      })

      kTest("K20 · the error page renders without app/app", async () => {
        const response = await app.fetch("/missing", { headers: { accept: "text/html" } })
        expect(response.status).toBe(404)
        const html = rootContent(await response.text())
        expect(html).toContain("Conformance error page")
        expect(html).not.toContain("App root")
      })

      kTest("K11 · /spa (meta.ssr: false) returns an empty root", async () => {
        const response = await app.fetch("/spa")
        expect(response.status).toBe(200)
        const html = await response.text()
        expect(rootContent(html)).toBe("")
        expect(payload(html).serverRendered).toBe(false)
        expect(html).toMatch(/<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script>/)
      })

      for (const [path, title, by] of [
        ["/spa", "SPA", "meta.ssr"],
        ["/spa-rule", "SPA rule", "a route rule"],
        ["/spa-folder", "SPA folder", "its folder's _meta.ts"],
      ] as const)
        kTest(`K11 · ${path}, a shell by ${by}, has its title without the server loading the page`, async () => {
          const response = await app.fetch(path)
          expect(response.status).toBe(200)
          const html = await response.text()
          expect(rootContent(html)).toBe("")
          expect(html).toContain(`<title>${title} · Conformance</title>`)
          expect(payload(html).serverRendered).toBe(false)
        })

      kTest.skipIf(!hasPage(library, "app-info"))(
        "K13 · /app-info shows the runtime config, a public key read as the app config was, navigation state and app",
        async () => {
          const html = visible(await app.html("/app-info"))
          expect(html).toContain("Runtime config: Conformance")
          expect(html).toContain("Base URL: /")
          expect(html).toContain("Theme: dark")
          expect(html).toContain("Navigation: idle")
          expect(html).toContain("App site: Conformance")
        },
      )

      kTest.skipIf(!hasPage(library, "app-info"))(
        "K27 · /app-info shows that a plugin's app:adapter handler ran before the render",
        async () => {
          const html = await app.html("/app-info")
          expect(visible(html)).toContain("Adapter hook: ran")
          expect(payload(html).state).toMatchObject({ adapterHook: "ran" })
          if (library === "vue") expect(visible(html)).toContain("Vue plugin: installed")
        },
      )

      kTest.skipIf(!hasPage(library, "app-info"))(
        "K30 · /app-info?tab=1 shows Full path: /app-info?tab=1",
        async () => {
          expect(visible(await app.html("/app-info?tab=1"))).toContain("Full path: /app-info?tab=1")
        },
      )

      const FORM = { "content-type": "application/x-www-form-urlencoded", accept: "text/html" }
      const doorId = (name: string) =>
        new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
      const formPost = (path: string, name: string, body: BodyInit, headers: Record<string, string> = FORM) =>
        app.fetch(`${path}?_fn=${doorId(name)}`, { method: "POST", body, headers, redirect: "manual" })

      kTest(
        "K86 · /form renders a plain form marked for the navigator that posts to the page with the handler's id, and a native post answers the page with the handler's status",
        async () => {
          const tag = visible(await app.html("/form")).match(/<form\b[^>]*>/)![0]
          expect(tag).toMatch(/\bmethod="post"/)
          expect(tag).toContain(`action="/form?_fn=${doorId("saveForm")}"`)
          expect(tag).toContain("data-hamur-form")
          const response = await formPost("/form", "saveForm", "title=")
          expect(response.status).toBe(422)
          expect(visible(await response.text())).toContain("Form")
        },
      )

      kTest(
        "K87 · a native post renders the failure's errors.title or the saved title from payload.handlerState, and a GET renders neither",
        async () => {
          expect(visible(await (await formPost("/form", "saveForm", "title=")).text())).toContain(
            "Error: Title is required",
          )
          const saved = await formPost("/form", "saveForm", "title=x")
          const html = await saved.text()
          expect(saved.status).toBe(200)
          expect(visible(html)).toContain("Saved: x")
          expect(payload(html).handlerState).toMatchObject({ id: doorId("saveForm"), value: { saved: "x" } })
          expect(visible(await app.html("/form"))).not.toMatch(/Saved:|Error:/)
        },
      )

      kTest(
        "K88 · a failed native post renders the email input with aria-invalid and the posted value, and /todoforms renders three forms with their instances",
        async () => {
          const response = await formPost("/signup", "actionSignup", "email=bad%40x.io&note=n")
          expect(response.status).toBe(400)
          const html = visible(await response.text())
          const input = html.match(/<input\b[^>]*\bname="email"[^>]*>/)![0]
          expect(input).toContain('aria-invalid="true"')
          expect(input.replaceAll("&#x40;", "@")).toContain('value="bad@x.io"')
          expect(html).toContain("Email: Email is invalid")
          expect(visible(await app.html("/signup")).match(/<input\b[^>]*\bname="email"[^>]*>/)![0]).not.toContain(
            "aria-invalid",
          )
          const actions = [...visible(await app.html("/todoforms")).matchAll(/<form\b[^>]*>/g)].map(
            (tag) => tag[0].match(/\baction="([^"]*)"/)![1],
          )
          expect(actions).toEqual([1, 2, 3].map((n) => `/todoforms?_fn=${doorId("actionTodoforms")}:${n}`))
        },
      )

      kTest(
        "K89 · /fetcher renders each instance's Form with its own id, an idle state and nothing in flight",
        async () => {
          const html = visible(await app.html("/fetcher"))
          const forms = html.match(/<form\b[^>]*>/g)!
          expect(forms.map((tag) => tag.match(/\baction="([^"]*)"/)![1])).toEqual(
            ["like", "first", "second"].map((instance) => `/fetcher?_fn=${doorId("likeFetcher")}:${instance}`),
          )
          for (const tag of forms) expect(tag).toMatch(/\bmethod="post"/)
          expect(html).toContain("Like state: idle")
          expect(html).toContain("Fetchers: 0")
        },
      )

      kTest("K90 · a JSON POST to the handler behind /submit reaches it as its input", async () => {
        const response = await app.fetch(`/_hamur/fn/${doorId("saveSubmit")}`, {
          method: "POST",
          body: JSON.stringify({ title: "json" }),
          headers: { "content-type": "application/json" },
        })
        expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "value"])
        expect(parse(await response.text())).toMatchObject({ value: { saved: "json" } })
      })

      kTest(
        "K55 · a native post of createTodo with a title answers 303 to /todos, and the next GET lists it",
        async () => {
          const response = await formPost("/todos", "createTodo", "title=k55-native")
          expect([response.status, response.headers.get("location")]).toEqual([303, "/todos"])
          expect(visible(await app.html("/todos"))).toContain("k55-native")
        },
      )

      kTest(
        "K55 · a native post of createTodo with no title answers 422 and re-renders with Error: Title is required",
        async () => {
          const response = await formPost("/todos", "createTodo", "title=")
          expect(response.status).toBe(422)
          const html = await response.text()
          expect(visible(html)).toContain("Error: Title is required")
          expect(payload(html).handlerState).toMatchObject({ id: doorId("createTodo"), failure: { status: 422 } })
        },
      )

      kTest("K55 · a native post of removeTodo re-renders without the item and shows its value", async () => {
        await formPost("/todos", "createTodo", "title=k55-gone")
        expect(visible(await app.html("/todos"))).toContain("k55-gone")
        const response = await formPost("/todos", "removeTodo", "title=k55-gone")
        expect(response.status).toBe(200)
        const html = await response.text()
        expect(visible(html)).toContain("Removed: k55-gone")
        expect(visible(html)).not.toContain("<span>k55-gone</span>")
        expect(payload(html).handlerState).toMatchObject({ id: doorId("removeTodo"), value: { removed: "k55-gone" } })
      })

      kTest("K55 · a post to /todos with an unknown id answers 404 and one with no id answers 405", async () => {
        expect(
          (await app.fetch("/todos?_fn=0000000000000000", { method: "POST", body: "title=x", headers: FORM })).status,
        ).toBe(404)
        expect((await app.fetch("/todos", { method: "POST", body: "title=x", headers: FORM })).status).toBe(405)
      })

      kTest("K56 · a post of likeFetcher answers the new like count, one more each time", async () => {
        const post = async () =>
          parse(
            await (
              await app.fetch(`/_hamur/fn/${doorId("likeFetcher")}`, {
                method: "POST",
                body: JSON.stringify({ wait: "0" }),
                headers: { "content-type": "application/json" },
              })
            ).text(),
          ) as { value: { likes: number } }
        const first = await post()
        const second = await post()
        expect(second.value.likes).toBe(first.value.likes + 1)
      })

      kTest("K56 · /fetcher and /submit render without a run in flight or a saved value", async () => {
        expect(visible(await app.html("/fetcher"))).toContain("Fetchers: 0")
        if (library !== "html") expect(visible(await app.html("/submit"))).toContain("Saved: none")
      })

      kTest(
        "K57 · POST /_hamur/fn/<id> of a function returning a Date answers the Date through the serializer",
        async () => {
          const response = await app.fetch(`/_hamur/fn/${doorId("getTime")}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
          })
          expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "value"])
          const { value } = parse(await response.text()) as { value: Date }
          expect(value).toBeInstanceOf(Date)
          expect(value.toISOString()).toBe("2026-01-01T00:00:00.017Z")
        },
      )

      kTest(
        "K57 · /useaction renders useAction idle (Pending: false, Last: none) and the function form, and /status renders useFormStatus idle",
        async () => {
          const html = visible(await app.html("/useaction"))
          expect(html).toContain("Pending: false")
          expect(html).toContain("Last: none")
          expect(html).toContain("Time: none")
          const form = html.match(/<form\b[^>]*data-hamur-form[^>]*>/)![0]
          expect(form).toContain(`action="/useaction?_fn=${doorId("addTodo")}"`)
          expect(form).toMatch(/\bmethod="post"/)
          if (library !== "html") expect(html).toContain("Function form pending: false")
          if (library !== "html")
            expect(visible(await app.html("/status"))).toMatch(/Form pending: false[\s\S]*Form action: none/)
        },
      )

      kTest(
        "K57 · the no-JS post of Form action={fn} answers the page itself with the result in useAction, and a form post to fn.url is refused",
        async () => {
          const id = doorId("addTodo")
          const page = await app.fetch(`/useaction?_fn=${id}`, {
            method: "POST",
            body: "title=k57-nojs",
            headers: FORM,
            redirect: "manual",
          })
          expect(page.status).toBe(200)
          expect(page.headers.get("set-cookie")).toBeNull()
          const html = await page.text()
          expect(payload(html).handlerState).toMatchObject({ id })
          expect(visible(html)).toMatch(/Last: \d+/)
          expect(visible(html)).toContain("k57-nojs")
          const refused = await app.fetch(`/_hamur/fn/${id}`, {
            method: "POST",
            body: "title=x",
            headers: FORM,
            redirect: "manual",
          })
          expect(refused.status).toBe(415)
        },
      )

      const entryKey = (name: string, input?: unknown) => `$fn:${doorId(name)}:${functionInputHash(input)}`
      const callPost = (name: string, body: unknown) =>
        app.fetch(`/_hamur/fn/${doorId(name)}`, {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "content-type": "application/json" },
        })
      const callGet = (name: string, input: unknown) =>
        app.fetch(`/_hamur/fn/${doorId(name)}?input=${encodeURIComponent(stringify(input, "input"))}`)
      const notesShown = (html: string) => Number(visible(html).match(/Notes: (\d+)/)![1])
      const itemCalls = async () => (await app.json<{ calls: number }>("/api/k72-calls")).calls

      kTest(
        "K71 · /k71 has no reads: the handler's answer is in the markup and is the only entry of the payload",
        async () => {
          const html = await app.html("/k71")
          expect(visible(html)).toContain("Notes: ")
          expect(Object.keys(payload(html).data)).toEqual(["$async"])
          expect(Object.keys(payload(html).data.$async)).toEqual([entryKey("k71List")])
        },
      )

      kTest(
        "K71 · a POST of a handler that does not call refresh() answers the value alone, and the next /k71 lists what it added",
        async () => {
          const before = notesShown(await app.html("/k71"))
          const response = await callPost("k71Add", "k71-plain")
          expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "value"])
          const answer = parse(await response.text()) as { value: number; reads?: unknown }
          expect(answer.value).toBe(before + 1)
          expect(answer.reads).toBeUndefined()
          const html = await app.html("/k71")
          expect(notesShown(html)).toBe(before + 1)
          expect(visible(html)).toContain("k71-plain")
        },
      )

      kTest(
        "K71 · a POST that calls refresh(event, k71List) answers its value with the fresh read of the list, private and no-store",
        async () => {
          const response = await callPost("k71AddFresh", "k71-fresh")
          expect([response.status, response.headers.get("x-hamur-fn"), response.headers.get("cache-control")]).toEqual([
            200,
            "value",
            "private, no-store",
          ])
          const { value, reads } = parse(await response.text()) as { value: number; reads: Array<[string, string[]]> }
          expect(reads).toHaveLength(1)
          expect(reads[0]![0]).toBe(entryKey("k71List"))
          expect(reads[0]![1]).toHaveLength(value)
          expect(reads[0]![1]).toContain("k71-fresh")
        },
      )

      kTest(
        "K72 · /k72 calls the handler once on the server, keys the entry by handler and input, and the payload holds its answer",
        async () => {
          const before = await itemCalls()
          const html = await app.html("/k72")
          expect(visible(html)).toContain("Item: a")
          expect(await itemCalls()).toBe(before + 1)
          expect(payload(html).data.$async).toEqual({ [entryKey("k72Item", { id: "a" })]: { data: { id: "a" } } })
        },
      )

      kTest("K72 · a changed input is another call and another key", async () => {
        const before = await itemCalls()
        const html = await app.html("/k72?id=b")
        expect(visible(html)).toContain("Item: b")
        expect(await itemCalls()).toBe(before + 1)
        expect(payload(html).data.$async).toEqual({ [entryKey("k72Item", { id: "b" })]: { data: { id: "b" } } })
        expect(entryKey("k72Item", { id: "a" })).not.toBe(entryKey("k72Item", { id: "b" }))
      })

      kTest("K73 · /k73, whose data call throws redirect(), answers 302 to /about on the document", async () => {
        const response = await app.fetch("/k73", { headers: { accept: "text/html" }, redirect: "manual" })
        expect([response.status, response.headers.get("location")]).toEqual([302, "/about"])
      })

      kTest(
        'K91 · /navigate, which renders <Navigate to="/about" />, answers 302 to /about on the document',
        async () => {
          const response = await app.fetch("/navigate", { headers: { accept: "text/html" }, redirect: "manual" })
          expect([response.status, response.headers.get("location"), await response.text()]).toEqual([
            302,
            "/about",
            "",
          ])
        },
      )

      kTest(
        'K91 · /navigate-state, which renders <Navigate to="/navigate-state-target" state={{ from: "old" }} />, answers 302 and its target has no state',
        async () => {
          const response = await app.fetch("/navigate-state", { headers: { accept: "text/html" }, redirect: "manual" })
          expect([response.status, response.headers.get("location")]).toEqual([302, "/navigate-state-target"])
          expect(visible(await app.html("/navigate-state-target"))).toContain("State from: none")
        },
      )

      kTest("K74 · /k74 imports k74Greet from #server and shows its answer", async () => {
        const html = await app.html("/k74")
        expect(visible(html)).toContain("Greeting: hello k74")
        expect(Object.keys(payload(html).data.$async)).toEqual([entryKey("k74Greet", { name: "k74" })])
      })

      kTest.skipIf(!hasPage(library, "styles"))(
        "K92 · /styles: module classes are the same in the server HTML and the client code, every block's rule is in the client CSS, and a scoped v-bind() block is compiled",
        async () => {
          const html = await app.html("/styles")
          const classOf = (id: string) => html.match(new RegExp(`<${id}[^>]*class="([^"]+)"`))?.[1] ?? ""
          const box = html.match(/<h1[^>]*class="([^"]+)"/)?.[1] ?? ""
          const named = classOf('p id="named"')
          expect(box).toMatch(/^_box_\w+$/)
          expect(classOf('p id="same"')).toBe(box)
          expect(named).toMatch(/^_tag_\w+$/)
          expect(classOf('p id="sheet"')).toBe("sheet")
          const files = (readdirSync(join(app.root, ".output/public"), { recursive: true }) as string[]).filter(
            (file) => /\.(js|mjs|css)$/.test(file),
          )
          const read = (extension: RegExp) =>
            files
              .filter((file) => extension.test(file))
              .map((file) => readFileSync(join(app.root, ".output/public", file), "utf8"))
              .join("\n")
          const css = read(/\.css$/).replace(/\s+/g, "")
          expect(css).toContain(`.${box}{color:red`)
          expect(css).toContain(`.${named}{color:purple`)
          expect(css).toContain(".sheet{color:teal")
          expect(css).toMatch(/#nestedspan\[data-v-\w+\]\{color:var\(--\w+\)/)
          expect(read(/\.m?js$/)).toContain(box)
          expect(read(/\.m?js$/)).toContain(named)
        },
      )

      kTest(
        "K93 · /box-module: ./box.module.css gives Hamur's class name in the server HTML, the client JS and the CSS linked by that page only, and the server output holds no rule",
        async () => {
          const name = `box_box_${new Bun.CryptoHasher("sha256").update("app/pages/box.module.css:box").digest("hex").slice(0, 8)}`
          const rule = new RegExp(`\\.${name}\\{color:(?:teal|#008080)`)
          const html = await app.html("/box-module")
          expect(visible(html).match(/<h1[^>]*class="([^"]+)"/)?.[1]).toBe(name)
          const hrefs = (page: string) =>
            [...page.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(
              (tag) => new URL(tag[0].match(/\bhref="([^"]+)"/)![1]!, "http://localhost").pathname,
            )
          const linked = (page: string) =>
            hrefs(page)
              .map((href) => readFileSync(join(app.root, ".output/public", href), "utf8"))
              .join("\n")
              .replace(/\s+/g, "")
          expect(linked(html)).toMatch(rule)
          expect(linked(await app.html("/about"))).not.toContain(name)
          const files = (readdirSync(join(app.root, ".output/public"), { recursive: true }) as string[]).filter(
            (file) => /\.m?js$/.test(file),
          )
          expect(
            files.some((file) => readFileSync(join(app.root, ".output/public", file), "utf8").includes(`"${name}"`)),
          ).toBe(true)
          if (!existsSync(join(app.root, ".output/server"))) return
          const server = (readdirSync(join(app.root, ".output/server"), { recursive: true }) as string[]).filter(
            (file) => /\.(m?js|css)$/.test(file),
          )
          expect(server.filter((file) => file.endsWith(".css"))).toEqual([])
          const serverText = server
            .map((file) => readFileSync(join(app.root, ".output/server", file), "utf8"))
            .join("\n")
          expect(serverText).toContain(name)
          expect(serverText.replace(/\s+/g, "")).not.toMatch(rule)
        },
      )

      kTest(
        "K74 · the endpoints: an imported handler answers, an exported one no client reaches answers 404, and so does one the door does not export",
        async () => {
          expect((await callGet("k74Greet", { name: "x" })).status).toBe(200)
          expect((await callGet("k74Unreached", undefined)).status).toBe(404)
          expect((await callGet("k74Hidden", undefined)).status).toBe(404)
          const byPath = new Bun.CryptoHasher("sha256")
            .update("server/data/hidden.ts#k74Hidden")
            .digest("hex")
            .slice(0, 16)
          expect(
            (await app.fetch(`/_hamur/fn/${byPath}?input=${encodeURIComponent(stringify(undefined, "input"))}`)).status,
          ).toBe(404)
        },
      )

      kTest(
        "K74 · no client asset holds the text of a definition, and the client holds the id of the one the page imports",
        async () => {
          const files = (readdirSync(join(app.root, ".output/public"), { recursive: true }) as string[]).filter(
            (file) => /\.(js|mjs|css|html|json)$/.test(file),
          )
          const text = files.map((file) => readFileSync(join(app.root, ".output/public", file), "utf8")).join("\n")
          expect(files.some((file) => file.endsWith(".js"))).toBe(true)
          for (const secret of [
            "k74-exported-definition-text",
            "k74-unreached-definition-text",
            "k74-hidden-definition-text",
          ]) {
            if (text.includes(secret)) throw new Error(`conformance-${library}: a client asset holds ${secret}`)
          }
          expect(text).toContain(doorId("k74Greet"))
        },
      )

      kTest(
        "K75 · /v1/k75/world answers curl with JSON, and the page that imports the same handler shows the same value",
        async () => {
          const response = await app.fetch("/v1/k75/world", { headers: { accept: "*/*" } })
          expect([response.status, response.headers.get("content-type")?.startsWith("application/json")]).toEqual([
            200,
            true,
          ])
          expect(await response.json()).toEqual({ hello: "world" })
          expect(visible(await app.html("/k75"))).toContain("Hello: world")
        },
      )

      kTest("K76 · /k76 renders no failure and a form that posts to the page with the handler's id", async () => {
        const html = await app.html("/k76")
        expect(visible(html)).toContain("Failure: none")
        expect(html.match(/<form\b[^>]*data-hamur-form[^>]*>/)![0]).toContain(`action="/k76?_fn=${doorId("k76Save")}"`)
        expect(payload(html).handlerState).toBeUndefined()
      })

      kTest(
        "K76 · a no-JS post whose handler returns fail(422) answers 422, and the document shows the data and holds it in handlerState",
        async () => {
          const response = await app.fetch(`/k76?_fn=${doorId("k76Save")}`, {
            method: "POST",
            body: "name=",
            headers: FORM,
          })
          const html = await response.text()
          expect(response.status).toBe(422)
          expect(visible(html)).toContain("Failure: 422 Name is required")
          expect(visible(html)).toContain("Result: none")
          expect(payload(html).handlerState).toEqual({
            id: doorId("k76Save"),
            failure: { status: 422, data: { error: "Name is required" } },
          })
        },
      )

      kTest("K76 · the same post with a name answers 200 and shows the value, with no failure", async () => {
        const response = await app.fetch(`/k76?_fn=${doorId("k76Save")}`, {
          method: "POST",
          body: "name=k76",
          headers: FORM,
        })
        const html = await response.text()
        expect(response.status).toBe(200)
        expect(visible(html)).toContain("Failure: none")
        expect(visible(html)).toContain("Result: Saved k76")
      })

      const gate = () =>
        app.json<{ k77Reads: number; k77Marks: string[]; k78Rows: number; k62Loads: number }>("/api/k-gate")
      const HTML = { accept: "text/html" }
      const SIGNED_IN = { ...HTML, cookie: "k78=ok" }
      const document = (path: string, headers: Record<string, string> = HTML) =>
        app.fetch(path, { headers, redirect: "manual" })

      kTest(
        "K77 · /k77 reads a handler: its cookie, header and status reach the document, and it ran once",
        async () => {
          const before = (await gate()).k77Reads
          const response = await document("/k77")
          const html = await response.text()
          expect(response.status).toBe(203)
          expect(response.headers.get("set-cookie")).toContain("from_fn=1")
          expect(response.headers.get("x-from-fn")).toBe("yes")
          expect(visible(html)).toContain("read by k77")
          expect(payload(html).reads.k77).toEqual({ value: "read by k77" })
          expect((await gate()).k77Reads).toBe(before + 1)
        },
      )

      kTest(
        "K77 · a child whose handler calls its parent's handler has the parent's value, and that handler runs once for the document",
        async () => {
          const before = (await gate()).k77Reads
          const html = await (await document("/k77/child")).text()
          expect(visible(html).replaceAll("&quot;", '"').replaceAll("&#34;", '"')).toContain('"read by k77 then child"')
          expect((await gate()).k77Reads).toBe(before + 1)
        },
      )

      kTest(
        "K77 · a thrown 404 from the handler gives a 404 document with the error page and no page HTML",
        async () => {
          const response = await document("/k77-missing")
          const html = await response.text()
          expect(response.status).toBe(404)
          expect(visible(html)).toContain("Conformance error page")
          expect(visible(html)).not.toContain("K77 missing")
        },
      )

      kTest("K77 · a redirect thrown by the handler answers 302 with no body", async () => {
        const response = await document("/k77-away")
        expect(response.status).toBe(302)
        expect(response.headers.get("location")).toBe("/about")
        expect(await response.text()).toBe("")
      })

      kTest(
        "K77 · signal: aborting the document request aborts the signal of its read's handler, which ends its wait",
        async () => {
          const controller = new AbortController()
          const before = (await gate()).k77Marks.length
          const answer = app
            .fetch("/k77-signal?wait=1", { headers: HTML, signal: controller.signal })
            .catch((error: Error) => error)
          const started = performance.now()
          while ((await gate()).k77Marks.length === before && performance.now() - started < 10_000) await Bun.sleep(10)
          controller.abort()
          await answer
          while ((await gate()).k77Marks.length < before + 2 && performance.now() - started < 10_000)
            await Bun.sleep(10)
          expect((await gate()).k77Marks.slice(before)).toEqual(["started", "aborted"])
        },
      )

      const GUARDED_DOCUMENTS: Array<[string, number, string | null]> = [
        ["/k78-list/page", 401, null],
        ["/k78-listgo/page", 302, "/login"],
        ["/k78-route", 302, "/login"],
        ["/k78-route401", 401, null],
        ["/k78-load", 401, null],
        ["/k78-loadgo", 302, "/login"],
      ]

      for (const [path, status, location] of GUARDED_DOCUMENTS) {
        kTest(
          `K78 · ${path} with no cookie answers ${status} before any page HTML, and 200 with a valid one`,
          async () => {
            const refused = await document(path)
            const text = await refused.text()
            expect(refused.status).toBe(status)
            expect(refused.headers.get("location")).toBe(location)
            if (status === 302) expect(text).toBe("")
            else {
              expect(visible(text)).toContain("Conformance error page")
              expect(visible(text)).not.toContain("K78 ")
            }
            const allowed = await document(path, SIGNED_IN)
            expect(allowed.status).toBe(200)
            expect(visible(await allowed.text())).toContain("K78 ")
          },
        )
      }

      kTest("K78 · the path list answers JSON for Accept: application/json", async () => {
        const refused = await document("/k78-list/page", { accept: "application/json" })
        expect(refused.status).toBe(401)
        expect(refused.headers.get("content-type")).toContain("application/json")
        expect(await refused.text()).not.toContain("K78 list page")
      })

      kTest(
        "K78 · the handler's endpoint answers 401 with x-hamur-fn: error and the row is never read; a valid cookie gets the row",
        async () => {
          const before = (await gate()).k78Rows
          const refused = await callGet("k78Row", undefined)
          expect(refused.status).toBe(401)
          expect(refused.headers.get("x-hamur-fn")).toBe("error")
          expect(await refused.text()).not.toContain("k78-secret-row")
          expect((await gate()).k78Rows).toBe(before)
          const allowed = await app.fetch(`/_hamur/fn/${doorId("k78Row")}`, { headers: { cookie: "k78=ok" } })
          expect(allowed.status).toBe(200)
          expect(await allowed.text()).toContain("k78-secret-row")
          expect((await gate()).k78Rows).toBe(before + 1)
        },
      )

      kTest(
        "K79 · no-JS posts: validation 400 with issues and values, a redirect 303, a 5000-byte result, a file, cross-site 403",
        async () => {
          const post = (name: string, body: BodyInit, headers: Record<string, string> = FORM) =>
            app.fetch(`/k79?_fn=${doorId(name)}`, { method: "POST", body, headers, redirect: "manual" })
          const refused = await post("k79Valid", "email=nope")
          const refusedHtml = visible(await refused.text())
          expect(refused.status).toBe(400)
          expect(refusedHtml).toContain("Valid error: 400 nope 1")
          expect(refusedHtml).toContain("Valid: none")
          const valid = await post("k79Valid", "email=a%40b")
          expect(valid.status).toBe(200)
          expect(visible(await valid.text()).replaceAll("&#x40;", "@")).toContain("Valid: Valid a@b")
          const away = await post("k79Go", "")
          expect(away.status).toBe(303)
          expect(away.headers.get("location")).toBe("/about")
          expect(visible(await (await post("k79Big", "")).text())).toContain("Big: 5000")
          const form = new FormData()
          form.append("upload", new File(["hello"], "a.txt"))
          expect(visible(await (await post("k79File", form, { accept: "text/html" })).text())).toContain(
            "File: File a.txt 5",
          )
          expect(
            (await post("k79Big", "", { ...FORM, origin: "https://evil.test", "sec-fetch-site": "cross-site" })).status,
          ).toBe(403)
        },
      )

      kTest(
        "K61 · /dash/broken, whose read throws 500, answers 500 with dash's nav and dash.error in the page's place",
        async () => {
          const response = await document("/dash/broken")
          const html = await response.text()
          expect(response.status).toBe(500)
          const text = decodeText(visible(html))
          expect(text).toContain("K61 dash nav")
          expect(text).toContain("K61 dash boundary 500")
          expect(text).toContain("K61 retry")
          expect(text).not.toContain("K61 broken ok")
          expect(text).not.toContain("Conformance error page")
          expect(text.indexOf("K61 dash nav")).toBeLessThan(text.indexOf("K61 dash boundary 500"))
          expect(payload(html).boundary).toMatchObject({ id: "dash-broken:error", error: { status: 500 } })
        },
      )

      kTest(
        "K61 · /dash/render-broken, whose render throws, answers 500 with dash's nav and dash.error in the page's place",
        async () => {
          const response = await document("/dash/render-broken")
          const text = decodeText(visible(await response.text()))
          expect(response.status).toBe(500)
          expect(text).toContain("K61 dash nav")
          expect(text).toContain("K61 dash boundary 500")
          expect(text).not.toContain("K61 render ok")
          expect(text).not.toContain("Conformance error page")
        },
      )

      kTest(
        "K61 · /shop/7, whose read calls notFound(), answers 404 with the shop page and shop/_not-found in the page's place",
        async () => {
          const response = await document("/shop/7")
          const html = await response.text()
          expect(response.status).toBe(404)
          const text = decodeText(visible(html))
          expect(text).toContain("K61 shop nav")
          expect(text).toContain("K61 shop not found 404")
          expect(text).not.toContain("K61 product")
          expect(text).not.toContain("Conformance error page")
          expect(payload(html).boundary).toMatchObject({ id: "shop-id:not-found", error: { status: 404 } })
        },
      )

      kTest(
        "K61 · a redirect() thrown by the read of /dash/redirects is answered as a 302 to /about, not caught by dash.error",
        async () => {
          const response = await document("/dash/redirects")
          expect(response.status).toBe(302)
          expect(response.headers.get("location")).toBe("/about")
          expect(await response.text()).not.toContain("K61 dash boundary")
        },
      )

      kTest(
        "K61 · a fatal error thrown by the read of /dash/fatal shows the app error page, not dash.error",
        async () => {
          const response = await document("/dash/fatal")
          const html = await response.text()
          expect(response.status).toBe(500)
          const text = decodeText(visible(html))
          expect(text).toContain("Conformance error page")
          expect(text).not.toContain("K61 dash nav")
          expect(text).not.toContain("K61 dash boundary")
          expect(payload(html).error).toMatchObject({ status: 500 })
          expect(payload(html).boundary).toBeUndefined()
        },
      )

      kTest.skipIf(library !== "angular")(
        "K61 · angular: a throw while the level creates /dash/render-broken goes to the level's onError, and dash.error renders in the page's place below dash's nav",
        async () => {
          const response = await document("/dash/render-broken")
          expect(response.status, `${library} /dash/render-broken: status`).toBe(500)
          const text = decodeText(visible(await response.text()))
          const nav = text.indexOf("K61 dash nav")
          const boundary = text.indexOf("K61 dash boundary 500")
          expect(nav, `${library} /dash/render-broken: dash's nav`).toBeGreaterThanOrEqual(0)
          expect(boundary, `${library} /dash/render-broken: dash.error after dash's nav`).toBeGreaterThan(nav)
          expect(text.includes("K61 retry"), `${library} /dash/render-broken: the boundary's K61 retry button`).toBe(
            true,
          )
          expect(text.includes("K61 render ok"), `${library} /dash/render-broken: the page's own h1`).toBe(false)
        },
      )

      kTest(
        "K62 · /settings/print (meta.parents: false) renders without the group layout, and the group's middleware and read do not run",
        async () => {
          for (const headers of [HTML, SIGNED_IN]) {
            const before = (await gate()).k62Loads
            const response = await document("/settings/print", headers)
            expect(response.status).toBe(200)
            const text = decodeText(visible(await response.text()))
            expect(text).toContain("K62 Print")
            expect(text).not.toContain("K62 group layout")
            expect(text).toMatch(/<header[^>]*>Conformance<\/header>[\s\S]*K62 Print/)
            expect((await gate()).k62Loads).toBe(before)
          }
        },
      )

      kTest(
        "K62 · /settings and /profile redirect an anonymous user to /login through the group's middleware and run no read",
        async () => {
          const before = (await gate()).k62Loads
          for (const path of ["/settings", "/profile"]) {
            const refused = await document(path)
            expect(refused.status).toBe(302)
            expect(refused.headers.get("location")).toBe("/login")
            expect(await refused.text()).toBe("")
          }
          expect((await gate()).k62Loads).toBe(before)
        },
      )

      kTest(
        'K62 · /settings renders the group layout around the page, its read runs once per document, and useRoute().groups is ["app"]',
        async () => {
          const before = (await gate()).k62Loads
          const response = await document("/settings", SIGNED_IN)
          const html = await response.text()
          expect(response.status).toBe(200)
          const text = decodeText(visible(html))
          expect(text).toContain("K62 group layout")
          expect(text).toContain(`K62 group data: {"loads":${before + 1}}`)
          expect(text).toContain("K62 Settings")
          expect(text).toContain("K62 groups: app")
          expect((await gate()).k62Loads).toBe(before + 1)
          expect(text.indexOf("K62 group layout")).toBeLessThan(text.indexOf("K62 Settings"))
        },
      )

      kTest(
        "K62 · a (group) folder's _meta.ts middleware redirects an anonymous user from every page below it and leaves other pages alone",
        async () => {
          for (const path of ["/k62-report", "/k62-plain"]) {
            const refused = await document(path)
            expect(refused.status).toBe(302)
            expect(refused.headers.get("location")).toBe("/login")
            expect(await refused.text()).toBe("")
          }
          const open = await document("/k62-nav")
          expect(open.status).toBe(200)
          expect(decodeText(visible(await open.text()))).toContain("K62 nav")
        },
      )

      kTest(
        "K62 · a (group) folder's _meta.ts layout applies to a page below it, and the page's own meta.layout overrides it",
        async () => {
          const report = visible(await (await document("/k62-report", SIGNED_IN)).text())
          expect(report).toMatch(/<header[^>]*>Keep layout<\/header>[\s\S]*K62 Report/)
          const plain = visible(await (await document("/k62-plain", SIGNED_IN)).text())
          expect(plain).toContain("K62 Plain")
          expect(plain).not.toContain("<header")
        },
      )

      kTest(
        "K63 · /items/12 renders items/[id=integer] and /items/abc falls through to items/[slug]; a value the matcher refuses never takes the integer page",
        async () => {
          const integer = decodeText(visible(await app.html("/items/12")))
          expect(integer).toContain("K63 integer item")
          expect(integer).toContain("K63 id: 12")
          expect(integer).not.toContain("K63 slug item")
          for (const value of ["abc", "12abc", "1.5"]) {
            const slug = decodeText(visible(await app.html(`/items/${value}`)))
            expect(slug).toContain("K63 slug item")
            expect(slug).toContain(`K63 slug: ${value}`)
            expect(slug).not.toContain("K63 integer item")
          }
        },
      )

      kTest(
        "K63 · /handbook and /tr/handbook are the one page [[lang]]/handbook, whose named links give both URLs; /tr/handbook/x is not",
        async () => {
          for (const [path, language] of [
            ["/handbook", "none"],
            ["/tr/handbook", "tr"],
          ] as const) {
            const html = await app.html(path)
            expect(decodeText(visible(html))).toContain(`Language: ${language}`)
            expect(anchor(html, "Handbook plain")).toContain('href="/handbook"')
            expect(anchor(html, "Handbook tr")).toContain('href="/tr/handbook"')
          }
          expect((await app.fetch("/tr/handbook/x", { headers: { accept: "text/html" } })).status).toBe(404)
        },
      )

      kTest(
        "K63 · meta.validate and meta.params: a refused param answers 404 with the error page and never reaches the page; a coerced one reaches useRoute().params as a number",
        async () => {
          expect(visible(await app.html("/k63-validate/12"))).toContain("K63 validated id: 12")
          expect(visible(await app.html("/k63-params/12"))).toContain("K63 typed id: number 12")
          for (const path of ["/k63-validate/abc", "/k63-params/abc"]) {
            const response = await app.fetch(path, { headers: { accept: "text/html" } })
            expect(response.status).toBe(404)
            const html = await response.text()
            expect(rootContent(html)).toContain("Conformance error page")
            expect(rootContent(html)).not.toContain("K63 validated id")
            expect(rootContent(html)).not.toContain("K63 typed id")
            expect(payload(html).error).toMatchObject({ status: 404 })
            expect(payload(html).error.data).toBeUndefined()
          }
        },
      )

      kTest(
        "K80 · /k80 renders what its handler took from the context its middleware set; the value itself never reaches the payload",
        async () => {
          const html = await app.html("/k80")
          expect(decodeText(visible(html))).toContain("K80 user: ada · hi ada · set on server")
          expect(payload(html).reads.k80).toEqual({ k80: { user: "ada", greeting: "hi ada", side: "server" } })
          expect(html).not.toContain("k80-secret-token")
        },
      )

      kTest(
        "K81 · /k81 shows the rename button its update decision allows in the server HTML, in a response no cache keeps",
        async () => {
          const response = await app.fetch("/k81", { headers: { accept: "text/html" } })
          expect(response.status).toBe(200)
          expect(response.headers.get("cache-control")).toBe("private, no-store")
          const html = await response.text()
          expect(visible(html)).toMatch(/<button[^>]*>K81 Rename<\/button>/)
          expect(visible(html)).toContain("K81 note: K81 note")
        },
      )

      kTest(
        "K94 · /static (meta.scripts: false) and /legal (rule scripts: false) carry no import map, entry, payload or modulepreload, and /about keeps them",
        async () => {
          for (const [path, text] of [
            ["/static", "Static page"],
            ["/legal", "Legal page"],
          ] as const) {
            const html = await app.html(path)
            expect(html, path).toContain(text)
            expect(html, path).not.toContain('<script type="module"')
            expect(html, path).not.toContain('type="importmap"')
            expect(html, path).not.toContain("__hamur_payload")
            expect(html, path).not.toContain('rel="modulepreload"')
            expect(html, path).not.toContain("<script")
          }
          const about = await app.html("/about")
          expect(about).toContain('<script type="module"')
          expect(about).toContain('type="importmap"')
          expect(about).toContain("__hamur_payload")
        },
      )

      kTest(
        "K95 · /posts gives page 1 from the search schema's default, and a coerced page reaches useRoute().search as a number",
        async () => {
          expect(visible(await app.html("/posts"))).toContain("Page: number 1")
          expect(visible(await app.html("/posts?page=3&other=x"))).toContain("Page: number 3")
        },
      )

      kTest("K95 · /posts?page=abc answers 400 with the app's error page and 'Invalid search params'", async () => {
        const response = await app.fetch("/posts?page=abc", { headers: { accept: "text/html" } })
        expect(response.status).toBe(400)
        const html = await response.text()
        expect(rootContent(html)).toContain("Conformance error page")
        expect(payload(html).error).toMatchObject({ status: 400, message: "Invalid search params" })
      })

      kTest(
        "K58 · /request shows the request's host and accept-language in the server HTML, and the language reaches the payload as state, not as headers",
        async () => {
          const response = await app.fetch("/request", {
            headers: {
              accept: "text/html",
              "accept-language": "tr-TR",
              cookie: "sid=c320secret",
              authorization: "Bearer c320token",
            },
          })
          const html = await response.text()
          expect(visible(html)).toMatch(/Host: (localhost|127\.0\.0\.1)(:\d+)?</)
          expect(visible(html)).toContain("Language: tr-TR")
          expect(payload(html).state).toMatchObject({ "request-language": "tr-TR" })
          expect(Object.keys(payload(html))).not.toContain("event")
          for (const secret of ["c320secret", "c320token"]) expect(html).not.toContain(secret)
        },
      )

      kTest("K58 · a catch-all page that calls setResponseStatus(404) answers 404 with its own markup", async () => {
        const response = await app.fetch("/gone/anything/at/all", { headers: { accept: "text/html" } })
        expect(response.status).toBe(404)
        const html = await response.text()
        expect(visible(html)).toContain("Gone")
        expect(visible(html)).not.toContain("Conformance error page")
        expect(payload(html).error).toBeUndefined()
      })

      kTest(
        'K58 · useResponseHeader("x-a") set to "1" answers x-a: 1, and a Set-Cookie set from the component reaches the response',
        async () => {
          const response = await app.fetch("/response", { headers: { accept: "text/html" } })
          expect(response.status).toBe(200)
          expect(response.headers.get("x-a")).toBe("1")
          expect(response.headers.getSetCookie()).toEqual(["c321=1; Path=/"])
          expect(visible(await response.text())).toContain("Response")
        },
      )

      kTest(
        "K59 · /k59/child shows the user of the layout's read, and its value sits under layout:k59 in the payload, not in a page's entry",
        async () => {
          const html = await app.html("/k59/child")
          expect(visible(html)).toContain("K59 user: ada")
          expect(visible(html)).toMatch(/K59 layout runs: \d+/)
          const { reads } = payload(html)
          expect(Object.keys(reads["layout:k59"])).toEqual(["k59Layout"])
          expect(reads["layout:k59"].k59Layout).toMatchObject({ user: "ada" })
          expect(reads["k59"]).toEqual({ k59: { runs: expect.any(Number) } })
          expect(reads["k59-child"]).toEqual({ k59Child: { runs: expect.any(Number) } })
        },
      )

      kTest(
        "K59 · the layout of /k59 and /k59/child shows the reads of both pages, the child's only on /k59/child",
        async () => {
          const parent = visible(await app.html("/k59"))
          expect(parent).toMatch(/K59 a runs: \d+/)
          expect(parent).toContain("K59 b runs: none")
          const child = visible(await app.html("/k59/child"))
          expect(child).toMatch(/K59 a runs: \d+/)
          expect(child).toMatch(/K59 b runs: \d+/)
        },
      )

      kTest(
        "K50 · route.matched is { name, path, meta } in the server HTML, with no server path or loader",
        async () => {
          const cases = [
            { path: "/app-info", matched: [{ name: "app-info", path: "/app-info", meta: {} }] },
            {
              path: "/nested/child",
              matched: [
                { name: "nested", path: "/nested", meta: {} },
                { name: "nested-child", path: "/nested/child", meta: {} },
              ],
            },
          ]
          for (const { path, matched } of cases) {
            const html = await app.html(path)
            expect(visible(html)).toContain(
              `Matched: ${matched.map((match) => `${match.name}:${match.path}`).join(",")}`,
            )
            expect(JSON.parse(decodeText(visible(html).match(/<pre[^>]*>([\s\S]*?)<\/pre>/)![1]!))).toEqual(matched)
            expect(html).not.toContain("/home")
            expect(html).not.toContain("app/pages")
            expect(html).not.toContain('"loader"')
          }
        },
      )

      kTest('K50 · a page with meta.middleware "auth" redirects to /login through the auth middleware', async () => {
        const response = await app.fetch("/guarded", { redirect: "manual" })
        expect(response.status).toBe(302)
        expect(response.headers.get("location")).toBe("/login")
      })

      kTest.skipIf(!hasPage(library, "async"))(
        "K15 · /async has the useFetch data in markup and in payload.data.$async",
        async () => {
          const html = await app.html("/async")
          expect(visible(html)).toContain("Async: from-api")
          expect(Object.values(payload(html).data.$async)).toEqual([{ data: { value: "from-api" } }])
          expect(payload(html).data.$deferred).toBeUndefined()
        },
      )

      kTest(
        "K38 · /lazy waits for its lazy useFetch on the server: the data in markup and in payload.data.$async",
        async () => {
          const html = await app.html("/lazy")
          expect(visible(html)).toContain("Lazy: success slow")
          expect(Object.values(payload(html).data.$async)).toEqual([{ data: { v: "slow" } }])
        },
      )

      kTest.skipIf(!hasPage(library, "created"))(
        "K96 · /created sends the x-k header and the /api base of its createUseFetch defaults, and the data is in markup and payload",
        async () => {
          const html = await app.html("/created")
          expect(visible(html)).toContain("Created: 1 pending=false")
          expect(Object.keys(payload(html).data.$async)).toEqual([
            '$fetch:GET:/xk:{"baseURL":"/api","headers":[["x-k","1"]]}',
          ])
        },
      )

      kTest.skipIf(!hasPage(library, "lazy-fetch"))(
        "K96 · /lazy-fetch waits for useLazyFetch on the server, as for lazy: true, and pending is false",
        async () => {
          const html = await app.html("/lazy-fetch")
          expect(visible(html)).toContain("Lazy fetch: success pending=false slow")
          expect(Object.values(payload(html).data.$async)).toEqual([{ data: { v: "slow" } }])
        },
      )

      kTest.skipIf(!hasPage(library, "pending"))(
        "K96 · /pending renders a settled entry success and a server: false entry idle, neither pending",
        async () => {
          const html = await app.html("/pending")
          expect(visible(html)).toContain("Slow: success pending=false")
          expect(visible(html)).toContain("Fail: idle pending=false")
          expect(payload(html).data.$deferred).toBe(true)
        },
      )

      kTest.skipIf(!hasPage(library, "matches"))(
        "K97 · a layout shows the data of the whole chain with useMatches(), and null for a child that is not matched",
        async () => {
          const child = decodeText(visible(await app.html("/matches/child")))
          expect(child).toContain("Titles: Parent title|Child title")
          expect(child).toMatch(/Parent loads: \d+/)
          expect(child).toContain('Child data: {"title":"Child title"}')
          const parent = decodeText(visible(await app.html("/matches")))
          expect(parent).toContain("Titles: Parent title")
          expect(parent).not.toContain("Child title")
          expect(parent).toContain("Child data: null")
        },
      )

      kTest.skipIf(!hasPage(library, "route-status"))(
        "K98 · /route-status shows status 200, no error and the render mode of the preset: ssr when served live, prerendered when the build wrote it",
        async () => {
          const html = await app.html("/route-status")
          expect(visible(html)).toContain(
            `Route status: 200 mode: ${selected === "static" ? "prerendered" : "ssr"} error: none`,
          )
          expect(payload(html).prerendered).toBe(selected === "static" ? true : undefined)
        },
      )

      kTest.skipIf(!hasPage(library, "route-status"))(
        "K98 · /missing is a 404 whose error page reads useRoute().status 404 and the error's status, prerendered on the static preset (404.html)",
        async () => {
          const response = await app.fetch("/missing", { headers: { accept: "text/html" } })
          expect(response.status).toBe(404)
          expect(visible(await response.text())).toContain(
            `Route status: 404 mode: ${selected === "static" ? "prerendered" : "ssr"} error: 404`,
          )
        },
      )

      kTest.skipIf(!hasPage(library, "route-status"))(
        "K98 · /boom shows the 418 of its read as useRoute().status",
        async () => {
          const response = await app.fetch("/boom", { headers: { accept: "text/html" } })
          expect(response.status).toBe(418)
          expect(visible(await response.text())).toContain("Route status: 418 mode: ssr error: 418")
        },
      )

      kTest.skipIf(!hasPage(library, "route-status-loader"))(
        "K98 · /route-status-loader answers the status the handler of its read set, in the document and the payload",
        async () => {
          const response = await app.fetch("/route-status-loader", { headers: { accept: "text/html" } })
          expect(response.status).toBe(203)
          const html = await response.text()
          expect(visible(html)).toContain("Route status: 203 mode: ssr error: none")
          expect(payload(html).status).toBe(203)
        },
      )

      kTest("K39 · /client-only renders its server: false useFetch idle, with no payload entry", async () => {
        const html = await app.html("/client-only")
        expect(visible(html)).toContain("ClientOnly: idle none")
        expect(Object.keys(payload(html).data?.$async ?? {}).filter((key) => key.includes("/api/n"))).toEqual([])
        expect(payload(html).data.$deferred).toBe(true)
      })

      kTest.skipIf(!hasPage(library, "client-parts"))(
        "K99 · /client-parts answers the fallbacks; html also carries the ClientOnly children in a template, qwik in a hidden <q:template>, the others never write them",
        async () => {
          const html = await app.html("/client-parts")
          expect(visible(html)).toContain("client-fallback")
          expect(visible(html)).toContain("dev-fallback")
          if (library === "html")
            expect(html).toContain("<template data-hamur-client><p>client-children</p></template>")
          else if (library === "qwik")
            expect(html).toMatch(/<q:template\b[^>]*\bhidden\b[^>]*>\s*<p\b[^>]*>client-children<\/p>\s*<\/q:template>/)
          else expect(html).not.toContain("client-children")
          expect(html).not.toContain("DEVONLY_MARKER_C610")
        },
      )

      kTest.skipIf(!hasPage(library, "hydrated"))(
        "K100 · /hydrated answers its button disabled, as useHydrated() is false on the server",
        async () => {
          const html = await app.html("/hydrated")
          expect(visible(html)).toContain("Hydrated")
          expect(visible(html)).toMatch(/<button\b[^>]*\bdisabled\b[^>]*>\s*Ready\s*<\/button>/)
        },
      )

      kTest.skipIf(!hasPage(library, "ids"))(
        "K101 · /ids pairs each label's for with its input's id, and two calls give two ids",
        async () => {
          const html = visible(await app.html("/ids"))
          const labels = [...html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map((match) => match[1]!)
          const inputs = [...html.matchAll(/<input\b[^>]*\bid="([^"]+)"/g)].map((match) => match[1]!)
          expect(labels).toHaveLength(2)
          expect(inputs).toEqual(labels)
          expect(new Set(labels).size).toBe(2)
          if (library === "html" || library === "svelte") for (const id of labels) expect(id).toMatch(/^s-/)
        },
      )

      kTest.skipIf(!hasPage(library, "client-parts"))(
        "K99 · a production build holds no marker of a DevOnly's children, in .output/public or .output/server",
        async () => {
          const files = (readdirSync(join(app.root, ".output"), { recursive: true }) as string[]).filter((file) =>
            /\.(?:[cm]?js|css|html|json)$/.test(file),
          )
          expect(files.length).toBeGreaterThan(0)
          for (const file of files) {
            if (readFileSync(join(app.root, ".output", file), "utf8").includes("DEVONLY_MARKER_C610"))
              throw new Error(`conformance-${library}: ${file} holds the children of a DevOnly`)
          }
        },
      )

      kTest.skipIf(!hasPage(library, "prehydrate"))(
        "K102 · /prehydrate writes the function innerHTML in <head> before the entry and the onPrehydrate script right after its element, both with the request's nonce",
        async () => {
          const html = await app.html("/prehydrate")
          const nonce = html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)![1]!.replace(/[+/=]/g, "\\$&")
          const head = html.slice(0, html.indexOf("</head>"))
          expect(head).toMatch(
            new RegExp(`<script nonce="${nonce}" data-hamur-head="s">\\([^<]*c612Head[^<]*\\)\\(\\)</script>`),
          )
          expect(html.indexOf("c612Head")).toBeLessThan(html.indexOf('<script type="module"'))
          expect(html).toMatch(/<html[^>]* class="c612-light"/)
          const id = html.match(/<section[^>]* data-hamur-p="(p\d+)"/)![1]!
          const after = html.slice(html.indexOf(`data-hamur-p="${id}"`))
          const [, script] = after.match(
            new RegExp(`^[^>]*>(?:(?!</section>)[\\s\\S])*</section><script nonce="${nonce}">([^<]*)</script>`),
          )!
          expect(script).toStartWith(`(function(e){e.removeAttribute("data-hamur-p");document.currentScript.remove();(`)
          expect(script).toContain("c612")
          expect(script).toEndWith(`(document.querySelector("[data-hamur-p=${id}]"))`)
        },
      )

      kTest.skipIf(!hasPage(library, "client-fallback") || library === "html")(
        "K103 · /client-fallback answers 200 with the fallback in the HTML, lists the boundary in payload.clientFallback and runs the error hook with handled: true",
        async () => {
          const response = await app.fetch("/client-fallback", { headers: { accept: "text/html" } })
          expect(response.status).toBe(200)
          const html = await response.text()
          expect(visible(html)).toContain("Client fallback")
          expect(visible(html)).toContain("ssr-fallback")
          expect(html).not.toContain("client-content")
          expect(payload(html).clientFallback).toHaveLength(1)
          expect(payload(html).boundary).toBeUndefined()
          const errors = await app.json<Array<{ message: string; handled: boolean; phase: string }>>("/api/c611-errors")
          expect(errors).toContainEqual({ message: "SSR_ONLY_C611", handled: true, phase: "render" })
        },
      )

      kTest.skipIf(!hasPage(library, "lazy-hydration"))(
        "K104 · /lazy-hydration holds each lazy component's server markup inside <hamur-hydrate> with its trigger",
        async () => {
          const html = visible(await app.html("/lazy-hydration"))
          const part = (on: string) =>
            html.match(new RegExp(`<hamur-hydrate(?=[^>]*\\son="${on}")[^>]*>([\\s\\S]*?)</hamur-hydrate>`))?.[1]
          expect(html).toContain("hydrated-calls: 0")
          expect(html).toMatch(/<hamur-hydrate[^>]*\son="interaction"/)
          expect(part("interaction")).toContain("lazy-count: 2")
          expect(part("never")).toContain("never-hydrated")
          expect(html).not.toContain('style="display:contents"')
        },
      )

      kTest.skipIf(library !== "angular")(
        "K104 · angular: /lazy-hydration renders each @defer (hydrate …) block's markup with its ngh anchor, and hydrates nothing on the server",
        async () => {
          const html = await app.html("/lazy-hydration")
          const text = stripped(html)
          expect(text.includes("hydrated-calls: 0"), `${library} /lazy-hydration: "hydrated-calls: 0"`).toBe(true)
          expect(
            text.includes("lazy-count: 2"),
            `${library} /lazy-hydration: the counter's markup "lazy-count: 2"`,
          ).toBe(true)
          expect(text.includes("never-hydrated"), `${library} /lazy-hydration: the never component's markup`).toBe(true)
          expect(html, `${library} /lazy-hydration: the anchor comment of a deferred block`).toMatch(/<!--ngh=\w+-->/)
          expect(html, `${library} /lazy-hydration: the deferred blocks' data in Angular's state`).toContain(
            "__nghDeferData__",
          )
          expect(html.includes("<hamur-hydrate"), `${library} /lazy-hydration: a <hamur-hydrate> element`).toBe(false)
        },
      )

      kTest.skipIf(!hasPage(library, "lazy-data-never") || !hasPage(library, "lazy-data-visible"))(
        "K105 · /lazy-data-never leaves the async data of its never-hydrated component out of the payload, /lazy-data-visible keeps it",
        async () => {
          const asyncKeys = (html: string) => Object.keys(payload(html).data?.$async ?? {})
          const never = await app.html("/lazy-data-never")
          expect(visible(never)).toContain("lazy-data: big-payload")
          expect(asyncKeys(never).filter((key) => key.includes("/api/big"))).toEqual([])
          const shown = await app.html("/lazy-data-visible")
          expect(visible(shown)).toContain("lazy-data: big-payload")
          expect(asyncKeys(shown).filter((key) => key.includes("/api/big"))).toHaveLength(1)
        },
      )

      kTest.skipIf(!hasPage(library, "teleport"))(
        "K55 · /teleport writes the teleported element into #teleports right after the app root, /teleport-body just before </body>",
        async () => {
          const html = await app.html("/teleport")
          expect(html).toMatch(
            /<\/div><div id="teleports">(?:(?!<\/div><script).)*<p id="m">x<\/p>(?:(?!<\/div><script).)*<\/div><script/s,
          )
          expect(html.split('<div id="teleports">')[0]).not.toContain('id="m"')
          expect(html.indexOf('<p id="m">x</p>')).toBeLessThan(html.indexOf("__hamur_payload"))
          expect(html).not.toContain('id="b"')
          const body = await app.html("/teleport-body")
          expect(body).not.toContain('id="teleports"')
          expect(visible(body)).not.toContain('id="b"')
          expect(body.indexOf('<p id="b">y</p>')).toBeGreaterThan(body.lastIndexOf("</script>"))
          expect(body).toMatch(/<p id="b">y<\/p>[^<]*(?:<!--[^>]*-->|<\/div>)*<\/body><\/html>$/)
        },
      )

      kTest.skipIf(!hasPage(library, "portal"))(
        "K55 · /portal renders a ClientOnly-wrapped portal on the client only: its element is nowhere in the server HTML",
        async () => {
          const html = await app.html("/portal")
          expect(visible(html)).toContain("Portal")
          expect(html).not.toContain("portaled")
          expect(html).not.toContain('id="teleports"')
        },
      )

      kTest.skipIf(library !== "angular")(
        "K55 · angular: /portal's @defer (on immediate) block renders its placeholder on the server, so neither the portaled node nor #teleports is in the HTML",
        async () => {
          const html = await app.html("/portal")
          expect(stripped(html), `${library} /portal: the h1 "Portal"`).toMatch(/<h1[^>]*>Portal<\/h1>/)
          expect(html.includes("portaled"), `${library} /portal: the portaled node in the server HTML`).toBe(false)
          expect(html.includes('id="teleports"'), `${library} /portal: a #teleports element`).toBe(false)
        },
      )

      kTest("K40 · /reader shows its useFetch data inside the toggled block", async () => {
        const html = visible(await app.html("/reader"))
        expect(html).toContain("Toggle")
        expect(html).toContain("Reader: 42")
      })

      kTest(
        "K41 · /head-data renders the title and description from its useFetch data in the server head",
        async () => {
          const head = (await app.html("/head-data")).split("</head>")[0]!
          expect(head).toContain("<title>Data 42 · Conformance</title>")
          expect(head).toMatch(
            /<meta [^>]*name="description"[^>]*content="seo-42"|<meta [^>]*content="seo-42"[^>]*name="description"/,
          )
        },
      )

      kTest(
        "K43 · /await-page waits for its page before it answers: 200 with Await ok in the server HTML",
        async () => {
          const response = await app.fetch("/await-page")
          expect(response.status).toBe(200)
          expect(visible(await response.text())).toMatch(/<h1\b[^>]*>Await ok<\/h1>/)
        },
      )

      kTest(
        "K47 · /lay-throw answers 200 with the layout's header and its ErrorBoundary fallback for the page that throws",
        async () => {
          const response = await app.fetch("/lay-throw")
          expect(response.status).toBe(200)
          const html = visible(await response.text())
          expect(html).toMatch(/<header[^>]*>Keep layout<\/header>/)
          expect(html).toContain("Layout caught: lay kaboom")
        },
      )

      kTest.skipIf(library !== "angular")(
        "K47 · angular: keep's @boundary catches the page's throw at its construction and its @error block answers in the page's place",
        async () => {
          const response = await app.fetch("/lay-throw", { headers: { accept: "text/html" } })
          expect(response.status, `${library} /lay-throw: status`).toBe(200)
          const html = visible(await response.text())
          expect(html, `${library} /lay-throw: <header>Keep layout</header>`).toMatch(
            /<header[^>]*>Keep layout<\/header>/,
          )
          const text = decodeText(html)
          const header = text.indexOf("Keep layout")
          const caught = text.indexOf("Layout caught: lay kaboom")
          expect(header, `${library} /lay-throw: the layout's header "Keep layout"`).toBeGreaterThanOrEqual(0)
          expect(caught, `${library} /lay-throw: the @error block after the header`).toBeGreaterThan(header)
          expect(text.includes("Lay throw"), `${library} /lay-throw: the page's own h1 "Lay throw"`).toBe(false)
          expect(text.includes("Conformance error page"), `${library} /lay-throw: the app error page in the body`).toBe(
            false,
          )
        },
      )

      kTest.skipIf(library !== "qwik")(
        "K47 · qwik: keep's ErrorBoundary is Qwik's Catch, which catches the page's throw before the first byte, so /lay-throw answers 500 with the layout's header and the fallback",
        async () => {
          const response = await app.fetch("/lay-throw", { headers: { accept: "text/html" } })
          expect(response.status, `${library} /lay-throw: status`).toBe(500)
          const html = visible(await response.text())
          expect(html).toMatch(/<header[^>]*>Keep layout<\/header>/)
          expect(html).toContain("Layout caught: lay kaboom")
          expect(html.includes("Conformance error page"), `${library} /lay-throw: the app error page`).toBe(false)
        },
      )

      kTest.skipIf(!hasPage(library, "boundary"))(
        "K16 ·/boundary renders the ErrorBoundary fallback for a child that throws",
        async () => {
          const response = await app.fetch("/boundary")
          expect(response.status).toBe(200)
          const html = visible(await response.text())
          expect(html).toContain("Boundary")
          expect(html).toContain("Caught: Internal Server Error")
          expect(html).not.toContain("kaboom")
          expect(html).not.toContain("Thrower")
        },
      )

      kTest.skipIf(library !== "qwik")(
        "K16 · qwik: /boundary's ErrorBoundary is Qwik's Catch, which catches before the first byte, so the answer is 500 with the masked fallback",
        async () => {
          const response = await app.fetch("/boundary", { headers: { accept: "text/html" } })
          expect(response.status).toBe(500)
          const html = visible(await response.text())
          expect(html).toMatch(/<h1\b[^>]*>Boundary<\/h1>/)
          expect(html).toContain("Caught: Internal Server Error")
          expect(html).not.toContain("kaboom")
          expect(html).not.toContain("Conformance error page")
        },
      )

      kTest.skipIf(!hasPage(library, "async-error"))(
        "K35 · the production server HTML and the payload show the masked useAsyncData and boundary errors",
        async () => {
          const response = await app.fetch("/async-error")
          expect(response.status).toBe(200)
          const document = await response.text()
          expect(visible(document)).toContain("Error: Internal Server Error (500)")
          expect(parse(JSON.stringify(payload(document).data.$async.k35.error))).toMatchObject({
            status: 500,
            message: "Internal Server Error",
          })
          expect(document).not.toContain("k35-secret")
          for (const path of ["/boundary", "/head-boundary"]) {
            if (!hasPage(library, path.slice(1))) continue
            const html = await app.html(path)
            expect(visible(html)).toContain("Caught: Internal Server Error")
            expect(html).not.toContain("kaboom")
            expect(html).not.toContain("sourceURL")
          }
        },
      )

      kTest("K36 · a throw while a component sets up answers the error page with its status", async () => {
        const cases: Array<[string, number, string]> = [
          ["/setup-throw", 418, "418 setup teapot"],
          ["/setup-boom", 500, "500 Internal Server Error"],
          ["/setup-await", 418, "418 setup teapot"],
          ["/setup-child", 404, "404 setup missing"],
          ["/setup-layout", 418, "418 layout teapot"],
        ]
        for (const [path, status, text] of cases) {
          if (path === "/setup-await" && library !== "vue") continue
          const response = await app.fetch(path, { headers: { accept: "text/html" } })
          expect(response.status).toBe(status)
          const document = await response.text()
          expect(visible(document)).toContain("Conformance error page")
          expect(visible(document)).toContain(text)
          expect(payload(document).error.status).toBe(status)
          expect(document).not.toContain("setup secret")
        }
      })

      kTest("K37 · /cookie-ssr forwards the set-cookie of its in-process useFetch to the page answer", async () => {
        const response = await app.fetch("/cookie-ssr", { headers: { accept: "text/html" } })
        expect(response.status).toBe(200)
        const lines = response.headers.getSetCookie().filter((line) => line.startsWith("k37="))
        expect(lines).toHaveLength(1)
        expect(lines[0]).toStartWith("k37=v1")
        const document = await response.text()
        expect(visible(document)).toContain("OK: true")
        expect(Object.values(payload(document).data.$async)).toEqual([{ data: { ok: true } }])
      })

      kTest.skipIf(!hasPage(library, "resource-error"))(
        "K35 · a resource that rejects after the shell reaches the HTML only as the masked error (solid)",
        async () => {
          const document = await app.html("/resource-error")
          // a foreign status is kept, with its status text as the message
          expect(document).toContain('new Error("Service Unavailable"),{name:"HamurError",status:503,data:void 0')
          for (const secret of ["k35-late-secret", "k35-table", "k35-cause", "K35_CODE", "/tmp/", "/home/"])
            expect(document).not.toContain(secret)
        },
      )

      kTest.skipIf(!pageSetsMarker(library, "async"))(
        "K17 · /async puts an unkeyed useHead entry in the head once",
        async () => {
          const head = (await app.html("/async")).split("</head>")[0]!
          expect(head.split("window.marker=1")).toHaveLength(2)
        },
      )

      kTest.skipIf(!hasPage(library, "head"))("K18 · a layout's title and description lose to the page's", async () => {
        const head = (await app.html("/head")).split("</head>")[0]!
        expect(head).toContain("<title>Head · Conformance</title>")
        expect(head).toContain("Conformance head")
        expect(head).not.toContain("Layout")
        expect(head).not.toContain("Conformance layout")
      })

      const BOT = { accept: "text/html", "user-agent": "facebookexternalhit/1.1" }
      /** The content-length of a body and the byte length of the body as sent; a compressed one is fetched again undecoded. */
      const sentLength = async (path: string, headers: Record<string, string>, response: Response, html: string) => {
        if (!response.headers.has("content-encoding"))
          return {
            header: response.headers.get("content-length"),
            bytes: String(new TextEncoder().encode(html).length),
          }
        const raw = await app.fetch(path, { headers, decompress: false } as RequestInit)
        return { header: raw.headers.get("content-length"), bytes: String((await raw.arrayBuffer()).byteLength) }
      }
      const chunksInTime = library !== "svelte" && library !== "html"
      const nonceOf = (html: string) => html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)?.[1]
      const deferredReads = (html: string) =>
        JSON.parse(/<script[^>]*id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/.exec(html)![1]!).reads.deferred as {
          deferred: { fast: number }
          slow: unknown
        }
      const headMeta = (html: string, name: string, content: string) => {
        const head = html.slice(0, html.indexOf("</head>"))
        return new RegExp(
          `<meta [^>]*name="${name}"[^>]*content="${content}"|<meta [^>]*content="${content}"[^>]*name="${name}"`,
        ).test(head)
      }

      kTest.skipIf(!chunksInTime)(
        "K67 · (1) /stream sends the <head> and the shell before the child resolves",
        async () => {
          const hold = crypto.randomUUID()
          const response = await app.fetch(`/stream?hold=${hold}`, { headers: HTML })
          expect(response.status, `${library} /stream: status`).toBe(200)
          expect(
            response.headers.get("content-length"),
            `${library} /stream: content-length of a streamed answer`,
          ).toBeNull()
          const reader = response.body!.getReader()
          const decoder = new TextDecoder()
          let html = ""
          let ended = false
          const readUntil = async (text?: string) => {
            while (!ended && (text === undefined || !html.includes(text))) {
              const chunk = await reader.read()
              ended = chunk.done
              html += decoder.decode(chunk.value, { stream: !ended })
            }
          }
          await readUntil("K67 stream")
          expect(html, `${library} /stream: the h1 "K67 stream"`).toContain("K67 stream")
          expect(html, `${library} /stream: the <head>, sent with or before the h1`).toContain("</head>")
          expect(html, `${library} /stream: no child while it is held`).not.toContain("K67 child")
          // The held child reads "K67 child ready" only if this request, sent once the shell is here, came before it gave up.
          await (await app.fetch(`/stream?release=${hold}`, { headers: HTML })).text()
          await readUntil()
          expect(html, `${library} /stream: the child, released once the shell arrived`).toContain("K67 child ready")
        },
      )

      kTest.skipIf(chunksInTime)(
        "K67 · (1) /stream is a streamed document with no content-length that ends with the child in it",
        async () => {
          const response = await app.fetch("/stream", { headers: HTML })
          expect(response.status, `${library} /stream: status`).toBe(200)
          expect(
            response.headers.get("content-length"),
            `${library} /stream: content-length of a streamed answer`,
          ).toBeNull()
          const html = (await timedChunks(response)).map((chunk) => chunk.text).join("")
          expect(html, `${library} /stream: the document, read to its end, holds "K67 child ready"`).toContain(
            "K67 child ready",
          )
          expect(html.includes("</html>"), `${library} /stream: the document, read to its end, holds </html>`).toBe(
            true,
          )
        },
      )

      kTest.skipIf(library !== "angular")(
        "K67 · (1) angular: renderApplication returns one string, so /stream answers the complete page: the child and its head tag, no fallback",
        async () => {
          const response = await app.fetch("/stream", { headers: HTML })
          expect(response.status, `${library} /stream: status`).toBe(200)
          const html = (await timedChunks(response)).map((chunk) => chunk.text).join("")
          const text = stripped(html)
          expect(text.includes("K67 stream"), `${library} /stream: the body holds the h1 "K67 stream"`).toBe(true)
          expect(text.includes("K67 child ready"), `${library} /stream: the body holds "K67 child ready"`).toBe(true)
          expect(text.includes("K67 pending"), `${library} /stream: the body holds the fallback "K67 pending"`).toBe(
            false,
          )
          expect(
            headMeta(html, "k67-child", "set"),
            `${library} /stream: <meta name="k67-child" content="set"> inside <head>`,
          ).toBe(true)
          expect(html.includes("</html>"), `${library} /stream: the body holds </html>`).toBe(true)
        },
      )

      kTest(
        "K67 · (2) /stream for a facebookexternalhit user agent is one buffered body, the child within 150 ms of the first chunk, and the head tag the child set inside <head>",
        async () => {
          const response = await app.fetch("/stream", { headers: BOT })
          expect(response.status, `${library} /stream as a bot: status`).toBe(200)
          const chunks = await timedChunks(response)
          const html = chunks.map((chunk) => chunk.text).join("")
          const childAt = arrivalOf(chunks, "K67 child ready")
          expect(childAt, `${library} /stream as a bot: the body holds "K67 child ready"`).toBeDefined()
          expect(
            childAt!,
            `${library} /stream as a bot: ms between the first chunk and the chunk holding "K67 child ready"`,
          ).toBeLessThan(150)
          const sent = await sentLength("/stream", BOT, response, html)
          if (sent.header !== null) expect(sent.header, `${library} /stream as a bot: content-length`).toBe(sent.bytes)
          const text = stripped(html)
          expect(
            text.includes("K67 child ready"),
            `${library} /stream as a bot: the body holds "K67 child ready"`,
          ).toBe(true)
          expect(
            text.includes("K67 pending"),
            `${library} /stream as a bot: the body holds the fallback "K67 pending"`,
          ).toBe(false)
          expect(
            headMeta(html, "k67-child", "set"),
            `${library} /stream as a bot: <meta name="k67-child" content="set"> inside <head>`,
          ).toBe(true)
        },
      )

      kTest("K67 · (3) HEAD /stream answers the headers with no body", async () => {
        const response = await app.fetch("/stream", { method: "HEAD", headers: HTML })
        expect(response.status, `${library} HEAD /stream: status`).toBe(200)
        expect(response.headers.get("content-type"), `${library} HEAD /stream: content-type`).toContain("text/html")
        expect(await response.text(), `${library} HEAD /stream: body`).toBe("")
      })

      kTest(
        "K67 · (4) /stream-off, whose routeRules entry says stream: false, is one buffered body with the child within 150 ms of the first chunk",
        async () => {
          const response = await app.fetch("/stream-off", { headers: HTML })
          expect(response.status, `${library} /stream-off: status`).toBe(200)
          const chunks = await timedChunks(response)
          const html = chunks.map((chunk) => chunk.text).join("")
          const childAt = arrivalOf(chunks, "K67 child ready")
          expect(childAt, `${library} /stream-off: the body holds "K67 child ready"`).toBeDefined()
          expect(
            childAt!,
            `${library} /stream-off: ms between the first chunk and the chunk holding "K67 child ready"`,
          ).toBeLessThan(150)
          const sent = await sentLength("/stream-off", HTML, response, html)
          if (sent.header !== null) expect(sent.header, `${library} /stream-off: content-length`).toBe(sent.bytes)
          const text = stripped(html)
          expect(text.includes("K67 child ready"), `${library} /stream-off: the body holds "K67 child ready"`).toBe(
            true,
          )
          expect(
            text.includes("K67 pending"),
            `${library} /stream-off: the body holds the fallback "K67 pending"`,
          ).toBe(false)
        },
      )

      kTest.skipIf(!["react", "preact", "solid", "html"].includes(library))(
        "K68 · (1) /deferred sends K68 waiting in an early chunk and K68 slow: 2 in a later chunk of the same answer",
        async () => {
          const response = await app.fetch("/deferred", { headers: HTML })
          expect(response.status, `${library} /deferred: status`).toBe(200)
          const chunks = await timedChunks(response)
          const waitingAt = chunks.findIndex((chunk) => chunk.text.includes("K68 waiting"))
          const valueAt = chunks.findIndex((chunk) => chunk.text.includes("K68 slow: 2"))
          expect(
            waitingAt,
            `${library} /deferred: index of the chunk holding "K68 waiting" (of ${chunks.length} chunks)`,
          ).toBeGreaterThanOrEqual(0)
          expect(
            valueAt,
            `${library} /deferred: index of the chunk holding "K68 slow: 2", after the fallback chunk at ${waitingAt}`,
          ).toBeGreaterThan(waitingAt)
          expect(
            chunks[valueAt]!.at - chunks[waitingAt]!.at,
            `${library} /deferred: ms between the fallback chunk and the value chunk`,
          ).toBeGreaterThanOrEqual(150)
          if (library === "html")
            expect(
              chunks[valueAt]!.text.includes("<template data-hamur-defer="),
              `${library} /deferred: the value chunk holds <template data-hamur-defer=`,
            ).toBe(true)
        },
      )

      kTest.skipIf(library !== "vue")(
        "K68 · (1) /deferred, streamed in order, holds K68 slow: 2 and not the fallback in its HTML",
        async () => {
          const text = decodeText(visible(await app.html("/deferred")))
          expect(text.includes("K68 slow: 2"), `${library} /deferred: the server HTML holds "K68 slow: 2"`).toBe(true)
          expect(
            text.includes("K68 waiting"),
            `${library} /deferred: the server HTML holds the fallback "K68 waiting"`,
          ).toBe(false)
        },
      )

      kTest.skipIf(library !== "svelte")(
        "K68 · (1) /deferred holds the fallback in its HTML and leaves the value to the client",
        async () => {
          const text = decodeText(visible(await app.html("/deferred")))
          expect(
            text.includes("K68 waiting"),
            `${library} /deferred: the server HTML holds the fallback "K68 waiting"`,
          ).toBe(true)
          expect(text.includes("K68 slow: 2"), `${library} /deferred: the server HTML holds "K68 slow: 2"`).toBe(false)
        },
      )

      kTest.skipIf(library !== "angular")(
        "K68 · (1) angular: the render awaits the deferred value, so /deferred's HTML holds K68 slow: 2 and not the fallback",
        async () => {
          const text = decodeText(visible(await app.html("/deferred")))
          expect(text.includes("K68 fast: 1"), `${library} /deferred: the server HTML holds "K68 fast: 1"`).toBe(true)
          expect(text.includes("K68 slow: 2"), `${library} /deferred: the server HTML holds "K68 slow: 2"`).toBe(true)
          expect(
            text.includes("K68 waiting"),
            `${library} /deferred: the server HTML holds the fallback "K68 waiting"`,
          ).toBe(false)
        },
      )

      kTest(
        "K68 · (2) /deferred's payload holds [\"$Q\", 0] and one __hamur_resolve script with the request's nonce follows",
        async () => {
          const html = await app.html("/deferred")
          expect(deferredReads(html).slow, `${library} /deferred: payload reads slow`).toEqual(["$Q", 0])
          expect(deferredReads(html).deferred.fast, `${library} /deferred: payload reads fast`).toBe(1)
          const nonce = nonceOf(html)
          expect(nonce, `${library} /deferred: the nonce of <meta property="csp-nonce">`).toBeDefined()
          const scripts = [
            ...html.matchAll(
              /<script nonce="([^"]+)">\(self\.__hamur_resolve\|\|=\[\]\)\.push\(\[0,0,"2"\]\)<\/script>/g,
            ),
          ]
          expect(scripts.length, `${library} /deferred: count of the resolve scripts for id 0`).toBe(1)
          expect(scripts[0]![1], `${library} /deferred: the nonce of the resolve script`).toBe(nonce!)
          expect(
            html.indexOf(scripts[0]![0]),
            `${library} /deferred: the resolve script comes after the payload`,
          ).toBeGreaterThan(html.indexOf('id="__hamur_payload"'))
        },
      )

      kTest.skipIf(library !== "angular")(
        'K68 · (2) angular: /deferred\'s payload holds the settled ["$Q", 0, 0, 2] and no __hamur_resolve script, as the render awaits the value',
        async () => {
          const html = await app.html("/deferred")
          expect(deferredReads(html).slow, `${library} /deferred: payload reads slow`).toEqual(["$Q", 0, 0, 2])
          expect(deferredReads(html).deferred.fast, `${library} /deferred: payload reads fast`).toBe(1)
          expect(html.includes("__hamur_resolve"), `${library} /deferred: the body holds a resolve script`).toBe(false)
        },
      )

      kTest(
        "K68 · (3) /deferred for a bot holds K68 slow: 2 in the HTML, a settled $Q form and no resolve script",
        async () => {
          const response = await app.fetch("/deferred", { headers: BOT })
          expect(response.status, `${library} /deferred as a bot: status`).toBe(200)
          const html = await response.text()
          const text = stripped(html)
          expect(text.includes("K68 slow: 2"), `${library} /deferred as a bot: the body holds "K68 slow: 2"`).toBe(true)
          expect(
            text.includes("K68 waiting"),
            `${library} /deferred as a bot: the body holds the fallback "K68 waiting"`,
          ).toBe(false)
          expect(deferredReads(html).slow, `${library} /deferred as a bot: payload reads slow`).toEqual(["$Q", 0, 0, 2])
          expect(
            html.includes("__hamur_resolve"),
            `${library} /deferred as a bot: the body holds a resolve script`,
          ).toBe(false)
        },
      )

      kTest(
        "K68 · (5) /deferred-fail, whose value rejects, answers 200 with the Await error and not the error page",
        async () => {
          const response = await app.fetch("/deferred-fail", { headers: HTML })
          expect(response.status, `${library} /deferred-fail: status`).toBe(200)
          const html = await response.text()
          expect(
            html.includes("Conformance error page"),
            `${library} /deferred-fail: the body holds the app error page`,
          ).toBe(false)
          if (library === "svelte") {
            expect(
              html.includes("__hamur_resolve||=[]).push([0,1,"),
              `${library} /deferred-fail: a resolve script with state 1 for id 0`,
            ).toBe(true)
          } else {
            expect(stripped(html).includes("K68 error"), `${library} /deferred-fail: the body holds "K68 error"`).toBe(
              true,
            )
          }
        },
      )

      kTest.skipIf(!hasPage(library, "k69-lazy"))(
        "K69 · (1) /k69-lazy's server HTML holds the counter's markup inside <hamur-hydrate on=\"visible\">",
        async () => {
          const html = stripped(await app.html("/k69-lazy"))
          const wrapper = /<hamur-hydrate[^>]*\bon="visible"[^>]*>([\s\S]*?)<\/hamur-hydrate>/.exec(html)
          expect(wrapper, `${library} /k69-lazy: a <hamur-hydrate on="visible"> element`).not.toBeNull()
          expect(
            wrapper![1]!.includes("lazy-count: 2"),
            `${library} /k69-lazy: "lazy-count: 2" inside the element, found ${JSON.stringify(wrapper![1])}`,
          ).toBe(true)
        },
      )

      kTest.skipIf(library === "html")(
        "K69 · (4) /k69-lazy renders a never component's markup but leaves its useFetch entry out of the payload",
        async () => {
          const html = await app.html("/k69-lazy")
          expect(
            stripped(html).includes("lazy-data: "),
            `${library} /k69-lazy: the never component's markup "lazy-data: " in the HTML`,
          ).toBe(true)
          const keys = Object.keys((payload(html).data.$async ?? {}) as Record<string, unknown>)
          expect(
            keys.filter((key) => key.includes("/api/big")),
            `${library} /k69-lazy: payload $async keys for /api/big (all: ${JSON.stringify(keys)})`,
          ).toEqual([])
        },
      )

      kTest.skipIf(library !== "angular")(
        "K69 · (1) angular: /k69-lazy's server HTML holds the counter's markup in a @defer (hydrate on viewport) block, with its ngh anchor and __nghDeferData__",
        async () => {
          const html = await app.html("/k69-lazy")
          expect(html, `${library} /k69-lazy: the anchor comment of a deferred block that hydrates later`).toMatch(
            /<!--ngh=\w+-->/,
          )
          expect(html, `${library} /k69-lazy: the deferred block's data in Angular's state`).toContain(
            "__nghDeferData__",
          )
          expect(
            stripped(html).includes("lazy-count: 2"),
            `${library} /k69-lazy: "lazy-count: 2" in the server HTML`,
          ).toBe(true)
        },
      )

      kTest.skipIf(library !== "angular")(
        "K69 · (4) angular: /k69-lazy renders the markup of the components in @defer (hydrate never), whose injectFetch entry stays in the payload",
        async () => {
          const html = await app.html("/k69-lazy")
          const text = stripped(html)
          expect(
            text.includes("never-hydrated"),
            `${library} /k69-lazy: the never component's markup "never-hydrated"`,
          ).toBe(true)
          expect(
            text.includes("lazy-data: big-payload"),
            `${library} /k69-lazy: the never component's markup "lazy-data: big-payload"`,
          ).toBe(true)
        },
      )

      const islandElement = (html: string, name: string) =>
        new RegExp(
          `<hamur-island([^>]*\\bcomponent="#hamur-chunk/islands/${name}"[^>]*)>([\\s\\S]*?)</hamur-island>`,
        ).exec(stripped(html))

      kTest(
        "K70 · (1) /islands ships no app entry and no modulepreload of it, holds the counter's markup, and the only island's fallback and not its markup",
        async () => {
          const html = await app.html("/islands")
          const entry = /<script type="module" src="([^"]+)"/.exec(await app.html("/about"))?.[1]
          expect(entry, `${library} /about: the entry script`).toBeDefined()
          expect(html.includes(`src="${entry}"`), `${library} /islands: a script with the app entry ${entry}`).toBe(
            false,
          )
          expect(
            html.includes(`href="${entry}"`),
            `${library} /islands: a modulepreload of the app entry ${entry}`,
          ).toBe(false)
          expect(
            /<script type="module" src="[^"]+"/.test(html),
            `${library} /islands: a module script for the islands runtime`,
          ).toBe(true)
          const counter = islandElement(html, "Counter")
          expect(counter, `${library} /islands: a <hamur-island> of Counter`).not.toBeNull()
          expect(counter![1]!, `${library} /islands: attributes of the Counter island`).toContain('on="visible"')
          expect(
            counter![2]!.includes("K70 counter 0"),
            `${library} /islands: "K70 counter 0" inside the Counter island, found ${JSON.stringify(counter![2])}`,
          ).toBe(true)
          const only = islandElement(html, "Only")
          expect(only, `${library} /islands: a <hamur-island> of Only`).not.toBeNull()
          expect(only![1]!, `${library} /islands: attributes of the Only island`).toContain('on="only"')
          expect(
            only![2]!.includes("K70 only fallback"),
            `${library} /islands: the fallback inside the Only island, found ${JSON.stringify(only![2])}`,
          ).toBe(true)
          expect(
            only![2]!.includes("K70 only 0"),
            `${library} /islands: the Only component's markup inside the Only island, found ${JSON.stringify(only![2])}`,
          ).toBe(false)
        },
      )

      kTest(
        "K70 · (2) /server-island holds the fallback and a sealed p, and the island's endpoint answers the user's name for that p",
        async () => {
          const html = stripped(await app.html("/server-island"))
          const found = /<hamur-server-island([^>]*\bname="User"[^>]*)>\s*([\s\S]*?)\s*<\/hamur-server-island>/.exec(
            html,
          )
          expect(found, `${library} /server-island: a <hamur-server-island name="User">`).not.toBeNull()
          expect(
            found![2]!.includes('<p id="k70-user-fallback">K70 user loading</p>'),
            `${library} /server-island: the fallback inside the element, found ${JSON.stringify(found![2])}`,
          ).toBe(true)
          expect(
            html.includes("K70 user: Ada"),
            `${library} /server-island: the page's HTML holds the user's name`,
          ).toBe(false)
          const p = /\bp="([^"]+)"/.exec(found![1]!)?.[1]
          expect(p, `${library} /server-island: the p attribute of the element`).toBeDefined()
          const answer = await app.fetch(`/_hamur/islands/User?p=${encodeURIComponent(p!)}`)
          expect(answer.status, `${library} /_hamur/islands/User with the page's p: status`).toBe(200)
          const body = (await answer.json()) as { html: string }
          expect(
            stripped(body.html).includes('<p id="k70-user">K70 user: Ada</p>'),
            `${library} /_hamur/islands/User with the page's p: html, found ${JSON.stringify(body.html)}`,
          ).toBe(true)
        },
      )

      kTest(
        "K70 · (3) /_hamur/islands/User with a changed byte in p answers 400 Invalid server island props",
        async () => {
          const html = stripped(await app.html("/server-island"))
          const p = /<hamur-server-island[^>]*\bp="([^"]+)"/.exec(html)?.[1]
          expect(p, `${library} /server-island: the p attribute of the element`).toBeDefined()
          const tampered = `${p!.slice(0, 10)}${p![10] === "A" ? "B" : "A"}${p!.slice(11)}`
          const answer = await app.fetch(`/_hamur/islands/User?p=${encodeURIComponent(tampered)}`, { headers: HTML })
          expect(answer.status, `${library} /_hamur/islands/User with a changed byte in p: status`).toBe(400)
          const text = await answer.text()
          expect(
            text.includes("Invalid server island props"),
            `${library} /_hamur/islands/User with a changed byte in p: body, found ${JSON.stringify(text.slice(0, 200))}`,
          ).toBe(true)
        },
      )

      kTest("K12 · /api/hello answers JSON", async () => {
        const response = await app.fetch("/api/hello")
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ hello: "world" })
      })

      kTest.skipIf(selected === undefined ? run.label !== "" : run.options.serve === "bun")(
        "K21 · the production client bundle holds no HMR runtime",
        async () => {
          expect(app.clientModules.length).toBeGreaterThan(0)
          expect(app.clientModules.filter((path) => /(^|\/)hmr(-solid|-store)?\.[jt]s$/.test(path))).toEqual([])
          const scripts = (readdirSync(join(app.root, ".output/public"), { recursive: true }) as string[]).filter(
            (name) => name.endsWith(".js"),
          )
          let disposeModule = 0
          for (const file of scripts) {
            const code = readFileSync(join(app.root, ".output/public", file), "utf8")
            for (const marker of ["import.meta.hot", "__hamurHot", "[hamur] hot:", "hmr-solid", "hamur.svelte.hot"])
              expect(code).not.toContain(marker)
            if (code.includes("k21HotDispose")) disposeModule++
          }
          expect(
            disposeModule,
            "the plugin that calls import.meta.hot.dispose is in a production chunk, without the call",
          ).toBe(1)
        },
      )
    })
  }
}

function defaultError(library: string) {
  describe.skipIf(!existsSync(join(FIXTURES, `default-error-${library}`)))(`default-error-${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`default-error-${library}`)
    }, 120_000)

    afterAll(() => app.close())

    test("an app without app/error renders the adapter's default error page", async () => {
      const response = await app.fetch("/missing", { headers: { accept: "text/html" } })
      expect(response.status).toBe(404)
      const html = await response.text()
      expect(visible(html)).toMatch(/<main[^>]*><h1[^>]*>404<\/h1><p[^>]*>[^<]+<\/p>/)
      expect(payload(html).error.status).toBe(404)
    })

    test("K20 · an app without app/app renders the page alone", async () => {
      expect(
        visible(await app.html("/"))
          .replace(/<(\w+)[^>]*>/g, "<$1>")
          .trim(),
      ).toBe("<h1>Home</h1>")
    })
  })
}

function lateBoundary(library: string) {
  kDescribe(
    "K23",
    `conformance-${library} · boundary-late`,
    () => {
      let app: Fixture

      beforeAll(async () => {
        app = await fixture(`conformance-${library}`)
      }, 120_000)

      afterAll(() => app.close())

      test("K23 · /boundary-late streams the boundary state of an error thrown after the shell", async () => {
        const response = await app.fetch("/boundary-late")
        expect(response.status).toBe(200)
        const html = await response.text()
        expect(visible(html)).toContain("Late boundary")
        const states = [
          ...html.matchAll(/<script type="application\/json" data-hamur-boundary>([\s\S]*?)<\/script>/g),
        ].map((match) => JSON.parse(match[1]!))
        expect(states.flatMap((state) => Object.values(state))).toEqual([
          library === "react"
            ? { name: "HamurError", message: "Internal Server Error", status: 500, statusText: "Internal Server Error" }
            : { name: "HamurError", message: "Internal Server Error" },
        ])
        expect(html.indexOf("data-hamur-boundary")).toBeLessThan(html.indexOf('id="__hamur_payload"'))
      })
    },
    !hasPage(library, "boundary-late"),
  )
}

function rootId(library: string) {
  kDescribe("K24", `conformance-${library} · app.rootId "app"`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`, { config: { app: { rootId: "app" } } })
    }, 120_000)

    afterAll(() => app.close())

    test('K24 · the page renders into <div id="app"> and there is no #__hamur', async () => {
      const html = await app.html("/")
      expect(html.match(/<div id="app">([\s\S]*?)<\/div><script/)?.[1]).toContain("Home")
      expect(html).not.toContain('id="__hamur"')
    })
  })
}

function notFoundPage(library: string) {
  kDescribe("K61", `conformance-${library} · app/pages/_not-found`, () => {
    let app: Fixture

    beforeAll(async () => {
      // A root _not-found would answer K5's /missing, so only this build gets one.
      app = await buildFixture(
        `conformance-${library}`,
        forPreset({
          prepare: async (root) => {
            const file = readdirSync(join(root, "app/k61")).find((name) => name.startsWith("not-found."))!
            await cp(
              join(root, "app/k61", file),
              join(root, "app/pages", `_not-found${file.slice("not-found".length)}`),
            )
          },
        }),
      )
    }, 120_000)

    afterAll(() => app.close())

    test("K61 · /unknown answers 404 with app/pages/_not-found inside the default layout, not app/error", async () => {
      const response = await app.fetch("/unknown", { headers: { accept: "text/html" } })
      expect(response.status).toBe(404)
      const text = decodeText(visible(await response.text()))
      expect(text).toMatch(/<header[^>]*>Conformance<\/header>[\s\S]*K61 page not found 404/)
      expect(text).not.toContain("Conformance error page")
    })

    test.skipIf(library === "qwik")(
      "K61 · /unknown: useError() holds the 404 in the default layout around app/pages/_not-found",
      async () => {
        const response = await app.fetch("/unknown", { headers: { accept: "text/html" } })
        expect(decodeText(visible(await response.text()))).toMatch(
          /<header[^>]*>Conformance<\/header>[\s\S]*K61 layout error 404[\s\S]*K61 page not found 404/,
        )
        const home = await app.fetch("/", { headers: { accept: "text/html" } })
        expect(await home.text()).not.toContain("K61 layout error")
      },
    )
  })
}

function baseURL(library: string) {
  kDescribe("K26", `conformance-${library} · app.baseURL "/base/"`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`, { config: { app: { baseURL: "/base/" } } })
    }, 120_000)

    afterAll(() => app.close())

    test("K26 · /base/ renders Home and every Link href carries /base/", async () => {
      const html = await app.html("/base/")
      expect(visible(html)).toContain("Home")
      const hrefs = [...rootContent(html).matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1])
      expect(hrefs).toEqual(expect.arrayContaining(["/base/about", "/base/", "/base/bare"]))
      for (const href of hrefs) expect(href).toStartWith("/base/")
    })
  })
}

function trailingSlash(library: string) {
  kDescribe("K106", `conformance-${library} · app.trailingSlash "always"`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`, { config: { app: { trailingSlash: "always" } } })
    }, 120_000)

    afterAll(() => app.close())

    test('K106 · /about is a 308 to /about/ and every page Link href ends in "/"', async () => {
      const moved = await app.fetch("/about?x=1", { redirect: "manual" })
      expect(moved.status).toBe(308)
      expect(moved.headers.get("location")).toBe("/about/?x=1")
      const html = await app.html("/about/")
      expect(anchor(html, "About")).toContain('href="/about/"')
      expect(anchor(html, "Home")).toContain('href="/"')
    })
  })
}

function asyncBoundary(library: string) {
  kDescribe("K22", `conformance-${library} · late boundary error`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`)
    }, 120_000)

    afterAll(() => app.close())

    test("K22 · /boundary-async renders the fallback for a child that throws after the payload and carries the error to the client", async () => {
      const response = await app.fetch("/boundary-async")
      expect(response.status).toBe(200)
      const html = await response.text()
      expect(visible(html)).toContain("Async boundary")
      expect(visible(html)).toContain("Caught: Internal Server Error")
      expect(visible(html)).not.toContain("Late thrower")
      expect(html.replace("Caught: Internal Server Error", "")).toContain("Internal Server Error")
      expect(html).not.toContain("late kaboom")
    })
  })
}

function localFetchError(library: string) {
  kDescribe("K45", `conformance-${library} · local fetch error`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`)
    }, 120_000)

    afterAll(() => app.close())

    test("K45 · /async-404 shows the 404's FetchError message and data as a HamurError in the production HTML and payload, unlogged", async () => {
      const logged: unknown[] = []
      const original = console.error
      console.error = (...args: unknown[]) => void logged.push(...args)
      let document = ""
      try {
        const response = await app.fetch("/async-404", { headers: { accept: "text/html" } })
        expect(response.status).toBe(200)
        document = await response.text()
      } finally {
        console.error = original
      }
      expect(visible(document)).toContain("Err: 404 k45 nope | gone | true")
      const errors = Object.values(payload(document).data.$async).map((entry) =>
        parse(JSON.stringify((entry as { error: unknown }).error)),
      )
      expect(errors).toHaveLength(1)
      expect(errors[0]).toMatchObject({
        name: "HamurError",
        status: 404,
        message: "k45 nope",
        data: { reason: "gone" },
      })
      expect(logged).toEqual([])
    })
  })
}

interface LoggedRecord {
  msg: string
  level: string
  bindings: Record<string, unknown>
  fields?: Record<string, unknown>
}

/** An answer of `/k52`, with the trace and the request span its `traceparent` meta names; both are empty without one. */
interface Visit {
  status: number
  html: string
  traceId: string
  spanId: string
}

interface RecordedSpan {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  kind: string
  attributes: Record<string, unknown>
}

const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736"
const PARENT_ID = "00f067aa0ba902b7"
const UNSAMPLED_ID = "0af7651916cd43dd8448eb211c80319c"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// bun and node hand spans to the exporter on a 5000 ms timer; the other presets flush after each request
const SPAN_WAIT = 8000

/** Polls `read` until `ready` accepts it; on timeout fails naming `what` and what was found. */
async function waitFor<T>(
  library: string,
  what: string,
  read: () => Promise<T>,
  ready: (value: T) => boolean,
  found: (value: T) => string,
): Promise<T> {
  let value = await read()
  for (let waited = 0; !ready(value) && waited < SPAN_WAIT; waited += 20) {
    await sleep(20)
    value = await read()
  }
  if (!ready(value)) throw new Error(`conformance-${library}: missing ${what}; found ${found(value)}`)
  return value
}

const REQUIRED_SPANS = ["GET", "GET /api/k52", "GET /k52", "read k52", "render k52"]
const hasRequired = (trace: RecordedSpan[]) => REQUIRED_SPANS.every((name) => trace.some((span) => span.name === name))

const spanNames = (spans: RecordedSpan[]) =>
  JSON.stringify(spans.map((span) => `${span.name} <- ${span.parentSpanId ?? "-"} [${span.traceId.slice(0, 6)}]`))

function requestLog(library: string) {
  for (const trustProxy of [false, true]) {
    kDescribe("K52", `conformance-${library} · server.requestLog${trustProxy ? " and server.trustProxy" : ""}`, () => {
      let app: Fixture
      const logs = () => app.json<LoggedRecord[]>("/api/k52-logs")
      const messages = (records: LoggedRecord[]) => JSON.stringify(records.map((record) => record.msg))

      beforeAll(async () => {
        app = await fixture(`conformance-${library}`, {
          config: { server: { requestLog: true, logFormat: false, ...(trustProxy ? { trustProxy: true } : {}) } },
        })
      }, 120_000)

      afterAll(() => app.close())

      test(`K52 · /k52 answers x-request-id; the read, route and request log records carry it${trustProxy ? "" : "; an incoming one is replaced"}`, async () => {
        const response = await app.fetch("/k52", {
          headers: { accept: "text/html", ...(trustProxy ? {} : { "x-request-id": "abc" }) },
        })
        expect(response.status).toBe(200)
        expect(visible(await response.text())).toContain("K52 data: ok")
        const id = response.headers.get("x-request-id")
        if (!id) throw new Error(`conformance-${library}: /k52 answered no x-request-id`)
        if (!trustProxy) expect(id).not.toBe("abc")
        const records = (await logs()).filter((record) => record.bindings.reqId === id)
        const find = (prefix: string) => records.find((record) => record.msg.startsWith(prefix))
        for (const message of ["k52 read", "k52 route", "GET /k52 "]) {
          if (!find(message))
            throw new Error(
              `conformance-${library}: missing record "${message}" with reqId ${id}; found ${messages(records)}`,
            )
        }
        const requestRecord = find("GET /k52 ")!
        expect(requestRecord.fields).toMatchObject({ method: "GET", path: "/k52", status: 200 })
        expect(typeof requestRecord.fields!.duration).toBe("number")
      })

      if (trustProxy) {
        test("K52 · with trustProxy an incoming x-request-id comes back unchanged", async () => {
          const response = await app.fetch("/api/k52", { headers: { "x-request-id": "abc" } })
          expect(response.headers.get("x-request-id")).toBe("abc")
          const records = (await logs()).filter((record) => record.bindings.reqId === "abc")
          if (!records.some((record) => record.msg === "k52 route"))
            throw new Error(
              `conformance-${library}: missing record "k52 route" with reqId abc; found ${messages(records)}`,
            )
        })
      }
    })
  }

  kDescribe("K53", `conformance-${library} · server.tracing`, () => {
    let app: Fixture
    let visited: Visit
    let navigated: Visit
    let reported: number
    let adopted: Visit
    let unsampled: Visit
    let marker: Visit
    const spans = () => app.json<RecordedSpan[]>("/api/k53-spans")
    const visit = async (headers: Record<string, string> = {}): Promise<Visit> => {
      const response = await app.fetch("/k52", { headers: { accept: "text/html", ...headers } })
      const html = await response.text()
      const [, traceId = "", spanId = ""] =
        html.match(/<meta name="traceparent" content="00-([0-9a-f]{32})-([0-9a-f]{16})-01"/) ?? []
      return { status: response.status, html, traceId, spanId }
    }
    const report = async ({ traceId, spanId: parent }: Visit): Promise<number> => {
      const start = Date.now()
      const span = (spanId: string, name: string, parentSpanId: string) => ({
        traceId,
        spanId,
        parentSpanId,
        name,
        start,
        end: start + 5,
      })
      const trace = {
        type: "trace",
        spans: [
          span("a1a1a1a1a1a1a1a1", "navigate /k52", parent),
          span("b2b2b2b2b2b2b2b2", "chunk k52.js", "a1a1a1a1a1a1a1a1"),
          span("c3c3c3c3c3c3c3c3", "handler k52", "a1a1a1a1a1a1a1a1"),
        ],
      }
      const response = await app.fetch("/_hamur/reports", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ reports: [trace] }),
      })
      return response.status
    }
    const traced = ({ status, traceId }: Visit) => {
      expect(status).toBe(200)
      if (!traceId) throw new Error(`conformance-${library}: the /k52 HTML has no traceparent meta`)
    }

    beforeAll(async () => {
      app = await fixture(`conformance-${library}`, {
        ...(selected ? {} : { preset: "cloudflare" }),
        config: { server: { logFormat: false, tracing: { sample: 1, otlp: false }, clientReports: { traces: true } } },
      })
      // Sent together, so one flush of the exporter's timer hands over the spans of every test.
      visited = await visit()
      navigated = await visit()
      reported = await report(navigated)
      adopted = await visit({ traceparent: `00-${TRACE_ID}-${PARENT_ID}-01` })
      unsampled = await visit({ traceparent: `00-${UNSAMPLED_ID}-${PARENT_ID}-00` })
      marker = await visit()
    }, 120_000)

    afterAll(() => app.close())

    test(
      "K53 · /k52 is one trace: request, the span the read's handler opens, render, a local $fetch client span and the route's server span",
      async () => {
        traced(visited)
        const { traceId, spanId: requestSpanId } = visited
        const all = await waitFor(
          library,
          `spans of trace ${traceId}`,
          spans,
          (found) => hasRequired(found.filter((span) => span.traceId === traceId)),
          spanNames,
        )
        const trace = all.filter((span) => span.traceId === traceId)
        const find = (name: string, predicate: (span: RecordedSpan) => boolean = () => true) => {
          const span = trace.find((candidate) => candidate.name === name && predicate(candidate))
          if (!span)
            throw new Error(
              `conformance-${library}: missing span "${name}" in trace ${traceId}; found ${spanNames(trace)}`,
            )
          return span
        }
        const request = find("GET /k52", (span) => span.kind === "server" && span.spanId === requestSpanId)
        expect(request.parentSpanId).toBeUndefined()
        expect(find("read k52").parentSpanId).toBe(request.spanId)
        const render = find("render k52")
        expect(render.parentSpanId).toBe(request.spanId)
        expect(render.attributes["hamur.adapter"]).toBe(library)
        const client = find("GET", (span) => span.kind === "client" && span.attributes["hamur.fetch.local"] === true)
        expect(find("GET /api/k52", (span) => span.kind === "server").parentSpanId).toBe(client.spanId)
      },
      SPAN_WAIT + 2000,
    )

    test(
      "K53 · one client navigation produces one report with 3 spans sharing the server's trace id",
      async () => {
        traced(navigated)
        const { traceId, spanId: requestSpanId } = navigated
        expect(reported).toBe(204)
        const all = await waitFor(
          library,
          `client spans of trace ${traceId}`,
          spans,
          (found) =>
            found.filter((candidate) => candidate.traceId === traceId && candidate.attributes["hamur.client"] === true)
              .length >= 3,
          spanNames,
        )
        const client = all.filter(
          (candidate) => candidate.traceId === traceId && candidate.attributes["hamur.client"] === true,
        )
        expect(client.map((candidate) => [candidate.name, candidate.kind, candidate.parentSpanId])).toEqual([
          ["navigate /k52", "client", requestSpanId],
          ["chunk k52.js", "client", "a1a1a1a1a1a1a1a1"],
          ["handler k52", "client", "a1a1a1a1a1a1a1a1"],
        ])
      },
      SPAN_WAIT + 2000,
    )

    test(
      "K53 · an incoming sampled traceparent is adopted: every span has its trace id and the request span's parent is the sender's span",
      async () => {
        expect(adopted.status).toBe(200)
        expect(adopted.html).toContain(`<meta name="traceparent" content="00-${TRACE_ID}-`)
        const all = await waitFor(
          library,
          `spans of trace ${TRACE_ID}`,
          spans,
          (found) => hasRequired(found.filter((span) => span.traceId === TRACE_ID)),
          spanNames,
        )
        const trace = all.filter((span) => span.traceId === TRACE_ID)
        const request = trace.find((span) => span.name === "GET /k52")
        if (!request)
          throw new Error(
            `conformance-${library}: missing span "GET /k52" in trace ${TRACE_ID}; found ${spanNames(trace)}`,
          )
        expect(request.parentSpanId).toBe(PARENT_ID)
      },
      SPAN_WAIT + 2000,
    )

    test(
      "K53 · an incoming traceparent with flag 00 records no spans and the HTML has no traceparent meta",
      async () => {
        expect(unsampled.status).toBe(200)
        expect(unsampled.html).not.toContain('name="traceparent"')
        traced(marker)
        const all = await waitFor(
          library,
          `spans of trace ${marker.traceId}`,
          spans,
          (found) => found.some((span) => span.traceId === marker.traceId),
          spanNames,
        )
        const found = all.filter((span) => span.traceId === UNSAMPLED_ID)
        if (found.length) throw new Error(`conformance-${library}: flag 00 recorded spans ${spanNames(found)}`)
      },
      SPAN_WAIT + 2000,
    )
  })
}

function generated(library: string) {
  kDescribe("K48", `conformance-${library} · hamur generate`, () => {
    let app: Fixture

    beforeAll(async () => {
      const quiet = [console.warn, console.error, console.log] as const
      console.warn = console.error = console.log = () => {}
      try {
        app = await workspace(`conformance-${library}`).open(PRESET_OPTIONS.static)
      } finally {
        ;[console.warn, console.error, console.log] = quiet
      }
    }, 120_000)

    afterAll(() => app.close())

    test("K98 · /route-status was written by the build with prerendered: true in its payload and renders the mode prerendered", async () => {
      const html = await Bun.file(join(app.root, ".output/public/route-status/index.html")).text()
      expect(payload(html).prerendered).toBe(true)
      expect(visible(html)).toContain("Route status: 200 mode: prerendered error: none")
    })

    kTestOf(library)(
      "K75 · static · a GET handler the page called has its file, the stub's URL serves it, and its route is dropped",
      async () => {
        const id = new Bun.CryptoHasher("sha256").update("#server#k75Hello").digest("hex").slice(0, 16)
        const path = `_hamur/fn/${id}/${functionInputHash({ name: "world" })}.json`
        expect(parse(await Bun.file(join(app.root, ".output/public", path)).text())).toEqual({
          value: { hello: "world" },
        })
        const answer = await app.fetch(`/${path}`)
        expect(answer.status).toBe(200)
        expect(parse(await answer.text())).toEqual({ value: { hello: "world" } })
        expect((await app.fetch("/v1/k75/world")).status).toBe(404)
      },
    )

    test("K48 · /static-fetch has a payload file with its useFetch data and state and /api/n is a 404", async () => {
      const file = parse(await Bun.file(join(app.root, ".output/public/static-fetch/_payload.json")).text()) as {
        data: { $async?: Record<string, { data?: unknown }> }
        state: Record<string, unknown>
        buildId: string
      }
      expect(Object.values(file.data.$async ?? {}).map((entry) => entry.data)).toEqual([42])
      expect(file.state.k48).toBe("from-build")
      expect(file.buildId).toMatch(/^[0-9a-f]{16}$/)
      expect(file.buildId).toBe(
        payload(await Bun.file(join(app.root, ".output/public/static-fetch/index.html")).text()).buildId,
      )
      expect(existsSync(join(app.root, ".output/public/_hamur/data"))).toBe(false)
      expect((await app.fetch("/api/n")).status).toBe(404)
      const answer = await app.fetch(`/static-fetch/_payload.json?_b=${file.buildId}`)
      expect(answer.status).toBe(200)
      expect(answer.headers.get("cache-control")).toBe("max-age=0, must-revalidate")
    })
  })
}

/** Registers the checks of one library's fixture. Each library has its own test file, so that they run in parallel. */
export function conformance(library: string): void {
  if (thirdParty !== undefined && library !== thirdParty) return
  afterAll(async () => {
    await Promise.all([...workspaces.values()].map((each) => each.close()))
    workspaces.clear()
  })
  pages(library)
  if (thirdParty !== undefined) return
  defaultError(library)
  lateBoundary(library)
  rootId(library)
  notFoundPage(library)
  baseURL(library)
  trailingSlash(library)
  if (hasPage(library, "boundary-async")) asyncBoundary(library)
  if (hasPage(library, "async-404")) localFetchError(library)
  if (hasPage(library, "k52")) requestLog(library)
  if (hasPage(library, "static-fetch")) generated(library)
}
