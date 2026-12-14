import { expect, test } from "bun:test"
import type { Manifest } from "../build/context.ts"
import { resolveCsp } from "../config/defaults.ts"
import type { ResolvedCsp } from "../config/types.ts"
import { cspPolicy } from "./csp.ts"
import { chunkClosure } from "./chunk-closure.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import {
  pinManifest,
  relocateManifest,
  startBaseURL,
  startOrigin,
  startPublicPath,
  withFilesOrigin,
  withHeadBase,
  withReportBase,
} from "./public-path.ts"

const built = (publicPath: string): Manifest => ({
  publicPath,
  entry: `${publicPath}client-entry-a.js`,
  css: [`${publicPath}chunk-b.css`],
  app: { js: [`${publicPath}chunk-c.js`], css: [`${publicPath}chunk-b.css`] },
  routes: { index: { js: [`${publicPath}page-d.js`], css: [] } },
  chunks: {
    urls: [`${publicPath}chunk-c.js`, `${publicPath}page-d.js`, `${publicPath}shared-e.js`],
    keys: ["c", "", "e"],
    imports: [[], [2], []],
  },
  importMap: { "#hamur/entry": `${publicPath}client-entry-a.js`, "#hamur-css/app": `${publicPath}chunk-b.css` },
  integrity: { [`${publicPath}client-entry-a.js`]: "sha384-a" },
  inline: { [`${publicPath}chunk-b.css`]: "h1{color:red}" },
  routeManifest: { blog: [{ name: "blog", path: "/blog" } as never] },
})

test("HAMUR_APP_CDN_URL at start moves every URL and URL key of the manifest; the route manifest is kept", () => {
  const manifest = built("https://cdn.test/_hamur/")
  const to = startPublicPath(manifest, { HAMUR_APP_CDN_URL: "https://b.test/" }, "/", "/_hamur/")
  expect(to).toBe("https://b.test/_hamur/")
  const moved = relocateManifest(manifest, to!)
  expect(moved).toEqual({ ...built("https://b.test/_hamur/"), routeManifest: manifest.routeManifest })
  expect(chunkClosure(moved, moved.routes.index!.js)).toEqual([
    "https://b.test/_hamur/shared-e.js",
    "https://b.test/_hamur/page-d.js",
  ])
})

test("an empty HAMUR_APP_CDN_URL serves the files from the base; unset keeps the build's prefix", () => {
  expect(startPublicPath(built("https://cdn.test/_hamur/"), { HAMUR_APP_CDN_URL: "" }, "/", "/_hamur/")).toBe(
    "/_hamur/",
  )
  expect(startPublicPath(built("https://cdn.test/_hamur/"), {}, "/", "/_hamur/")).toBeUndefined()
  expect(startPublicPath(built("/_hamur/"), {}, "/", "/_hamur/")).toBeUndefined()
  expect(startPublicPath(built("/_hamur/"), { HAMUR_APP_CDN_URL: "https://b.test" }, "/", "/_hamur/")).toBe(
    "https://b.test/_hamur/",
  )
  expect(startPublicPath({}, { HAMUR_APP_CDN_URL: "https://b.test/" }, "/", "/_hamur/")).toBeUndefined()
})

test("a run-time base moves a build without a CDN to that base", () => {
  expect(startPublicPath(built("/_hamur/"), {}, "/docs/", "/_hamur/")).toBe("/docs/_hamur/")
  expect(startPublicPath(built("https://cdn.test/_hamur/"), {}, "/docs/", "/_hamur/")).toBeUndefined()
})

test("a HAMUR_APP_CDN_URL that is not an absolute URL fails the start", () => {
  expect(() => startPublicPath(built("/_hamur/"), { HAMUR_APP_CDN_URL: "cdn" }, "/", "/_hamur/")).toThrow(
    diagnostic(
      "HAMUR_E2121",
      'HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got "cdn")',
    ),
  )
})

test("HAMUR_APP_BASE_URL replaces the base only with experimental.runtimeBaseURL, and must be a path", () => {
  expect(startBaseURL("/", { HAMUR_APP_BASE_URL: "/docs" }, true)).toBe("/docs/")
  expect(startBaseURL("/", { HAMUR_APP_BASE_URL: "/docs" }, false)).toBe("/")
  expect(startBaseURL("/x/", {}, true)).toBe("/x/")
  expect(() => startBaseURL("/", { HAMUR_APP_BASE_URL: "docs" }, true)).toThrow(
    diagnostic("HAMUR_E2119", 'HAMUR_APP_BASE_URL must be a path such as "/docs/" (got "docs")'),
  )
})

