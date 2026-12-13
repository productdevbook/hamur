import { expect, test } from "bun:test"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import {
  APP_CONFIG,
  AWS_LAMBDA_CONFIG,
  BUILD_CONFIG,
  BUN_COMPILE_CONFIG,
  closedSectionProblems,
  CLOUDFLARE_CONFIG,
  CLOUDFLARE_PAGES_CONFIG,
  DEBUG_CONFIG,
  DEV_SERVER_CONFIG,
  EXPERIMENTAL_CONFIG,
  FIREBASE_CONFIG,
  GITLAB_PAGES_CONFIG,
  NETLIFY_CONFIG,
  NODE_CONFIG,
  PRERENDER_CONFIG,
  REACT_CONFIG,
  SERVER_CONFIG,
  SERVICE_WORKER_CONFIG,
  SKEW_PROTECTION_CONFIG,
  sectionDefaults,
  sectionProblems,
  TYPESCRIPT_CONFIG,
  VERCEL_CONFIG,
} from "./schema.ts"

test("each call gets its own copy of the defaults", () => {
  const first = sectionDefaults(APP_CONFIG)
  const second = sectionDefaults(APP_CONFIG)
  first.linkProtocols!.push("ftp")
  first.head!.meta![0]!.charset = "latin1"
  expect(second.linkProtocols).toEqual(["http", "https", "mailto", "tel", "sms"])
  expect(second.head!.meta![0]).toEqual({ charset: "utf-8" })
  expect(second.htmlLimitedBots).toBe(HTML_LIMITED_BOTS)
})

test("a key with no default is left out of the defaults", () => {
  const defaults = sectionDefaults(APP_CONFIG)
  for (const name of ["origin", "spaLoadingTemplate", "crossOrigin", "manifest"]) expect(name in defaults).toBe(false)
})

test("only the keys that are set are checked, by their full path", () => {
  const problems: string[] = []
  sectionProblems("app", APP_CONFIG, { trailingSlash: "both", scripts: undefined }, {}, problems)
  expect(problems).toEqual(['app.trailingSlash must be "ignore", "redirect", "always" or "strict" (got "both")'])
})

test("hamur dev takes a key's dev default where it has one", () => {
  expect(sectionDefaults(BUILD_CONFIG)).toMatchObject({ minify: true, sourcemap: {}, clientBundle: "split" })
  expect(sectionDefaults(BUILD_CONFIG, true)).toMatchObject({
    minify: false,
    sourcemap: "linked",
    clientBundle: "split",
  })
  expect(sectionDefaults(APP_CONFIG, true)).toEqual(sectionDefaults(APP_CONFIG))
})

test("a build key with no default is left out of the defaults", () => {
  const defaults = sectionDefaults(BUILD_CONFIG)
  for (const name of ["bytecode", "sri"]) expect(name in defaults).toBe(false)
})

test("the build checks name the key's full path", () => {
  const problems: string[] = []
  sectionProblems(
    "build",
    BUILD_CONFIG,
    { minify: "yes", sourcemap: { server: "none", serverSources: true }, sri: "md5" },
    {},
    problems,
  )
  expect(problems).toEqual([
    'build.minify must be a boolean (got "yes")',
    'build.sourcemap.serverSources is true but build.sourcemap.server is "none"',
    'build.sri must be "sha256", "sha384", "sha512" or false (got "md5")',
  ])
})

test("hamur dev takes the server dev defaults: pretty logs, the request log, Server-Timing and the cache status header", () => {
  expect(sectionDefaults(SERVER_CONFIG)).toMatchObject({
    logFormat: "json",
    requestLog: false,
    serverTiming: false,
    cache: { profiles: {}, defaults: {}, statusHeader: false },
  })
  expect(sectionDefaults(SERVER_CONFIG, true)).toMatchObject({
    logFormat: "pretty",
    requestLog: true,
    serverTiming: true,
    cache: { profiles: {}, defaults: {}, statusHeader: true },
  })
})

test("a server key with no default is left out of the defaults", () => {
  const defaults = sectionDefaults(SERVER_CONFIG)
  for (const name of ["requestIP", "https", "unix", "http2", "http3", "fallbackProxy"])
    expect(name in defaults).toBe(false)
})

test("the server checks run in declaration order and read the keys they depend on from the whole config", () => {
  const server = { logFormat: "text", trustProxy: "yes", csp: { report: true }, http3: true, unix: "/a.sock" }
  const problems: string[] = []
  sectionProblems("server", SERVER_CONFIG, server, { app: { baseURL: "/a;b/" }, server }, problems)
  expect(problems).toEqual([
    `server.trustProxy must be a boolean (got "yes")`,
    "server.http3 and server.unix cannot both be set: HTTP/3 listens on UDP and a Unix socket has no port",
    `app.baseURL "/a;b/" holds ";", which cannot go into the report-uri of server.csp.report`,
    `server.logFormat must be one of "json", "pretty", false (got "text")`,
  ])
})

