import { expect, test } from "bun:test"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import {
  APP_CONFIG,
  AUDIT_CONFIG,
  AWS_LAMBDA_CONFIG,
  BUILD_CONFIG,
  BUN_COMPILE_CONFIG,
  closedSectionProblems,
  CLOUDFLARE_CONFIG,
  CLOUDFLARE_PAGES_CONFIG,
  DEBUG_CONFIG,
  DEV_SERVER_CONFIG,
  DIR_CONFIG,
  EXPERIMENTAL_CONFIG,
  FIREBASE_CONFIG,
  FUTURE_CONFIG,
  GITLAB_PAGES_CONFIG,
  MARKDOWN_CONFIG,
  NETLIFY_CONFIG,
  NODE_CONFIG,
  PRERENDER_CONFIG,
  REACT_CONFIG,
  SERVER_CONFIG,
  SERVICE_WORKER_CONFIG,
  SKEW_PROTECTION_CONFIG,
  sectionDefaults,
  sectionProblems,
  SITE_CONFIG,
  TASKS_CONFIG,
  TOP_LEVEL_CONFIG,
  topLevelProblems,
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

test("the react, typescript, serviceWorker, skewProtection, audit and debug defaults", () => {
  expect(sectionDefaults(REACT_CONFIG)).toEqual({ strictMode: true })
  expect(sectionDefaults(TYPESCRIPT_CONFIG)).toEqual({ strict: true, typedPaths: true, openapi: {} })
  expect(sectionDefaults(SERVICE_WORKER_CONFIG)).toEqual({
    register: true,
    dev: false,
    generate: false,
    exclude: [],
  })
  expect(sectionDefaults(SKEW_PROTECTION_CONFIG)).toEqual({ keep: 0 })
  expect(sectionDefaults(AUDIT_CONFIG)).toEqual({ rules: [] })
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

test("the tasks, dir, site, future, markdown and top-level defaults", () => {
  expect(sectionDefaults(TASKS_CONFIG)).toEqual({ runOnStart: [] })
  expect(sectionDefaults(DIR_CONFIG)).toEqual({ pages: "pages", layouts: "layouts", middleware: "middleware" })
  expect(sectionDefaults(SITE_CONFIG)).toEqual({})
  expect(sectionDefaults(FUTURE_CONFIG)).toEqual({})
  expect(sectionDefaults(MARKDOWN_CONFIG)).toEqual({})
  expect(sectionDefaults(TOP_LEVEL_CONFIG)).toEqual({
    publicAssets: [],
    ssr: true,
    ignore: [],
    ignorePrefix: "_",
    agentRules: true,
    storage: {},
    devStorage: {},
    scheduledTasks: {},
    appId: "hamur",
    islands: false,
    logLevel: "info",
  })
})

test("the tasks keys are checked after the keys tasks does not declare: queue, then http, then runOnStart", () => {
  const tasks = {
    runOnStart: "nightly",
    http: { token: "secret", path: "/x" },
    queue: { name: "Jobs", topic: "x" },
    cron: 1,
  }
  const problems: string[] = []
  closedSectionProblems("tasks", TASKS_CONFIG, tasks, { tasks }, problems)
  closedSectionProblems("tasks", TASKS_CONFIG, { queue: { driver: "pg", table: "a-b", concurrency: 0 } }, {}, problems)
  expect(problems).toEqual([
    "tasks.cron is not an option",
    "tasks.queue.topic is not an option",
    'tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got "Jobs")',
    "tasks.http.path is not an option",
    'tasks.http.token must be env("NAME"); a token in the config file ends up in the repository',
    'tasks.runOnStart must be a list of task names (got "nightly")',
    'tasks.queue.driver must be "db" (got "pg")',
    'tasks.queue.table must be a table name of A-Z, a-z, 0-9 and _ (got "a-b")',
    "tasks.queue.concurrency must be a whole number from 1 (got 0)",
  ])
})

test("the dir keys are checked after the keys dir does not declare", () => {
  const problems: string[] = []
  closedSectionProblems("dir", DIR_CONFIG, { pages: ["app", "app"], layouts: " ", plugins: "p" }, {}, problems)
  closedSectionProblems("dir", DIR_CONFIG, { pages: [] }, {}, problems)
  expect(problems).toEqual([
    "dir.plugins is not an option",
    'dir.pages lists "app" twice',
    'dir.layouts must be a folder name (got " ")',
    "dir.pages must be a folder name or a non-empty array of folder names (got an array)",
  ])
})

test("the site keys are checked in declaration order, the tenants last", () => {
  const site = {
    tenants: [{ hosts: ["B.com"], url: "b.com" }],
    canonicalQuery: [""],
    headDefaults: "yes",
    env: "",
    url: "example.com",
    lang: "en",
  }
  const problems: string[] = []
  closedSectionProblems("site", SITE_CONFIG, site, { site }, problems)
  expect(problems).toEqual([
    "site.lang is not an option",
    'site.url "example.com" must be an origin such as "https://example.com" (app.baseURL adds the path)',
    'site.env must be a non-empty string (got "")',
    'site.headDefaults must be a boolean (got "yes")',
    "site.canonicalQuery must be an array of query parameter names (got an array)",
    'site.tenants[0].hosts[0] "B.com" must be a host name in lower case, without a port or wildcard',
    'site.tenants[0].url "b.com" must be an origin such as "https://b.com"',
  ])
})

test("the markdown keys are checked in declaration order and leave the keys they do not declare", () => {
  const markdown = { wordsPerMinute: 0, headingLinks: "append", html: "yes", autolinks: 1, mermaid: true }
  const problems: string[] = []
  sectionProblems("markdown", MARKDOWN_CONFIG, markdown, { markdown }, problems)
  expect(problems).toEqual([
    'markdown.html must be a boolean (got "yes")',
    "markdown.autolinks must be a boolean or { url?, www?, email? } (got 1)",
    'markdown.headingLinks must be false, "prepend" or "wrap" (got "append")',
    "markdown.wordsPerMinute must be a positive number (got 0)",
  ])
})

test("a top-level key is checked by its own name when the config sets it", () => {
  const problems: string[] = []
  topLevelProblems("publicAssets", {}, problems)
  topLevelProblems("publicAssets", { publicAssets: [{ dir: "assets", cache: true }] }, problems)
  expect(problems).toEqual(["publicAssets must be an array of { dir, baseURL?, maxAge? }"])
})

test("the top-level scalars are checked by their own names", () => {
  const config = {
    cacheDir: "",
    ssr: "streaming",
    redirects: "redirects.txt",
    ignore: ["", "dist/**"],
    ignorePrefix: "",
    agentRules: "yes",
    appId: "My-App",
    logLevel: "verbose",
    rootDir: 1,
  }
  const problems: string[] = []
  for (const name of Object.keys(config) as (keyof typeof config)[]) topLevelProblems(name, config, problems)
  topLevelProblems("ignore", { ignore: "dist" }, problems)
  expect(problems).toEqual([
    'cacheDir must be a non-empty string (got "")',
    'ssr must be true, false or "data-only" (got "streaming")',
    'redirects must name a .json or .csv file (got "redirects.txt")',
    'ignore entry "" is empty',
    'ignorePrefix must be a non-empty string (got "")',
    'agentRules must be a boolean (got "yes")',
    'appId must be lower-case letters, digits and "-", starting with a letter (got "My-App")',
    'logLevel must be one of "trace", "debug", "info", "warn", "error", "fatal", "silent" (got "verbose")',
    'ignore must be an array of glob strings (got "dist")',
  ])
})