test("the CDN origin is in default-src, script-src, script-src-elem, style-src, style-src-elem and img-src", () => {
  const csp = withFilesOrigin(resolveCsp({}) as ResolvedCsp, ["https://cdn.test/_hamur/"])
  for (const name of ["default-src", "script-src", "script-src-elem", "style-src", "style-src-elem", "img-src"])
    expect(csp.directives[name]).toContain("https://cdn.test")
  expect(csp.directives["object-src"]).toEqual(["'none'"])
  const policy = cspPolicy(csp, { nonce: "abc" })
  expect(policy).toContain("script-src 'self' https://cdn.test 'nonce-abc'")
  expect(policy).toContain("script-src-elem 'self' https://cdn.test 'nonce-abc'")
})

test("a directive the app sets wins, and a relative public path adds no origin", () => {
  const csp = withFilesOrigin(
    resolveCsp({ directives: { "script-src": ["'self'", "https://other.test"], "img-src": ["*"] } }) as ResolvedCsp,
    ["https://cdn.test/_hamur/"],
  )
  expect(csp.directives["script-src"]).toEqual(["'self'", "https://other.test"])
  expect(csp.directives["script-src-elem"]).toBeUndefined()
  expect(csp.directives["img-src"]).toEqual(["*"])
  expect(csp.directives["default-src"]).toEqual(["'self'", "https://cdn.test"])
  const plain = resolveCsp({}) as ResolvedCsp
  expect(withFilesOrigin(plain, ["/_hamur/"])).toBe(plain)
  expect(withFilesOrigin(plain, [undefined])).toBe(plain)
})

test("a CDN moved at start keeps the build's origin, whose asset URLs the chunks still hold", () => {
  const moved = withFilesOrigin(resolveCsp({}) as ResolvedCsp, ["https://a.test/_hamur/", "https://b.test/_hamur/"])
  for (const name of ["default-src", "script-src", "script-src-elem", "style-src", "style-src-elem", "img-src"]) {
    expect(moved.directives[name]).toContain("https://a.test")
    expect(moved.directives[name]).toContain("https://b.test")
  }
  const toBase = withFilesOrigin(resolveCsp({}) as ResolvedCsp, ["https://a.test/_hamur/", "/_hamur/"])
  expect(toBase.directives["img-src"]).toEqual(["'self'", "data:", "https://a.test"])
  expect(toBase.directives["default-src"]).toEqual(["'self'", "https://a.test"])
  const same = withFilesOrigin(resolveCsp({}) as ResolvedCsp, ["https://a.test/_hamur/", "https://a.test/v2/_hamur/"])
  expect(same.directives["img-src"]).toEqual(["'self'", "data:", "https://a.test"])
})

test("the client's fetch of the chunk graph reaches the CDN: an app's own default-src without its origin gets a connect-src made from it, an own connect-src stays", () => {
  const cdn = ["https://cdn.test/_hamur/"]
  const base = withFilesOrigin(resolveCsp({}) as ResolvedCsp, cdn)
  expect(base.directives["connect-src"]).toBeUndefined()
  expect(base.directives["default-src"]).toEqual(["'self'", "https://cdn.test"])
  const own = withFilesOrigin(
    resolveCsp({
      directives: { "default-src": ["'self'", "https://api.test"], "script-src": ["'self'", "https://cdn.test"] },
    }) as ResolvedCsp,
    cdn,
  )
  expect(own.directives["default-src"]).toEqual(["'self'", "https://api.test"])
  expect(own.directives["connect-src"]).toEqual(["'self'", "https://api.test", "https://cdn.test"])
  expect(cspPolicy(own, { nonce: "abc" })).toContain("connect-src 'self' https://api.test https://cdn.test")
  const none = withFilesOrigin(resolveCsp({ directives: { "default-src": ["'none'"] } }) as ResolvedCsp, cdn)
  expect(none.directives["connect-src"]).toEqual(["https://cdn.test"])
  for (const allowed of [["*"], ["https:"], ["'self'", "https://cdn.test/"]])
    expect(
      withFilesOrigin(resolveCsp({ directives: { "default-src": allowed } }) as ResolvedCsp, cdn).directives[
        "connect-src"
      ],
      allowed.join(" "),
    ).toBeUndefined()
  const written = withFilesOrigin(
    resolveCsp({
      directives: { "default-src": ["'self'", "https://api.test"], "connect-src": ["'self'"] },
    }) as ResolvedCsp,
    cdn,
  )
  expect(written.directives["connect-src"]).toEqual(["'self'"])
  const relative = resolveCsp({ directives: { "default-src": ["'self'", "https://api.test"] } }) as ResolvedCsp
  expect(withFilesOrigin(relative, ["/_hamur/"])).toBe(relative)
})