test("the devServer defaults are the same under hamur dev and in a build, and https has none", () => {
  expect(sectionDefaults(DEV_SERVER_CONFIG, true)).toEqual(sectionDefaults(DEV_SERVER_CONFIG))
  expect(sectionDefaults(DEV_SERVER_CONFIG)).toMatchObject({
    port: 3000,
    host: "localhost",
    open: false,
    indicator: { position: "bottom-left" },
    hydrationMismatch: "overlay",
    watch: { poll: false },
  })
  expect("https" in sectionDefaults(DEV_SERVER_CONFIG)).toBe(false)
})

test("the devServer checks run in declaration order and name the key's full path", () => {
  const devServer = { warmup: ["about"], port: 70000, watch: { poll: 10 }, indicator: { position: "top" } }
  const problems: string[] = []
  sectionProblems("devServer", DEV_SERVER_CONFIG, devServer, { devServer }, problems)
  expect(problems).toEqual([
    "devServer.port must be an integer from 0 to 65535 (got 70000)",
    `devServer.indicator.position must be "bottom-left" or "bottom-right" (got "top")`,
    `devServer.warmup entry "about" must start with "/"`,
    "devServer.watch.poll must be an integer of at least 50 milliseconds or false (got 10)",
  ])
})

test("routes and cacheKey are the prerender keys with no default", () => {
  const defaults = sectionDefaults(PRERENDER_CONFIG)
  for (const name of ["routes", "cacheKey"]) expect(name in defaults).toBe(false)
  expect(defaults).toMatchObject({
    concurrency: 8,
    workers: 1,
    conflict: "warn",
    format: "directory",
    errorPages: [404],
  })
})

test("prerender.format reads app.trailingSlash from the whole config", () => {
  const prerender = { format: "file", conflict: "stop" }
  const problems: string[] = []
  sectionProblems("prerender", PRERENDER_CONFIG, prerender, { app: { trailingSlash: "always" }, prerender }, problems)
  expect(problems).toEqual([
    `prerender.conflict must be one of "error", "warn", "ignore" (got "stop")`,
    'prerender.format "file" cannot be used with app.trailingSlash "always"',
  ])
})

test("experimental.islandLibraries reads the framework from the whole config", () => {
  const experimental = { islandLibraries: ["react"], mcp: "yes" }
  const problems: string[] = []
  sectionProblems("experimental", EXPERIMENTAL_CONFIG, experimental, { framework: "react", experimental }, problems)
  expect(problems).toEqual([
    "experimental.islandLibraries lists react, which is the framework; its islands are the files of app/islands/ outside the library folders",
    'experimental.mcp must be a boolean (got "yes")',
  ])
})

test("the react, typescript, serviceWorker, skewProtection and debug defaults", () => {
  expect(sectionDefaults(REACT_CONFIG)).toEqual({ strictMode: true })
  expect(sectionDefaults(TYPESCRIPT_CONFIG)).toEqual({ strict: true, typedPaths: true, openapi: {} })
  expect(sectionDefaults(SERVICE_WORKER_CONFIG)).toEqual({ register: true, dev: false, generate: false })
  expect(sectionDefaults(SKEW_PROTECTION_CONFIG)).toEqual({ keep: 0 })
  expect(sectionDefaults(DEBUG_CONFIG)).toEqual({ hooks: false, templates: false, modules: false })
})

test("a closed section reports a value that is not an object and then each key it does not declare", () => {
  const problems: string[] = []
  closedSectionProblems("react", REACT_CONFIG, 1, {}, problems)
  const react = { identifierPrefix: 1, rootOptions: {}, strictMode: "yes" }
  closedSectionProblems("react", REACT_CONFIG, react, { react }, problems)
  closedSectionProblems("debug", DEBUG_CONFIG, undefined, {}, problems)
  expect(problems).toEqual([
    "react must be an object (got 1)",
    "react.rootOptions is not an option",
    'react.strictMode must be a boolean (got "yes")',
    "react.identifierPrefix must be a string (got 1)",
  ])
})