test("a run-time base moves the policy's report endpoint and the manifest and favicon links the build wrote", () => {
  const csp = withReportBase(resolveCsp({ report: true }, "/_hamur/reports") as ResolvedCsp, "/", "/docs/")
  expect(csp.report).toBe("/docs/_hamur/reports")
  expect(csp.directives["report-uri"]).toEqual(["/docs/_hamur/reports"])
  const head = withHeadBase(
    {
      link: [
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "icon", href: "/favicon.ico" },
        { rel: "icon", href: "/_hamur/icon-a.png" },
        { rel: "stylesheet", href: "/x.css" },
      ],
    },
    "/",
    "/docs/",
  )
  expect(head.link).toEqual([
    { rel: "manifest", href: "/docs/manifest.webmanifest" },
    { rel: "icon", href: "/docs/favicon.ico" },
    { rel: "icon", href: "/_hamur/icon-a.png" },
    { rel: "stylesheet", href: "/x.css" },
  ])
})

test("pinManifest adds ?dpl=<id> to every URL of the build's files, the keys of integrity and inline included, and nothing else", () => {
  const manifest: Manifest = {
    ...built("/_hamur/"),
    importMap: { ...built("/_hamur/").importMap, other: "https://cdn.test/x.js" },
    deploymentId: "dpl_a b",
  }
  const pinned = pinManifest(manifest, "dpl_a b")
  const q = "?dpl=dpl_a%20b"
  expect(pinned).toEqual({
    publicPath: "/_hamur/",
    entry: `/_hamur/client-entry-a.js${q}`,
    css: [`/_hamur/chunk-b.css${q}`],
    app: { js: [`/_hamur/chunk-c.js${q}`], css: [`/_hamur/chunk-b.css${q}`] },
    routes: { index: { js: [`/_hamur/page-d.js${q}`], css: [] } },
    chunks: {
      urls: [`/_hamur/chunk-c.js${q}`, `/_hamur/page-d.js${q}`, `/_hamur/shared-e.js${q}`],
      keys: ["c", "", "e"],
      imports: [[], [2], []],
    },
    importMap: {
      "#hamur/entry": `/_hamur/client-entry-a.js${q}`,
      "#hamur-css/app": `/_hamur/chunk-b.css${q}`,
      other: "https://cdn.test/x.js",
    },
    integrity: { [`/_hamur/client-entry-a.js${q}`]: "sha384-a" },
    inline: { [`/_hamur/chunk-b.css${q}`]: "h1{color:red}" },
    routeManifest: manifest.routeManifest,
    deploymentId: "dpl_a b",
  })
  expect(chunkClosure(pinned, pinned.routes.index!.js)).toEqual([`/_hamur/shared-e.js${q}`, `/_hamur/page-d.js${q}`])
})

test("HAMUR_ORIGIN replaces app.origin at start; empty or unset keeps the config's; a value with a path fails", () => {
  expect(startOrigin(undefined, {})).toBeUndefined()
  expect(startOrigin("https://a.test/", {})).toBe("https://a.test")
  expect(startOrigin("https://a.test", { HAMUR_ORIGIN: "" })).toBe("https://a.test")
  expect(startOrigin(undefined, { HAMUR_ORIGIN: "https://example.com" })).toBe("https://example.com")
  expect(startOrigin("https://a.test", { HAMUR_ORIGIN: "http://b.test:8080" })).toBe("http://b.test:8080")
  expect(() => startOrigin(undefined, { HAMUR_ORIGIN: "https://a.test/x" })).toThrow(
    diagnostic("HAMUR_E2120", 'HAMUR_ORIGIN must be an origin such as "https://example.com" (got "https://a.test/x")'),
  )
  for (const value of ["https://a.test?q=1", "https://a.test#h", "https://u@a.test", "ws://a.test", "a.test"]) {
    expect(() => startOrigin(undefined, { HAMUR_ORIGIN: value })).toThrow(
      diagnostic(
        "HAMUR_E2120",
        'HAMUR_ORIGIN must be an origin such as "https://example.com" (got ' + JSON.stringify(value) + ")",
      ),
    )
  }
})