test("skewProtection.keep reads app.buildAssetsDir from the whole config", () => {
  const skewProtection = { keep: 1 }
  const problems: string[] = []
  sectionProblems("skewProtection", SKEW_PROTECTION_CONFIG, skewProtection, { skewProtection }, problems)
  sectionProblems(
    "skewProtection",
    SKEW_PROTECTION_CONFIG,
    skewProtection,
    { app: { buildAssetsDir: "/" }, skewProtection },
    problems,
  )
  expect(problems).toEqual([
    'skewProtection.keep needs an app.buildAssetsDir below the root, such as "/_hamur/" (got "/")',
  ])
})

test("the preset section defaults", () => {
  expect(sectionDefaults(NODE_CONFIG)).toEqual({})
  expect(sectionDefaults(VERCEL_CONFIG)).toEqual({ functions: {}, config: {}, runtime: "node" })
  expect(sectionDefaults(NETLIFY_CONFIG)).toEqual({ functions: {}, config: {} })
  expect(sectionDefaults(CLOUDFLARE_CONFIG)).toEqual({ websocket: "durable", devBindings: true, observability: false })
  expect(sectionDefaults(CLOUDFLARE_PAGES_CONFIG)).toEqual({})
  expect(sectionDefaults(BUN_COMPILE_CONFIG)).toEqual({ name: "app" })
  expect(sectionDefaults(AWS_LAMBDA_CONFIG)).toEqual({ streaming: false })
  expect(sectionDefaults(FIREBASE_CONFIG)).toEqual({})
  expect(sectionDefaults(GITLAB_PAGES_CONFIG)).toEqual({ publicDir: false })
})

test("the node keys are checked in declaration order", () => {
  const node = { cluster: 0, maxConnections: 0, headersTimeout: "10", requestTimeout: -1 }
  const problems: string[] = []
  sectionProblems("node", NODE_CONFIG, node, { node }, problems)
  expect(problems).toEqual([
    "node.requestTimeout must be a non-negative integer in ms (got -1)",
    'node.headersTimeout must be a non-negative integer in ms (got "10")',
    "node.maxConnections must be a positive integer (got 0)",
    'node.cluster must be a positive integer or "auto" (got 0)',
  ])
})

test("the cloudflare keys report a bad value and leave keys they do not declare", () => {
  const cloudflare = {
    env: "",
    websocket: "pool",
    devBindings: "no",
    observability: 1,
    runWorkerFirst: ["api/*"],
    bindings: { DB: { id: "" }, KV: 1 },
    extra: 1,
  }
  const problems: string[] = []
  sectionProblems("cloudflare", CLOUDFLARE_CONFIG, cloudflare, { cloudflare }, problems)
  expect(problems).toEqual([
    'cloudflare.env must be a non-empty string (got "")',
    'cloudflare.websocket must be "durable" or "worker" (got "pool")',
    'cloudflare.devBindings must be a boolean (got "no")',
    "cloudflare.observability must be a boolean (got 1)",
    'cloudflare.runWorkerFirst must be true or an array of patterns that start with "/" or "!/" (got an array)',
    'cloudflare.bindings.DB.id must be a non-empty string (got "")',
    "cloudflare.bindings.KV must be an object (got 1)",
  ])
})

test("bunCompile, awsLambda, gitlabPages and firebase are closed sections", () => {
  const bunCompile = { target: "bun-linux", name: "a/b", extra: 1 }
  const awsLambda = { streaming: "yes", stream: true }
  const gitlabPages = { publicDir: "yes" }
  const firebase = { appHosting: { runCommand: "x", "bad-key": 1 }, hosting: {} }
  const config = { bunCompile, awsLambda, gitlabPages, firebase }
  const problems: string[] = []
  closedSectionProblems("bunCompile", BUN_COMPILE_CONFIG, bunCompile, config, problems)
  closedSectionProblems("awsLambda", AWS_LAMBDA_CONFIG, awsLambda, config, problems)
  closedSectionProblems("gitlabPages", GITLAB_PAGES_CONFIG, gitlabPages, config, problems)
  closedSectionProblems("firebase", FIREBASE_CONFIG, firebase, config, problems)
  closedSectionProblems("firebase", FIREBASE_CONFIG, { appHosting: [] }, config, problems)
  expect(problems).toEqual([
    "bunCompile.extra is not an option",
    'bunCompile.target "bun-linux" is not a Bun compile target',
    'bunCompile.name must be a file name without "/" or "\\" (got "a/b")',
    "awsLambda.stream is not an option",
    'awsLambda.streaming must be a boolean (got "yes")',
    'gitlabPages.publicDir must be a boolean (got "yes")',
    "firebase.hosting is not an option",
    "firebase.appHosting.runCommand is not an option: the build writes it",
    "firebase.appHosting.bad-key is not a key name (letters, digits and _)",
    "firebase.appHosting must be an object (got an array)",
  ])
})
