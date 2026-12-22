import { expect, test } from "bun:test"
import {
  createDefaults,
  resolveCsp,
  resolveETag,
  resolveOriginCheck,
  resolvePubsub,
  resolveSecurityHeaders,
} from "./defaults.ts"
import {
  appRuleNameProblems,
  configWarnings,
  isrCookieProblems,
  isrTenantProblems,
  moveExperimentalKeys,
  normalizePath,
  shellRuleProblems,
  unknownKeyWarnings,
  validateConfig,
} from "./validate.ts"
import { PERF_RULES, SEO_RULES } from "../shared/audit-rules.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { env } from "../shared/env-ref.ts"
import { memory, overlay, redis } from "../storage/index.ts"

test("normalizePath adds the leading and the trailing slash", () => {
  expect(["docs", "/docs", "docs/", "/docs/", "", "/", "a/b", "_hamur"].map(normalizePath)).toEqual([
    "/docs/",
    "/docs/",
    "/docs/",
    "/docs/",
    "/",
    "/",
    "/a/b/",
    "/_hamur/",
  ])
})

test("validateConfig accepts an empty config", () => {
  expect(validateConfig({})).toEqual([])
})

test("unknownKeyWarnings suggests a known key ignoring case or within edit distance 2; use is a key", () => {
  expect(unknownKeyWarnings(["runtimeconfig", "buidl", "use", "ssr", "zzzzzz"])).toEqual([
    diagnostic("HAMUR_W0196", `Unknown config key "runtimeconfig" (did you mean "runtimeConfig"?)`),
    diagnostic("HAMUR_W0196", `Unknown config key "buidl" (did you mean "build"?)`),
    diagnostic("HAMUR_W0196", `Unknown config key "zzzzzz"`),
  ])
})

test("build.assetsInclude entries are extensions without a dot that Bun has no loader for", () => {
  expect(validateConfig({ build: { assetsInclude: ["glb", "gltf", "mp42"] } } as never)).toEqual([])
  expect(validateConfig({ build: { assetsInclude: [".glb"] } } as never)).toEqual([
    `build.assetsInclude entries are extensions without a dot (got ".glb")`,
  ])
  expect(validateConfig({ build: { assetsInclude: ["GLB"] } } as never)).toEqual([
    `build.assetsInclude entries are extensions without a dot (got "GLB")`,
  ])
  expect(validateConfig({ build: { assetsInclude: ["json"] } } as never)).toEqual([
    `build.assetsInclude cannot list "json": Bun loads .json files itself; import one with ?url for its URL`,
  ])
  expect(validateConfig({ build: { assetsInclude: "glb" } } as never)).toEqual([
    `build.assetsInclude must be an array of extensions (got "glb")`,
  ])
})

test("build.assetsInlineLimit is a non-negative integer", () => {
  for (const value of [0, 1, 4096, 131072])
    expect(validateConfig({ build: { assetsInlineLimit: value } } as never)).toEqual([])
  for (const [value, shown] of [
    [-1, "-1"],
    [1.5, "1.5"],
    ["4k", '"4k"'],
  ] as const) {
    expect(validateConfig({ build: { assetsInlineLimit: value } } as never)).toEqual([
      `build.assetsInlineLimit must be a non-negative integer (got ${shown})`,
    ])
  }
})

test("tasks.queue is { name, binding? } with a queue name of at most 63 characters and a binding name", () => {
  for (const queue of [{ name: "jobs" }, { name: "0-mail_queue", binding: "MAIL_QUEUE" }, { name: "a".repeat(63) }])
    expect(validateConfig({ tasks: { queue } } as never)).toEqual([])
  expect(validateConfig({ tasks: { queue: { name: "Jobs" } } } as never)).toEqual([
    'tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got "Jobs")',
  ])
  expect(validateConfig({ tasks: { queue: { name: "-jobs" } } } as never)).toEqual([
    'tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got "-jobs")',
  ])
  expect(validateConfig({ tasks: { queue: { name: "a".repeat(64) } } } as never)).toEqual([
    `tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got "${"a".repeat(64)}")`,
  ])
  expect(validateConfig({ tasks: { queue: {} } } as never)).toEqual([
    "tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got undefined)",
  ])
  expect(validateConfig({ tasks: { queue: { name: "jobs", binding: "my-queue" } } } as never)).toEqual([
    'tasks.queue.binding must be a binding name of A-Z, a-z, 0-9 and _ (got "my-queue")',
  ])
  expect(validateConfig({ tasks: { queue: { name: "jobs", retries: 3 } } } as never)).toEqual([
    "tasks.queue.retries is not an option",
  ])
  expect(validateConfig({ tasks: { queue: "jobs" } } as never)).toEqual([
    'tasks.queue must be an object { name, binding? } (got "jobs")',
  ])
})

test('tasks.queue { driver: "db" } takes connection, table, concurrency and maxAttempts', () => {
  for (const queue of [
    { driver: "db" },
    { driver: "db", connection: "main", table: "jobs_queue", concurrency: 8, maxAttempts: 5 },
  ])
    expect(validateConfig({ tasks: { queue } } as never)).toEqual([])
  expect(
    validateConfig({
      tasks: { queue: { driver: "redis", name: "jobs", table: "jobs-queue", concurrency: 0, maxAttempts: 1.5 } },
    } as never),
  ).toEqual([
    "tasks.queue.name is not an option of the db driver",
    'tasks.queue.driver must be "db" (got "redis")',
    'tasks.queue.table must be a table name of A-Z, a-z, 0-9 and _ (got "jobs-queue")',
    "tasks.queue.concurrency must be a whole number from 1 (got 0)",
    "tasks.queue.maxAttempts must be a whole number from 1 (got 1.5)",
  ])
  expect(validateConfig({ tasks: { queue: { driver: "db", connection: "" } } } as never)).toEqual([
    'tasks.queue.connection must be a connection name of db.connections (got "")',
  ])
})

test("build.serverBundles maps branch ids to route patterns", () => {
  expect(
    validateConfig({ build: { serverBundles: { admin: ["/admin/**"], "blog-2": ["/blog", "/blog/*"] } } } as never),
  ).toEqual([])
  expect(validateConfig({ build: { serverBundles: { Admin: ["/admin/**"] } } } as never)).toEqual([
    "build.serverBundles.Admin must match /^[a-z][a-z0-9-]*$/",
  ])
  expect(validateConfig({ build: { serverBundles: { "2fa": ["/2fa"] } } } as never)).toEqual([
    "build.serverBundles.2fa must match /^[a-z][a-z0-9-]*$/",
  ])
  expect(validateConfig({ build: { serverBundles: ["/admin/**"] } } as never)).toEqual([
    "build.serverBundles must be an object of branch ids to page patterns (got an array)",
  ])
  expect(validateConfig({ build: { serverBundles: { admin: "/admin/**" } } } as never)).toEqual([
    'build.serverBundles.admin must be an array of route patterns (got "/admin/**")',
  ])
  expect(validateConfig({ build: { serverBundles: { admin: ["admin", "/a/**/b"] } } } as never)).toEqual([
    'build.serverBundles.admin: Route rule pattern "admin" must start with "/"',
    'build.serverBundles.admin: Route rule pattern "/a/**/b" may use "**" only as its last segment',
  ])
})

test("experimental.envExpansion and build.envPrefix fail as removed keys, each naming its replacement", () => {
  expect(validateConfig({ experimental: { envExpansion: true }, build: { envPrefix: "PUBLIC_" } } as never)).toEqual([
    'experimental.envExpansion was removed: write env("NAME") as the value',
    "build.envPrefix was removed: declare the variable in app/env.ts with public: true and static: true, and read import.meta.env.<NAME>",
  ])
  expect(configWarnings({ experimental: { envExpansion: false } } as never)).toEqual([])
})

test("build.keyedComposables fails as a removed key, whatever it holds", () => {
  const message = "build.keyedComposables was removed; pass the key in the call"
  expect(validateConfig({ build: { keyedComposables: [] } } as never)).toEqual([message])
  expect(
    validateConfig({
      build: { keyedComposables: [{ name: "useCart", source: "~/cart", argumentLength: 1 }] },
    } as never),
  ).toEqual([message])
  expect(validateConfig({ build: {} })).toEqual([])
})

test("appConfig fails as a removed key pointing at runtimeConfig.public, and is not an unknown key", () => {
  expect(validateConfig({ appConfig: { theme: "dark" } } as never)).toEqual([
    "appConfig: the app config was removed; move its keys under runtimeConfig.public in hamur.config.ts",
  ])
  expect(unknownKeyWarnings(["appConfig"])).toEqual([])
})

test("alias fails as a removed key pointing at package.json imports, and is not an unknown key", () => {
  expect(validateConfig({ alias: { "@components": "./app/components" } } as never)).toEqual([
    'alias was removed; add the entries to "imports" in package.json ("#name/*": "./path/*")',
  ])
  expect(validateConfig({ alias: {} } as never)).toHaveLength(1)
  expect(unknownKeyWarnings(["alias"])).toEqual([])
})

test("the { runtimeConfig } secret form fails wherever it stands, named once by its path; runtimeConfig holds app values", () => {
  expect(
    validateConfig({
      storage: { cache: { ...redis(), options: { url: { runtimeConfig: "redisUrl" } } } },
      tasks: { http: { token: { runtimeConfig: "tasksToken" } } },
      routeRules: { "/admin/**": { basicAuth: { username: "a", password: { runtimeConfig: "pw" } } } },
      runtimeConfig: { db: { runtimeConfig: "kept" } },
    } as never),
  ).toEqual([
    'storage.cache.options.url: { runtimeConfig } was removed; write env("NAME")',
    'tasks.http.token: { runtimeConfig } was removed; write env("NAME")',
    'routeRules["/admin/**"].basicAuth.password: { runtimeConfig } was removed; write env("NAME")',
  ])
})

test("build.importProtection.<side>.deny is an array of strings and RegExps", () => {
  expect(
    validateConfig({
      build: { importProtection: { client: { deny: ["pg", /^@internal\//] }, server: { deny: [] } } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ build: { importProtection: { client: { deny: "pg" } } } } as never)).toEqual([
    'build.importProtection.client.deny must be an array of strings and RegExps (got "pg")',
  ])
  expect(validateConfig({ build: { importProtection: { server: { deny: [1] } } } } as never)).toEqual([
    "build.importProtection.server.deny must be an array of strings and RegExps (got an array)",
  ])
  expect(validateConfig({ build: { importProtection: { client: true } } } as never)).toEqual([
    "build.importProtection.client must be an object (got true)",
  ])
})

test("server.securityHeaders is a boolean or an object of header names whose values are a string or false", () => {
  for (const value of [
    true,
    false,
    {},
    { "x-frame-options": false, "permissions-policy": "camera=()" },
    { "X-Frame-Options": "DENY" },
  ]) {
    expect(validateConfig({ server: { securityHeaders: value } } as never)).toEqual([])
  }
  expect(validateConfig({ server: { securityHeaders: { "x frame": "DENY" } } } as never)).toEqual([
    `server.securityHeaders["x frame"] is not a header name`,
  ])
  expect(validateConfig({ server: { securityHeaders: { "x-frame-options": 1 } } } as never)).toEqual([
    `server.securityHeaders["x-frame-options"] must be a string or false (got 1)`,
  ])
  expect(validateConfig({ server: { securityHeaders: { "x-a": true } } } as never)).toEqual([
    `server.securityHeaders["x-a"] must be a string or false (got true)`,
  ])
  expect(validateConfig({ server: { securityHeaders: { "x-a": "1\r\nset-cookie: a=b" } } } as never)).toEqual([
    `server.securityHeaders["x-a"] cannot contain a line break`,
  ])
  expect(validateConfig({ server: { securityHeaders: "on" } } as never)).toEqual([
    `server.securityHeaders must be a boolean or an object of header names (got "on")`,
  ])
})

test("server.csp is false or { mode, directives, strictDynamic, reportOnly }; a directive entry holds no ; , or control character", () => {
  for (const value of [
    false,
    {},
    {
      mode: "nonce",
      directives: { "script-src": ["'self'", "https://cdn.example"], "img-src": false },
      strictDynamic: false,
      reportOnly: true,
    },
  ]) {
    expect(validateConfig({ server: { csp: value } } as never)).toEqual([])
  }
  expect(validateConfig({ server: { csp: true } } as never)).toEqual([
    `server.csp must be false or an object such as { mode: "auto" } (got true)`,
  ])
  expect(validateConfig({ server: { csp: { mode: "strict", reports: true, strictDynamic: "yes" } } } as never)).toEqual(
    [
      "server.csp.reports is not an option; use mode, directives, strictDynamic, reportOnly, report, trustedTypes",
      `server.csp.mode must be one of "auto", "nonce", "hash" (got "strict")`,
      `server.csp.strictDynamic must be a boolean (got "yes")`,
    ],
  )
  expect(validateConfig({ server: { csp: { directives: { "script-src": ["x; y"] } } } } as never)).toEqual([
    `server.csp.directives["script-src"] entry "x; y" holds ";"`,
  ])
  expect(
    validateConfig({
      server: { csp: { directives: { "script-src": ["a,b"], "img-src": ["a\nb"], Script: [], "font-src": "self" } } },
    } as never),
  ).toEqual([
    `server.csp.directives["script-src"] entry "a,b" holds ","`,
    `server.csp.directives["img-src"] entry "a\\nb" holds a control character`,
    `server.csp.directives["Script"] is not a directive name: use lower-case letters and "-"`,
    `server.csp.directives["font-src"] must be an array of sources or false (got "self")`,
  ])
  expect(validateConfig({ server: { csp: { directives: { "script-src": false } } } } as never)).toEqual([
    `server.csp.directives["script-src"] cannot be false: the nonce or the hashes of the document's own scripts go into it; list at least "'self'"`,
  ])
  expect(validateConfig({ server: { csp: { directives: { "script-src": [] } } } } as never)).toEqual([
    `server.csp.directives["script-src"] cannot be empty: the nonce or the hashes of the document's own scripts go into it; list at least "'self'"`,
  ])
  expect(
    validateConfig({
      server: {
        csp: {
          directives: { "script-src": ["'none'"], "script-src-elem": ["'self'", "'NONE'"], "object-src": ["'none'"] },
        },
      },
    } as never),
  ).toEqual([
    `server.csp.directives["script-src"] cannot hold "'none'": the nonce or the hashes of the document's own scripts go into it, and any other source turns 'none' off; list at least "'self'"`,
    `server.csp.directives["script-src-elem"] cannot hold "'none'": the nonce or the hashes of the document's own scripts go into it, and any other source turns 'none' off; list at least "'self'"`,
  ])
  expect(
    configWarnings({ server: { csp: { directives: { "script-src": ["'self'"], "scrpt-src": [] } } } } as never),
  ).toEqual([
    diagnostic("HAMUR_W0192", `server.csp.directives["scrpt-src"] is not a CSP directive; it is sent as written`),
  ])
})

test("an own connect-src that does not allow the origin of app.cdnURL warns, since the client reads the chunk graph from there with fetch", () => {
  const warned = (connect: string[], cdnURL = "https://cdn.test/assets/") =>
    configWarnings({ app: { cdnURL }, server: { csp: { directives: { "connect-src": connect } } } } as never)
  expect(warned(["'self'", "https://api.test"])).toEqual([
    diagnostic(
      "HAMUR_W0261",
      `server.csp.directives["connect-src"] does not allow https://cdn.test, the origin of app.cdnURL: the client reads the chunk graph from there with fetch, and a blocked read reloads the page`,
    ),
  ])
  for (const allowed of [["'self'", "https://cdn.test"], ["https:"], ["*"]]) expect(warned(allowed)).toEqual([])
  expect(configWarnings({ app: { cdnURL: "https://cdn.test/" }, server: { csp: {} } } as never)).toEqual([])
  expect(configWarnings({ server: { csp: { directives: { "connect-src": ["'self'"] } } } } as never)).toEqual([])
  expect(configWarnings({ app: { cdnURL: "https://cdn.test/" }, server: { csp: false } } as never)).toEqual([])
})

test("server.csp resolves to the base policy with directives merged over it", () => {
  expect(resolveCsp(undefined)).toBe(false)
  expect(resolveCsp(false)).toBe(false)
  expect(
    resolveCsp({
      directives: { "script-src": ["'self'", "https://cdn.example"], "img-src": false, "connect-src": ["'self'"] },
    }),
  ).toEqual({
    mode: "auto",
    strictDynamic: true,
    reportOnly: false,
    report: false,
    trustedTypes: false,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'", "https://cdn.example"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "frame-ancestors": ["'self'"],
      "connect-src": ["'self'"],
    },
  })
})

test("server.csp.trustedTypes is a boolean or { policies } of Trusted Types policy names", () => {
  for (const value of [true, false, { policies: [] }, { policies: ["dompurify", "my-app#1", "a=b_c/d@e.f%"] }]) {
    expect(validateConfig({ server: { csp: { trustedTypes: value } } } as never)).toEqual([])
  }
  expect(validateConfig({ server: { csp: { trustedTypes: "on" } } } as never)).toEqual([
    `server.csp.trustedTypes must be a boolean or { policies: string[] } (got "on")`,
  ])
  expect(validateConfig({ server: { csp: { trustedTypes: ["dompurify"] } } } as never)).toEqual([
    `server.csp.trustedTypes must be a boolean or { policies: string[] } (got an array)`,
  ])
  expect(validateConfig({ server: { csp: { trustedTypes: { policy: ["a"] } } } } as never)).toEqual([
    "server.csp.trustedTypes.policy is not an option; use policies",
    "server.csp.trustedTypes.policies must be an array of policy names (got undefined)",
  ])
  expect(
    validateConfig({ server: { csp: { trustedTypes: { policies: ["'none'", "a b", "", 1] } } } } as never),
  ).toEqual([
    `server.csp.trustedTypes.policies entry "'none'" is not a Trusted Types policy name: use letters, digits and - # = _ / @ . %`,
    `server.csp.trustedTypes.policies entry "a b" is not a Trusted Types policy name: use letters, digits and - # = _ / @ . %`,
    `server.csp.trustedTypes.policies entry "" is not a Trusted Types policy name: use letters, digits and - # = _ / @ . %`,
    `server.csp.trustedTypes.policies entry 1 is not a Trusted Types policy name: use letters, digits and - # = _ / @ . %`,
  ])
})

test("the trusted-types directives are refused in directives, beside trustedTypes and require-trusted-types-for without it", () => {
  const beside = (name: string) =>
    `server.csp.directives[${JSON.stringify(name)}] cannot be set with server.csp.trustedTypes: Hamur writes it; list the app's own policies in server.csp.trustedTypes: { policies: [...] }`
  expect(
    validateConfig({
      server: { csp: { trustedTypes: true, directives: { "trusted-types": ["dompurify"] } } },
    } as never),
  ).toEqual([beside("trusted-types")])
  expect(
    validateConfig({
      server: {
        csp: {
          trustedTypes: { policies: [] },
          directives: { "require-trusted-types-for": ["'script'"], "trusted-types": false },
        },
      },
    } as never),
  ).toEqual([beside("require-trusted-types-for"), beside("trusted-types")])
  const alone = `server.csp.directives["require-trusted-types-for"] needs server.csp.trustedTypes: without it Hamur's client writes plain strings to the sinks it guards and the page does not render; set server.csp.trustedTypes: true`
  expect(
    validateConfig({ server: { csp: { directives: { "require-trusted-types-for": ["'script'"] } } } } as never),
  ).toEqual([alone])
  expect(
    validateConfig({
      server: { csp: { trustedTypes: false, directives: { "require-trusted-types-for": [] } } },
    } as never),
  ).toEqual([alone])
  expect(
    validateConfig({
      server: { csp: { directives: { "require-trusted-types-for": false, "trusted-types": ["a"] } } },
    } as never),
  ).toEqual([])
})

test("server.csp.trustedTypes resolves to the app's policy names, [] for true", () => {
  expect(resolveCsp({})).toMatchObject({ trustedTypes: false })
  expect(resolveCsp({ trustedTypes: true })).toMatchObject({ trustedTypes: [] })
  expect(resolveCsp({ trustedTypes: { policies: ["dompurify"] } })).toMatchObject({ trustedTypes: ["dompurify"] })
})

test("server.csp.report is a boolean, owns report-uri and report-to, and its URL holds nothing a header splits on", () => {
  expect(validateConfig({ server: { csp: { report: true } } } as never)).toEqual([])
  expect(validateConfig({ server: { csp: { report: "yes" } } } as never)).toEqual([
    `server.csp.report must be a boolean (got "yes")`,
  ])
  expect(
    validateConfig({
      server: { csp: { report: true, directives: { "report-uri": ["/mine"], "report-to": false } } },
    } as never),
  ).toEqual([
    `server.csp.directives["report-uri"] cannot be set with server.csp.report: Hamur writes it, toward its reports endpoint`,
    `server.csp.directives["report-to"] cannot be set with server.csp.report: Hamur writes it, toward its reports endpoint`,
  ])
  expect(validateConfig({ server: { csp: { directives: { "report-uri": ["/mine"] } } } } as never)).toEqual([])
  expect(validateConfig({ server: { csp: { report: true }, clientReports: { path: "/r;x" } } } as never)).toEqual([
    `server.clientReports.path "/r;x" holds ";", which cannot go into the report-uri of server.csp.report`,
  ])
  expect(resolveCsp({ report: true })).toMatchObject({
    report: "/_hamur/reports",
    directives: { "report-uri": ["/_hamur/reports"], "report-to": ["hamur"] },
  })
  expect(resolveCsp({ report: true }, "/app/r")).toMatchObject({
    report: "/app/r",
    directives: { "report-uri": ["/app/r"] },
  })
  expect(resolveCsp({ report: false })).toMatchObject({ report: false })
})

test("server.originCheck is a boolean or { allow } whose entries are origins", () => {
  for (const value of [
    true,
    false,
    {},
    { allow: [] },
    { allow: ["https://admin.example.com", "http://localhost:3000"] },
  ]) {
    expect(validateConfig({ server: { originCheck: value } } as never)).toEqual([])
  }
  expect(validateConfig({ server: { originCheck: { allow: ["https://a.example/x"] } } } as never)).toEqual([
    `server.originCheck.allow entry "https://a.example/x" must be an origin such as "https://a.example"`,
  ])
  expect(validateConfig({ server: { originCheck: { allow: ["https://a.example/"] } } } as never)).toEqual([
    `server.originCheck.allow entry "https://a.example/" must be an origin such as "https://a.example"`,
  ])
  expect(validateConfig({ server: { originCheck: { allow: ["null"] } } } as never)).toEqual([
    `server.originCheck.allow entry "null" must be an origin such as "https://admin.example.com"`,
  ])
  expect(validateConfig({ server: { originCheck: { allow: [1] } } } as never)).toEqual([
    `server.originCheck.allow entry 1 must be an origin such as "https://admin.example.com"`,
  ])
  expect(validateConfig({ server: { originCheck: { allow: "https://a.example" } } } as never)).toEqual([
    `server.originCheck.allow must be an array of origins (got "https://a.example")`,
  ])
  expect(validateConfig({ server: { originCheck: { allowed: [] } } } as never)).toEqual([
    `server.originCheck.allowed is not an option; use allow`,
  ])
  expect(validateConfig({ server: { originCheck: "strict" } } as never)).toEqual([
    `server.originCheck must be a boolean or { allow?: string[] } (got "strict")`,
  ])
})

test("routeRules[…].originCheck is { allow } whose entries are origins", () => {
  for (const value of [{ allow: [] }, { allow: ["https://appleid.apple.com"] }]) {
    expect(validateConfig({ routeRules: { "/auth/apple": { originCheck: value } } } as never)).toEqual([])
  }
  expect(
    validateConfig({
      routeRules: { "/auth/apple": { originCheck: { allow: ["https://appleid.apple.com/x"] } } },
    } as never),
  ).toEqual([
    `routeRules["/auth/apple"].originCheck.allow entry "https://appleid.apple.com/x" must be an origin such as "https://appleid.apple.com"`,
  ])
  expect(validateConfig({ routeRules: { "/auth/apple": { originCheck: true } } } as never)).toEqual([
    `routeRules["/auth/apple"].originCheck must be { allow: string[] } (got true)`,
  ])
  expect(
    validateConfig({ routeRules: { "/auth/apple": { originCheck: { allow: "https://appleid.apple.com" } } } } as never),
  ).toEqual([`routeRules["/auth/apple"].originCheck must be { allow: string[] } (got an object)`])
  expect(validateConfig({ routeRules: { "/auth/apple": { originCheck: { allow: [], extra: 1 } } } } as never)).toEqual([
    `routeRules["/auth/apple"].originCheck must be { allow: string[] } (got an object)`,
  ])
})

test("createDefaults turns both server.securityHeaders and server.originCheck on", () => {
  for (const dev of [false, true])
    expect(createDefaults(dev).server).toMatchObject({ securityHeaders: true, originCheck: true })
})

test("the resolved securityHeaders are the three defaults with the object merged over them, names in lower case", () => {
  const defaults = {
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-frame-options": "SAMEORIGIN",
  }
  expect(resolveSecurityHeaders(true)).toEqual(defaults)
  expect(resolveSecurityHeaders(false)).toEqual({})
  expect(resolveSecurityHeaders({ "X-Frame-Options": false, "Permissions-Policy": "camera=()" })).toEqual({
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=()",
  })
  expect(resolveSecurityHeaders({ "x-frame-options": "DENY" })).toEqual({ ...defaults, "x-frame-options": "DENY" })
  expect(resolveOriginCheck(true)).toEqual({ allow: [] })
  expect(resolveOriginCheck(false)).toBe(false)
  expect(resolveOriginCheck({ allow: ["https://idp.example"] })).toEqual({ allow: ["https://idp.example"] })
})

test("the typed keys of server.securityHeaders validate at load, each error naming the key", () => {
  const ok = {
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    permissionsPolicy: { camera: [], geolocation: ["self", "https://x.example"], fullscreen: ["*"] },
    crossOriginOpenerPolicy: "same-origin",
    crossOriginEmbedderPolicy: "credentialless",
  }
  for (const value of [
    { hsts: true },
    { hsts: false },
    { hsts: {} },
    { crossOriginOpenerPolicy: false, crossOriginEmbedderPolicy: false },
    ok,
  ])
    expect(validateConfig({ server: { securityHeaders: value } } as never)).toEqual([])
  const problems = (securityHeaders: unknown) => validateConfig({ server: { securityHeaders } } as never)
  expect(problems({ hsts: { preload: true } })).toEqual([
    "server.securityHeaders.hsts.preload needs maxAge of at least 31536000 and includeSubDomains: true",
  ])
  expect(problems({ hsts: { preload: true, includeSubDomains: true, maxAge: 86400 } })).toEqual([
    "server.securityHeaders.hsts.preload needs maxAge of at least 31536000 and includeSubDomains: true",
  ])
  expect(problems({ hsts: "max-age=1" })).toEqual([
    `server.securityHeaders.hsts must be a boolean or { maxAge?, includeSubDomains?, preload? } (got "max-age=1")`,
  ])
  expect(problems({ hsts: { maxAge: -1, subdomains: true, preload: "yes" } })).toEqual([
    "server.securityHeaders.hsts.subdomains is not an option; use maxAge, includeSubDomains, preload",
    "server.securityHeaders.hsts.maxAge must be an integer of seconds, 0 or more (got -1)",
    `server.securityHeaders.hsts.preload must be a boolean (got "yes")`,
  ])
  expect(problems({ permissionsPolicy: "camera=()" })).toEqual([
    `server.securityHeaders.permissionsPolicy must be an object of feature names such as { camera: [] } (got "camera=()")`,
  ])
  expect(problems({ permissionsPolicy: { Camera: [] } })).toEqual([
    `server.securityHeaders.permissionsPolicy["Camera"] is not a feature name: use lower-case letters, digits and "-"`,
  ])
  expect(problems({ permissionsPolicy: { camera: "self" } })).toEqual([
    `server.securityHeaders.permissionsPolicy["camera"] must be an array of "self", "*" or origins (got "self")`,
  ])
  expect(problems({ permissionsPolicy: { camera: ["'self'", "https://x.example/path"] } })).toEqual([
    `server.securityHeaders.permissionsPolicy["camera"] entry "'self'" must be "self", "*" or an origin such as "https://admin.example.com"`,
    `server.securityHeaders.permissionsPolicy["camera"] entry "https://x.example/path" must be "self", "*" or an origin such as "https://x.example"`,
  ])
  expect(problems({ crossOriginOpenerPolicy: "same-site" })).toEqual([
    `server.securityHeaders.crossOriginOpenerPolicy must be false or one of "same-origin", "same-origin-allow-popups", "noopener-allow-popups", "unsafe-none" (got "same-site")`,
  ])
  expect(problems({ crossOriginEmbedderPolicy: true })).toEqual([
    `server.securityHeaders.crossOriginEmbedderPolicy must be false or one of "require-corp", "credentialless", "unsafe-none" (got true)`,
  ])
})

test("hsts: true resolves to max-age=63072000 outside hamur dev and to nothing under it; permissionsPolicy serialises; a header-name string wins over a typed key", () => {
  const defaults = resolveSecurityHeaders(true)
  expect(resolveSecurityHeaders({ hsts: true })).toEqual({
    ...defaults,
    "strict-transport-security": "max-age=63072000",
  })
  expect(resolveSecurityHeaders({ hsts: true }, true)).toEqual(defaults)
  expect(
    resolveSecurityHeaders({ hsts: { maxAge: 31536000, includeSubDomains: true, preload: true } })[
      "strict-transport-security"
    ],
  ).toBe("max-age=31536000; includeSubDomains; preload")
  expect(resolveSecurityHeaders({ hsts: false })).toEqual(defaults)
  expect(resolveSecurityHeaders({ permissionsPolicy: { camera: [] } })["permissions-policy"]).toBe("camera=()")
  expect(
    resolveSecurityHeaders({
      permissionsPolicy: { camera: [], geolocation: ["self", "https://x.example"], fullscreen: ["*"] },
    })["permissions-policy"],
  ).toBe(`camera=(), geolocation=(self "https://x.example"), fullscreen=(*)`)
  expect(
    resolveSecurityHeaders({ crossOriginOpenerPolicy: "same-origin", crossOriginEmbedderPolicy: "require-corp" }),
  ).toEqual({
    ...defaults,
    "cross-origin-opener-policy": "same-origin",
    "cross-origin-embedder-policy": "require-corp",
  })
  expect(resolveSecurityHeaders({ crossOriginOpenerPolicy: false, crossOriginEmbedderPolicy: false })).toEqual(defaults)
  expect(
    resolveSecurityHeaders({
      crossOriginOpenerPolicy: false,
      "Cross-Origin-Opener-Policy": "same-origin",
      crossOriginEmbedderPolicy: false,
      "cross-origin-embedder-policy": false,
    }),
  ).toEqual({ ...defaults, "cross-origin-opener-policy": "same-origin" })
  expect(
    resolveSecurityHeaders({
      hsts: true,
      "Strict-Transport-Security": "max-age=60",
      permissionsPolicy: { camera: [] },
      "permissions-policy": "camera=(self)",
      crossOriginOpenerPolicy: "same-origin",
      "cross-origin-opener-policy": false,
    }),
  ).toEqual({
    ...defaults,
    "strict-transport-security": "max-age=60",
    "permissions-policy": "camera=(self)",
  })
})

test("server.maxRequestBodySize is a positive integer of bytes, not a size string", () => {
  expect(validateConfig({ server: { maxRequestBodySize: 1048576 } })).toEqual([])
  expect(validateConfig({ server: { maxRequestBodySize: "1mb" } } as never)).toEqual([
    `server.maxRequestBodySize must be a positive integer (got "1mb")`,
  ])
  expect(validateConfig({ server: { maxRequestBodySize: 0 } })).toEqual([
    "server.maxRequestBodySize must be a positive integer (got 0)",
  ])
  expect(createDefaults(false).server?.maxRequestBodySize).toBe(134217728)
})

test("the observability keys accept their documented values", () => {
  const server = {
    logLevel: "silent",
    logFormat: false,
    logRedact: ["ssn"],
    requestLog: { query: true, assets: false, skip: ["/health"] },
    requestIdHeader: "x-correlation-id",
    tracing: {
      sample: 0.1,
      trustIncoming: false,
      propagate: ["https://api.example.com"],
      serviceName: "shop",
      otlp: { endpoint: "https://otel.example.com/v1/traces", headers: { a: "b" }, timeout: 5000 },
      bodyTiming: true,
    },
    metrics: { interval: 1000, prometheus: { path: "/metrics", token: false } },
    serverTiming: true,
    clientReports: {
      path: "/reports",
      errors: true,
      vitals: 0.5,
      maxPerPage: 5,
      navigations: false,
      chunks: true,
      traces: true,
    },
  }
  expect(validateConfig({ server } as never)).toEqual([])
  for (const value of [true, false]) {
    expect(
      validateConfig({
        server: { requestLog: value, tracing: value, metrics: value, clientReports: value, serverTiming: value },
      } as never),
    ).toEqual([])
  }
  expect(
    validateConfig({
      server: {
        tracing: { propagate: false, otlp: false },
        metrics: { prometheus: true },
        clientReports: { vitals: false },
      },
    } as never),
  ).toEqual([])
})

test("each observability key names the bad value", () => {
  const problems = (server: Record<string, unknown>) => validateConfig({ server } as never)
  expect(problems({ logLevel: "verbose" })).toEqual([
    `server.logLevel must be one of "trace", "debug", "info", "warn", "error", "fatal", "silent" (got "verbose")`,
  ])
  expect(problems({ logFormat: "text" })).toEqual([
    `server.logFormat must be one of "json", "pretty", false (got "text")`,
  ])
  expect(problems({ logFormat: true })).toEqual([`server.logFormat must be one of "json", "pretty", false (got true)`])
  expect(problems({ logRedact: "ssn" })).toEqual([`server.logRedact must be an array of non-empty strings (got "ssn")`])
  expect(problems({ logRedact: ["ssn", ""] })).toEqual([
    `server.logRedact must be an array of non-empty strings (got an array)`,
  ])
  expect(problems({ requestIdHeader: "x request" })).toEqual([
    `server.requestIdHeader must be a header name (got "x request")`,
  ])
  expect(problems({ serverTiming: "on" })).toEqual([`server.serverTiming must be a boolean (got "on")`])
  expect(problems({ requestLog: "on" })).toEqual([
    `server.requestLog must be a boolean or { query?, assets?, skip? } (got "on")`,
  ])
  expect(problems({ requestLog: { queries: true, query: 1, skip: "/health" } })).toEqual([
    "server.requestLog.queries is not an option",
    "server.requestLog.query must be a boolean (got 1)",
    `server.requestLog.skip must be an array of path patterns (got "/health")`,
  ])
  expect(problems({ tracing: { sampel: 1 } })).toEqual(["server.tracing.sampel is not an option"])
  expect(problems({ tracing: { sample: 2 } })).toEqual(["server.tracing.sample must be a number from 0 to 1 (got 2)"])
  expect(problems({ tracing: { trustIncoming: "yes" } })).toEqual([
    `server.tracing.trustIncoming must be a boolean (got "yes")`,
  ])
  expect(problems({ tracing: { bodyTiming: 1 } })).toEqual(["server.tracing.bodyTiming must be a boolean (got 1)"])
  expect(problems({ tracing: { propagate: ["https://a.example/x"] } })).toEqual([
    `server.tracing.propagate entry "https://a.example/x" must be an origin such as "https://a.example"`,
  ])
  expect(problems({ tracing: { propagate: "all" } })).toEqual([
    `server.tracing.propagate must be a boolean or an array of origins (got "all")`,
  ])
  expect(problems({ tracing: { serviceName: 1 } })).toEqual(["server.tracing.serviceName must be a string (got 1)"])
  expect(problems({ tracing: { otlp: { endpoint: "grpc://otel:4317" } } })).toEqual([
    `server.tracing.otlp.endpoint must be an http: or https: URL (got "grpc://otel:4317")`,
  ])
  expect(problems({ tracing: { otlp: { url: "x", headers: { a: 1 }, timeout: 0 } } })).toEqual([
    "server.tracing.otlp.url is not an option",
    "server.tracing.otlp.headers must be an object of strings (got an object)",
    "server.tracing.otlp.timeout must be a positive integer in ms (got 0)",
  ])
  expect(problems({ tracing: { otlp: true } })).toEqual([
    "server.tracing.otlp must be false or { endpoint?, headers?, timeout? } (got true)",
  ])
  expect(problems({ metrics: 1 })).toEqual([
    "server.metrics must be a boolean or { interval?, prometheus?, otlp? } (got 1)",
  ])
  expect(problems({ metrics: { otlp: { endpoint: "grpc://otel:4317" } } })).toEqual([
    `server.metrics.otlp.endpoint must be an http: or https: URL (got "grpc://otel:4317")`,
  ])
  expect(problems({ metrics: { otlp: { url: "x", headers: { a: 1 }, timeout: 0 } } })).toEqual([
    "server.metrics.otlp.url is not an option",
    "server.metrics.otlp.headers must be an object of strings (got an object)",
    "server.metrics.otlp.timeout must be a positive integer in ms (got 0)",
  ])
  expect(problems({ metrics: { otlp: true } })).toEqual([
    "server.metrics.otlp must be false or { endpoint?, headers?, timeout? } (got true)",
  ])
  expect(problems({ logOtlp: { url: "x", endpoint: "grpc://otel:4317", batch: 0 } })).toEqual([
    "server.logOtlp.url is not an option",
    `server.logOtlp.endpoint must be an http: or https: URL (got "grpc://otel:4317")`,
    "server.logOtlp.batch must be a positive integer (got 0)",
  ])
  expect(problems({ logOtlp: 1 })).toEqual([
    "server.logOtlp must be a boolean or { endpoint?, headers?, timeout?, batch? } (got 1)",
  ])
  expect(
    problems({ logOtlp: { endpoint: "http://otel:4318/v1/logs", headers: { a: "b" }, timeout: 500, batch: 64 } }),
  ).toEqual([])
  expect(problems({ metrics: { interval: 10 } })).toEqual([
    "server.metrics.interval must be an integer of at least 1000 (got 10)",
  ])
  expect(problems({ metrics: { prometheus: { path: "metrics", token: "", port: 1 } } })).toEqual([
    "server.metrics.prometheus.port is not an option",
    `server.metrics.prometheus.path must be a path starting with "/" (got "metrics")`,
    `server.metrics.prometheus.token must be a non-empty string or false (got "")`,
  ])
  expect(
    problems({
      clientReports: {
        path: "reports",
        errors: 1,
        vitals: 2,
        maxPerPage: 0,
        navigations: "yes",
        chunks: 1,
        traces: "on",
      },
    }),
  ).toEqual([
    `server.clientReports.path must be a path starting with "/" (got "reports")`,
    "server.clientReports.errors must be a boolean (got 1)",
    `server.clientReports.navigations must be a boolean (got "yes")`,
    "server.clientReports.chunks must be a boolean (got 1)",
    `server.clientReports.traces must be a boolean (got "on")`,
    "server.clientReports.vitals must be a boolean or a number from 0 to 1 (got 2)",
    "server.clientReports.maxPerPage must be a positive integer (got 0)",
  ])
})

test("experimental is an object whose webmcp is a boolean; unknown keys warn with a hint", () => {
  expect(createDefaults(false).experimental).toEqual({
    webmcp: false,
    svelteAsync: false,
    reactCompiler: false,
    islandLibraries: [],
    runtimeBaseURL: false,
    mcp: false,
  })
  expect(validateConfig({ experimental: { webmcp: true } })).toEqual([])
  expect(validateConfig({ experimental: { webmcp: "yes" } } as never)).toEqual([
    `experimental.webmcp must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ experimental: 1 } as never)).toEqual(["experimental must be an object (got 1)"])
  expect(validateConfig({ experimental: { svelteAsync: 1 } } as never)).toEqual([
    "experimental.svelteAsync must be a boolean (got 1)",
  ])
  expect(validateConfig({ experimental: { reactCompiler: "yes" } } as never)).toEqual([
    `experimental.reactCompiler must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ experimental: { mcp: "yes" } } as never)).toEqual([
    `experimental.mcp must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ experimental: { mcp: true } })).toEqual([])
  expect(validateConfig({ islands: "yes" } as never)).toEqual([`islands must be a boolean (got "yes")`])
  expect(validateConfig({ framework: "html", islands: { libraries: ["react"] } } as never)).toEqual([
    "islands.libraries moved to experimental.islandLibraries, and the islands of each library to app/islands/<library>/",
  ])
  expect(
    validateConfig({
      framework: "react",
      experimental: { islandLibraries: ["vue", "svelte", "solid", "angular", "preact", "html"] },
    }),
  ).toEqual([])
  expect(validateConfig({ framework: "html", experimental: { islandLibraries: "react" } } as never)).toEqual([
    `experimental.islandLibraries must be an array of library names (got "react")`,
  ])
  expect(
    validateConfig({
      framework: "react",
      experimental: { islandLibraries: ["qwik", "vue", "vue", "react"] },
    } as never),
  ).toEqual([
    `experimental.islandLibraries lists "qwik"; use react, preact, vue, svelte, solid, angular, html`,
    "experimental.islandLibraries lists vue twice",
    "experimental.islandLibraries lists react, which is the framework; its islands are the files of app/islands/ outside the library folders",
  ])
  expect(unknownKeyWarnings(["experimental"])).toEqual([])
  expect(configWarnings({ experimental: { webmcpp: true, webmcp: true, zzzzzz: 1 } } as never)).toEqual([
    diagnostic("HAMUR_W0191", `Unknown experimental key "webmcpp" (did you mean "webmcp"?)`),
    diagnostic("HAMUR_W0191", `Unknown experimental key "zzzzzz"`),
  ])
  expect(configWarnings({ experimental: {} })).toEqual([])
})

test("typescript is an object whose typedPaths is a boolean, true by default", () => {
  expect(createDefaults(false).typescript).toEqual({ strict: true, typedPaths: true, openapi: {} })
  expect(validateConfig({ typescript: { typedPaths: false } })).toEqual([])
  expect(validateConfig({ typescript: "strict" } as never)).toEqual([`typescript must be an object (got "strict")`])
  expect(validateConfig({ typescript: { typedPaths: 1 } } as never)).toEqual([
    "typescript.typedPaths must be a boolean (got 1)",
  ])
  expect(validateConfig({ typescript: { nope: true } } as never)).toEqual(["typescript.nope is not an option"])
  expect(unknownKeyWarnings(["typescript"])).toEqual([])
})

test("typescript.openapi entries need a name, a file or https: source and an http(s) baseURL", () => {
  const entry = { source: "https://petstore.test/openapi.json", baseURL: "https://petstore.test" }
  expect(
    validateConfig({
      typescript: {
        openapi: { petstore: entry, local: { source: "docs/api.yaml", baseURL: "http://localhost:4000" } },
      },
    }),
  ).toEqual([])
  expect(validateConfig({ typescript: { openapi: { "Pet Store": entry } } })).toEqual([
    `typescript.openapi name "Pet Store" must be lower-case letters, digits and "-"`,
  ])
  expect(
    validateConfig({
      typescript: { openapi: { petstore: { source: "http://petstore.test/openapi.json", baseURL: "petstore" } } },
    }),
  ).toEqual([
    "typescript.openapi.petstore.source must be a file path or an https: URL",
    "typescript.openapi.petstore.baseURL must be an absolute http(s) URL",
  ])
})

test("markdown is a known key whose toc.depth is a range from 1 to 6", () => {
  expect(unknownKeyWarnings(["markdown"])).toEqual([])
  expect(
    validateConfig({ markdown: { html: true, autolinks: { www: false }, toc: { depth: [1, 6], searchDepth: 0 } } }),
  ).toEqual([])
  expect(validateConfig({ markdown: { toc: false } })).toEqual([])
  expect(validateConfig({ markdown: { toc: { depth: [3, 2] } } } as never)).toEqual([
    "markdown.toc.depth must be [from, to] with 1 <= from <= to <= 6 (got [3, 2])",
  ])
  expect(validateConfig({ markdown: { toc: { depth: 2 } } } as never)).toEqual([
    "markdown.toc.depth must be [from, to] with 1 <= from <= to <= 6 (got 2)",
  ])
  expect(validateConfig({ markdown: { html: "yes" } } as never)).toEqual([
    `markdown.html must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ markdown: { autolinks: { ftp: true } } } as never)).toEqual([
    "markdown.autolinks.ftp is not an option",
  ])
  expect(validateConfig({ markdown: [] } as never)).toEqual(["markdown must be an object (got an array)"])
})

test("markdown.highlight is false or { langs?, excludeLangs? } naming tokenizer languages", () => {
  expect(validateConfig({ markdown: { highlight: false } })).toEqual([])
  expect(
    validateConfig({ markdown: { highlight: { langs: ["ts", "TypeScript", "sh"], excludeLangs: ["vue"] } } }),
  ).toEqual([])
  expect(validateConfig({ markdown: { highlight: true } } as never)).toEqual([
    "markdown.highlight must be false or { langs?, excludeLangs?, theme? } (got true)",
  ])
  expect(validateConfig({ markdown: { highlight: { langs: [1] } } } as never)).toEqual([
    "markdown.highlight.langs[0] must be a language name (got 1)",
  ])
  expect(validateConfig({ markdown: { highlight: { excludeLangs: "ts" } } } as never)).toEqual([
    `markdown.highlight.excludeLangs must be an array of language names (got "ts")`,
  ])
  expect(validateConfig({ markdown: { highlight: { theme: { light: "github-light", dark: "hamur-dark" } } } })).toEqual(
    [],
  )
  expect(validateConfig({ markdown: { highlight: { theme: { light: "x" } } } })).toEqual([
    `markdown.highlight.theme.light "x" is not a theme (have: hamur-light, hamur-dark, github-light, github-dark)`,
  ])
  expect(validateConfig({ markdown: { highlight: { theme: { light: "hamur-light", dark: "night" } } } })).toEqual([
    `markdown.highlight.theme.dark "night" is not a theme (have: hamur-light, hamur-dark, github-light, github-dark)`,
  ])
  expect(validateConfig({ markdown: { highlight: { theme: "hamur-light" } } } as never)).toEqual([
    `markdown.highlight.theme must be { light, dark? } (got "hamur-light")`,
  ])
  expect(validateConfig({ markdown: { highlight: { theme: { dark: "hamur-dark" } } } } as never)).toEqual([
    `markdown.highlight.theme.light undefined is not a theme (have: hamur-light, hamur-dark, github-light, github-dark)`,
  ])
})

test("markdown.wordsPerMinute is a positive number", () => {
  expect(validateConfig({ markdown: { wordsPerMinute: 238 } })).toEqual([])
  expect(validateConfig({ markdown: { wordsPerMinute: 0 } })).toEqual([
    "markdown.wordsPerMinute must be a positive number (got 0)",
  ])
  expect(validateConfig({ markdown: { wordsPerMinute: "fast" } } as never)).toEqual([
    `markdown.wordsPerMinute must be a positive number (got "fast")`,
  ])
})

test("markdown.externalLinks is false or { target?, rel? }", () => {
  expect(validateConfig({ markdown: { externalLinks: false } })).toEqual([])
  expect(validateConfig({ markdown: { externalLinks: { target: "_blank", rel: ["noopener"] } } })).toEqual([])
  expect(validateConfig({ markdown: { externalLinks: true } } as never)).toEqual([
    "markdown.externalLinks must be false or { target?, rel? } (got true)",
  ])
  expect(validateConfig({ markdown: { externalLinks: { target: 1 } } } as never)).toEqual([
    "markdown.externalLinks.target must be a string (got 1)",
  ])
  expect(validateConfig({ markdown: { externalLinks: { rel: "noopener" } } } as never)).toEqual([
    `markdown.externalLinks.rel must be an array of strings (got "noopener")`,
  ])
})

test("markdown.headingLinks is false, prepend or wrap and headingLinkDepth lists depths from 1 to 6", () => {
  expect(validateConfig({ markdown: { headingLinks: "wrap", headingLinkDepth: [2, 3] } })).toEqual([])
  expect(validateConfig({ markdown: { headingLinks: true } } as never)).toEqual([
    `markdown.headingLinks must be false, "prepend" or "wrap" (got true)`,
  ])
  expect(validateConfig({ markdown: { headingLinkDepth: [0, 7] } } as never)).toEqual([
    "markdown.headingLinkDepth must be an array of heading depths from 1 to 6 (got an array)",
  ])
})

test("typescript.strict is a boolean and typescript.tsConfig an object", () => {
  expect(validateConfig({ typescript: { strict: false, tsConfig: { noUnusedLocals: true } } })).toEqual([])
  expect(validateConfig({ typescript: { strict: "yes" } } as never)).toEqual([
    `typescript.strict must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ typescript: { tsConfig: [] } } as never)).toEqual([
    "typescript.tsConfig must be an object (got an array)",
  ])
})

test("devServer.prefetch is a boolean, false by default", () => {
  expect(createDefaults(false).devServer?.prefetch).toBe(false)
  expect(validateConfig({ devServer: { prefetch: true } })).toEqual([])
  expect(validateConfig({ devServer: { prefetch: "yes" } } as never)).toEqual([
    `devServer.prefetch must be a boolean (got "yes")`,
  ])
})

test("devServer.hmr is a boolean, true by default", () => {
  expect(createDefaults(false).devServer?.hmr).toBe(true)
  expect(validateConfig({ devServer: { hmr: false } })).toEqual([])
  expect(validateConfig({ devServer: { hmr: "off" } } as never)).toEqual([
    `devServer.hmr must be a boolean (got "off")`,
  ])
})

test("devServer.timing is a boolean, true by default", () => {
  expect(createDefaults(false).devServer?.timing).toBe(true)
  expect(validateConfig({ devServer: { timing: false } })).toEqual([])
  expect(validateConfig({ devServer: { timing: 0 } } as never)).toEqual(["devServer.timing must be a boolean (got 0)"])
})

test('devServer.console is a boolean, "warn" or "error", true by default', () => {
  expect(createDefaults(false).devServer?.console).toBe(true)
  for (const value of [true, false, "warn", "error"] as const)
    expect(validateConfig({ devServer: { console: value } })).toEqual([])
  expect(validateConfig({ devServer: { console: "all" } } as never)).toEqual([
    `devServer.console must be true, false, "warn" or "error" (got "all")`,
  ])
})

test("devServer.ssrLogs is a boolean, true by default", () => {
  expect(createDefaults(false).devServer?.ssrLogs).toBe(true)
  expect(validateConfig({ devServer: { ssrLogs: false } })).toEqual([])
  expect(validateConfig({ devServer: { ssrLogs: "yes" } } as never)).toEqual([
    `devServer.ssrLogs must be a boolean (got "yes")`,
  ])
})

test("devServer.chromeWorkspace is a boolean, true by default", () => {
  expect(createDefaults(false).devServer?.chromeWorkspace).toBe(true)
  expect(validateConfig({ devServer: { chromeWorkspace: false } })).toEqual([])
  expect(validateConfig({ devServer: { chromeWorkspace: "yes" } } as never)).toEqual([
    `devServer.chromeWorkspace must be a boolean (got "yes")`,
  ])
})

test("devServer.slowWarning is a positive number or false, 4000 by default", () => {
  expect(createDefaults(false).devServer?.slowWarning).toBe(4000)
  for (const value of [1, 4000, 0.5, false] as const)
    expect(validateConfig({ devServer: { slowWarning: value } })).toEqual([])
  expect(validateConfig({ devServer: { slowWarning: -1 } })).toEqual([
    `devServer.slowWarning must be a positive number of milliseconds or false (got -1)`,
  ])
  expect(validateConfig({ devServer: { slowWarning: 0 } })).toEqual([
    `devServer.slowWarning must be a positive number of milliseconds or false (got 0)`,
  ])
  expect(validateConfig({ devServer: { slowWarning: true } } as never)).toEqual([
    `devServer.slowWarning must be a positive number of milliseconds or false (got true)`,
  ])
  expect(validateConfig({ devServer: { slowWarning: "4s" } } as never)).toEqual([
    `devServer.slowWarning must be a positive number of milliseconds or false (got "4s")`,
  ])
})

test("devServer.warmup is an array of paths starting with /, empty by default", () => {
  expect(createDefaults(false).devServer?.warmup).toEqual([])
  expect(validateConfig({ devServer: { warmup: [] } })).toEqual([])
  expect(validateConfig({ devServer: { warmup: ["/", "/about", "/blog/first?x=1"] } })).toEqual([])
  expect(validateConfig({ devServer: { warmup: "/" } } as never)).toEqual([
    `devServer.warmup must be an array of paths (got "/")`,
  ])
  expect(validateConfig({ devServer: { warmup: ["/", 1] } } as never)).toEqual([
    `devServer.warmup must be an array of paths (got ["/",1])`,
  ])
  expect(validateConfig({ devServer: { warmup: ["about", "//evil.example"] } })).toEqual([
    `devServer.warmup entry "about" must start with "/"`,
    `devServer.warmup entry "//evil.example" must start with "/"`,
  ])
})

test("devServer.logFetches is a boolean or { fullUrl }, true by default", () => {
  expect(createDefaults(false).devServer?.logFetches).toBe(true)
  for (const value of [true, false, { fullUrl: true }])
    expect(validateConfig({ devServer: { logFetches: value } })).toEqual([])
  expect(validateConfig({ devServer: { logFetches: "yes" } } as never)).toEqual([
    `devServer.logFetches must be a boolean or { fullUrl: boolean } (got "yes")`,
  ])
  expect(validateConfig({ devServer: { logFetches: { fullUrl: 1 } } } as never)).toEqual([
    `devServer.logFetches must be a boolean or { fullUrl: boolean } (got an object)`,
  ])
})

test("devServer.indicator is false or { position }, bottom-left by default", () => {
  expect(createDefaults(false).devServer?.indicator).toEqual({ position: "bottom-left" })
  for (const value of [false, { position: "bottom-right" }, { position: "bottom-left" }] as const)
    expect(validateConfig({ devServer: { indicator: value } })).toEqual([])
  expect(validateConfig({ devServer: { indicator: { position: "top" } } } as never)).toEqual([
    `devServer.indicator.position must be "bottom-left" or "bottom-right" (got "top")`,
  ])
})

test('devServer.hydrationMismatch is "overlay", "console" or false, "overlay" by default', () => {
  expect(createDefaults(false).devServer?.hydrationMismatch).toBe("overlay")
  for (const value of ["overlay", "console", false] as const)
    expect(validateConfig({ devServer: { hydrationMismatch: value } })).toEqual([])
  expect(validateConfig({ devServer: { hydrationMismatch: true } } as never)).toEqual([
    `devServer.hydrationMismatch must be "overlay", "console" or false (got true)`,
  ])
  expect(validateConfig({ devServer: { hydrationMismatch: "panel" } } as never)).toEqual([
    `devServer.hydrationMismatch must be "overlay", "console" or false (got "panel")`,
  ])
})

test("devServer.inspect is a boolean, false by default", () => {
  expect(createDefaults(false).devServer?.inspect).toBe(false)
  expect(validateConfig({ devServer: { inspect: true } })).toEqual([])
  expect(validateConfig({ devServer: { inspect: 1 } } as never)).toEqual([
    "devServer.inspect must be a boolean (got 1)",
  ])
})

test("devServer.mcp is a boolean, true by default", () => {
  expect(createDefaults(false).devServer?.mcp).toBe(true)
  expect(validateConfig({ devServer: { mcp: false } })).toEqual([])
  expect(validateConfig({ devServer: { mcp: "yes" } } as never)).toEqual([
    'devServer.mcp must be a boolean (got "yes")',
  ])
})

test("devServer.allowedHosts is true or an array of host names", () => {
  for (const value of [true, [], ["a.example.com", ".ngrok.app", "My-Box"]])
    expect(validateConfig({ devServer: { allowedHosts: value } } as never)).toEqual([])
  expect(validateConfig({ devServer: { allowedHosts: 3 } } as never)).toEqual([
    "devServer.allowedHosts must be true or an array of host names (got 3)",
  ])
  expect(validateConfig({ devServer: { allowedHosts: false } } as never)).toEqual([
    "devServer.allowedHosts must be true or an array of host names (got false)",
  ])
  expect(validateConfig({ devServer: { allowedHosts: ["a.example.com", ""] } } as never)).toEqual([
    "devServer.allowedHosts must be true or an array of host names (got an array)",
  ])
  for (const entry of ["https://a.example.com", "a.example.com:3000", "a.example.com/x"]) {
    expect(validateConfig({ devServer: { allowedHosts: [entry] } } as never)).toEqual([
      `devServer.allowedHosts entry ${JSON.stringify(entry)} must be a host name, such as "a.example.com" or ".example.com"`,
    ])
  }
})

test('app.hydrate is "full" or "islands"', () => {
  for (const hydrate of ["full", "islands"]) expect(validateConfig({ app: { hydrate } } as never)).toEqual([])
  expect(validateConfig({ app: { hydrate: "island" } } as never)).toEqual([
    'app.hydrate must be "full" or "islands" (got "island")',
  ])
})

test("app.teleportId, teleportTag and teleportAttrs are checked", () => {
  expect(
    validateConfig({
      app: { teleportId: "modals", teleportTag: "aside", teleportAttrs: { class: "x", "data-a:b": "1" } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ app: { teleportId: "" } } as never)).toEqual([
    'app.teleportId must be a non-empty string (got "")',
  ])
  expect(validateConfig({ app: { teleportTag: "di v" } } as never)).toEqual([
    'app.teleportTag must be an HTML tag name (got "di v")',
  ])
  expect(validateConfig({ app: { teleportAttrs: { id: "x" } } } as never)).toEqual([
    "app.teleportAttrs.id is set by app.teleportId",
  ])
  expect(validateConfig({ app: { teleportAttrs: { "a b": "x" } } } as never)).toEqual([
    'app.teleportAttrs key "a b" must be an attribute name',
  ])
  expect(validateConfig({ app: { teleportAttrs: { a: 1 } } } as never)).toEqual([
    "app.teleportAttrs.a must be a string (got 1)",
  ])
  expect(validateConfig({ app: { asyncData: true } } as never)).toEqual([
    "app.asyncData must be an object such as { pendingWhenIdle: true } (got true)",
  ])
  expect(validateConfig({ app: { asyncData: { pendingWhenIdle: "yes" } } } as never)).toEqual([
    'app.asyncData.pendingWhenIdle must be true or false (got "yes")',
  ])
  expect(validateConfig({ app: { teleportAttrs: [] } } as never)).toEqual([
    "app.teleportAttrs must be an object of strings (got an array)",
  ])
})

test("app.rootTag and rootAttrs are checked", () => {
  expect(validateConfig({ app: { rootTag: "main", rootAttrs: { class: "app", "data-a:b": "1" } } } as never)).toEqual(
    [],
  )
  expect(validateConfig({ app: { rootTag: "Main" } } as never)).toEqual([
    'app.rootTag must be an HTML tag name (got "Main")',
  ])
  expect(validateConfig({ app: { rootTag: 1 } } as never)).toEqual(["app.rootTag must be an HTML tag name (got 1)"])
  for (const tag of ["script", "img", "textarea", "body", "noscript"])
    expect(validateConfig({ app: { rootTag: tag } } as never)).toEqual([`app.rootTag "${tag}" cannot hold an app`])
  expect(validateConfig({ app: { rootAttrs: { id: "x" } } } as never)).toEqual([
    "app.rootAttrs.id is set by app.rootId",
  ])
  expect(validateConfig({ app: { rootAttrs: { "a b": "x" } } } as never)).toEqual([
    'app.rootAttrs key "a b" must be an attribute name',
  ])
  expect(validateConfig({ app: { rootAttrs: { a: 1 } } } as never)).toEqual([
    "app.rootAttrs.a must be a string (got 1)",
  ])
  expect(validateConfig({ app: { rootAttrs: [] } } as never)).toEqual([
    "app.rootAttrs must be an object of strings (got an array)",
  ])
})

test("a rule's cache.tags is an array of tags without Hamur's prefixes", () => {
  expect(validateConfig({ routeRules: { "/a": { cache: { tags: ["posts", "post-1"] } } } } as never)).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { cache: { tags: "posts" } } } } as never)).toEqual([
    'routeRules["/x"].cache.tags must be an array of tags (got "posts")',
  ])
  expect(validateConfig({ routeRules: { "/x": { cache: { tags: ["a,b", "path:/x"] } } } } as never)).toEqual([
    'routeRules["/x"].cache.tags: cache tag "a,b" must be 1 to 256 printable ASCII characters without spaces or commas',
    'routeRules["/x"].cache.tags: cache tag "path:/x" uses the reserved prefix "path:"; revalidatePath("/x") reaches it',
  ])
})

test("a rule's cache.maxResolveTime is a non-negative number of seconds", () => {
  for (const value of [0, 5, 0.5, Infinity])
    expect(validateConfig({ routeRules: { "/a": { cache: { maxResolveTime: value } } } } as never)).toEqual([])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxResolveTime: "30s" } } } } as never)).toEqual([
    'routeRules["/a"].cache.maxResolveTime must be a number of seconds, 0 or Infinity (got "30s")',
  ])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxResolveTime: -1 } } } } as never)).toEqual([
    'routeRules["/a"].cache.maxResolveTime must be a number of seconds, 0 or Infinity (got -1)',
  ])
})

test('a rule\'s basicAuth is false or a username with a password or env("NAME")', () => {
  const rule = (basicAuth: unknown) => validateConfig({ routeRules: { "/a/**": { basicAuth } } } as never)
  for (const value of [
    false,
    { username: "a", password: "b" },
    { username: "a", password: { "~env": "PW" }, realm: "Café" },
  ])
    expect(rule(value)).toEqual([])
  const shape = (got: string) => [
    `routeRules["/a/**"].basicAuth must be false or { username: string, password: string | env("NAME"), realm?: string } (got ${got})`,
  ]
  expect(rule(true)).toEqual(shape("true"))
  expect(rule({ username: "a" })).toEqual(shape("an object"))
  expect(rule({ username: "", password: "b" })).toEqual(shape("an object"))
  expect(rule({ username: "a", password: "" })).toEqual(shape("an object"))
  expect(rule({ username: "a", password: { "~env": 5 } })).toEqual(shape("an object"))
  expect(rule({ username: "a", password: "b", token: "c" })).toEqual(shape("an object"))
  expect(rule({ username: "a:b", password: "b" })).toEqual([
    `routeRules["/a/**"].basicAuth.username must not contain ":"`,
  ])
  expect(rule({ username: "a", password: "b", realm: 'x"y' })).toEqual([
    `routeRules["/a/**"].basicAuth.realm must not contain ", \\, a control character or a character above U+00FF`,
  ])
})

test("server.fallbackProxy is an absolute http: or https: URL, unset by default", () => {
  for (const url of ["https://legacy.example", "http://127.0.0.1:8080/app/"])
    expect(validateConfig({ server: { fallbackProxy: url } })).toEqual([])
  for (const [value, shown] of [
    ["legacy.example", '"legacy.example"'],
    ["/legacy", '"/legacy"'],
    ["ftp://legacy.example", '"ftp://legacy.example"'],
    [true, "true"],
  ] as const) {
    expect(validateConfig({ server: { fallbackProxy: value } } as never)).toEqual([
      `server.fallbackProxy must be an absolute http: or https: URL (got ${shown})`,
    ])
  }
  expect(createDefaults(false).server).not.toHaveProperty("fallbackProxy")
})

test("server.staticRoutesMax is a non-negative integer of bytes, 50 MiB by default", () => {
  expect(validateConfig({ server: { staticRoutesMax: 0 } })).toEqual([])
  expect(validateConfig({ server: { staticRoutesMax: "1mb" } } as never)).toEqual([
    `server.staticRoutesMax must be a non-negative integer of bytes (got "1mb")`,
  ])
  expect(validateConfig({ server: { staticRoutesMax: -1 } })).toEqual([
    "server.staticRoutesMax must be a non-negative integer of bytes (got -1)",
  ])
  expect(createDefaults(false).server?.staticRoutesMax).toBe(52428800)
})

test("a rule's bodyLimit is an integer of bytes up to server.maxRequestBodySize, its timeout seconds above 0", () => {
  const rule = (value: Record<string, unknown>, server: Record<string, unknown> = { maxRequestBodySize: 134217728 }) =>
    validateConfig({ server, routeRules: { "/upload/**": value } } as never)
  for (const value of [{ bodyLimit: 1 }, { bodyLimit: 134217728 }, { timeout: 0.5 }, { timeout: 86400 }])
    expect(rule(value)).toEqual([])
  expect(rule({ bodyLimit: 200000000 })).toEqual([
    'Route rule "/upload/**" bodyLimit 200000000 is above server.maxRequestBodySize 134217728; the platform refuses the body first',
  ])
  expect(rule({ bodyLimit: 200000000 }, { maxRequestBodySize: 300000000 })).toEqual([])
  for (const [value, got] of [
    [0, "0"],
    [1.5, "1.5"],
    ["1mb", '"1mb"'],
  ] as const) {
    expect(rule({ bodyLimit: value })).toEqual([
      `routeRules["/upload/**"].bodyLimit must be an integer of bytes from 1 to server.maxRequestBodySize (got ${got})`,
    ])
  }
  for (const [value, got] of [
    [0, "0"],
    [86401, "86401"],
    ["5s", '"5s"'],
  ] as const) {
    expect(rule({ timeout: value })).toEqual([
      `routeRules["/upload/**"].timeout must be a number of seconds above 0 and at most 86400 (got ${got})`,
    ])
  }
})

test("server.allowedHosts is true or an array of host names", () => {
  for (const value of [true, [], ["a.example.com", ".example.org"]])
    expect(validateConfig({ server: { allowedHosts: value } } as never)).toEqual([])
  expect(validateConfig({ server: { allowedHosts: 3 } } as never)).toEqual([
    "server.allowedHosts must be true or an array of host names (got 3)",
  ])
  expect(validateConfig({ server: { allowedHosts: ["https://a.example.com"] } } as never)).toEqual([
    'server.allowedHosts entry "https://a.example.com" must be a host name, such as "a.example.com" or ".example.com"',
  ])
})

test("app.linkProtocols is an array of URL schemes without a colon", () => {
  for (const value of [[], ["https"], ["HTTP", "web+hamur", "x-y.z"]])
    expect(validateConfig({ app: { linkProtocols: value } } as never)).toEqual([])
  expect(validateConfig({ app: { linkProtocols: ["https:"] } } as never)).toEqual([
    'app.linkProtocols must be an array of URL schemes without ":" (got "https:")',
  ])
  expect(validateConfig({ app: { linkProtocols: ["1x"] } } as never)).toEqual([
    'app.linkProtocols must be an array of URL schemes without ":" (got "1x")',
  ])
  expect(validateConfig({ app: { linkProtocols: "https" } } as never)).toEqual([
    'app.linkProtocols must be an array of URL schemes without ":" (got "https")',
  ])
})

test("a storage mount named assets:* is refused", () => {
  expect(validateConfig({ storage: { cache: memory() } })).toEqual([])
  expect(validateConfig({ storage: { "assets:x": memory() } })).toEqual([
    'storage mount "assets:x": names starting with assets: are server assets (addServerAssets)',
  ])
})

test('a mount\'s encrypt is env("NAME") only', () => {
  expect(validateConfig({ storage: { s: memory({ encrypt: env("STORAGE_KEY") }) } })).toEqual([])
  expect(validateConfig({ devStorage: { s: { ...memory(), options: { encrypt: "k".repeat(32) } } } })).toEqual([
    'devStorage.s.encrypt must be env("NAME"); a key in the config file ends up in the repository',
  ])
  const layers = (encrypt: unknown) => ({
    storage: {
      s: overlay({ layers: [memory(), overlay({ layers: [{ ...memory(), options: { encrypt } }] })] }),
    },
  })
  expect(validateConfig(layers("k".repeat(32)))).toEqual([
    "storage.s layer 2.1: encrypt goes on the mount, not on a layer",
  ])
  expect(validateConfig(layers(env("STORAGE_KEY")))).toEqual([
    "storage.s layer 2.1: encrypt goes on the mount, not on a layer",
  ])
})

test("a mount that is not a hamur/storage call fails at load, naming the call that replaces it", () => {
  expect(
    validateConfig({
      storage: {
        cache: { driver: "redis", url: "redis://cache" },
        kv: { driver: "cloudflare-kv", binding: "KV" },
        off: { driver: "null" },
        sessions: { driver: "db" },
        mine: { driver: "./server/drivers/mine.ts" },
        plain: "memory",
        layered: { ...overlay({ layers: [memory()] }), options: { layers: [memory(), { driver: "fs", base: "x" }] } },
      },
      devStorage: { cache: { driver: "fs", base: ".data" } },
    } as never),
  ).toEqual([
    'storage.cache: { driver: "redis" } was removed; write redis({ … }) from "hamur/storage"',
    'storage.kv: { driver: "cloudflare-kv" } was removed; write cloudflareKV({ … }) from "hamur/storage"',
    'storage.off: { driver: "null" } was removed; write nullDriver({ … }) from "hamur/storage"',
    'storage.sessions: { driver: "db" } was removed; write dbStorage({ … }) from "@hamur/db/storage"',
    'storage.mine: { driver: "./server/drivers/mine.ts" } was removed; write defineStorageDriver({ driver: "./server/drivers/mine.ts", presets: [ … ] })({ … }) from "hamur/storage"',
    'storage.plain must be a storage driver call such as memory() from "hamur/storage" (got "memory")',
    'storage.layered layer 2: { driver: "fs" } was removed; write fs({ … }) from "hamur/storage"',
    'devStorage.cache: { driver: "fs" } was removed; write fs({ … }) from "hamur/storage"',
  ])
})

test("routeRules and each of its rules must be objects", () => {
  expect(validateConfig({ routeRules: { "/x": true } } as never)).toEqual([
    `routeRules["/x"] must be an object (got true)`,
  ])
  expect(validateConfig({ routeRules: [] } as never)).toEqual([
    "routeRules must be an object of patterns to rules (got an array)",
  ])
})

test("app.prefetchPreloadTags must be a boolean", () => {
  expect(validateConfig({ app: { prefetchPreloadTags: 1 } } as never)).toEqual([
    "app.prefetchPreloadTags must be a boolean (got 1)",
  ])
  expect(validateConfig({ app: { prefetchPreloadTags: true } })).toEqual([])
})

test("devServer.handlers is an array of { route, handler } with a route starting with /", () => {
  expect(createDefaults(false).devServer?.handlers).toEqual([])
  expect(validateConfig({ devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } })).toEqual([])
  expect(validateConfig({ devServer: { handlers: [{ route: "mock", handler: "./dev/mock.ts" }] } })).toEqual([
    `devServer.handlers[0].route "mock" must start with "/"`,
  ])
  expect(validateConfig({ devServer: { handlers: [{ route: "/a", handler: 3 }] } } as never)).toEqual([
    "devServer.handlers[0].handler must be a file path (got 3)",
  ])
  expect(validateConfig({ devServer: { handlers: [{ route: "/a", handler: "x.ts", other: 1 }] } } as never)).toEqual([
    "devServer.handlers[0].other is not an option",
  ])
  expect(validateConfig({ devServer: { handlers: "x" } } as never)).toEqual([
    `devServer.handlers must be an array of { route, handler } (got "x")`,
  ])
})

test("appLayout is a name or false", () => {
  for (const rule of [{ appLayout: "wide" }, { appLayout: false }]) {
    expect(validateConfig({ routeRules: { "/admin/**": rule } } as never)).toEqual([])
  }
  const at = 'routeRules["/admin/**"]'
  expect(validateConfig({ routeRules: { "/admin/**": { appLayout: true } } } as never)).toEqual([
    `${at}.appLayout must be a layout name or false (got true)`,
  ])
  expect(validateConfig({ routeRules: { "/admin/**": { appLayout: "" } } } as never)).toEqual([
    `${at}.appLayout must be a layout name or false (got "")`,
  ])
})

test("appMiddleware is removed, in any form, and the message names the folder config of the pattern", () => {
  for (const value of ["auth", ["auth"], { auth: false }, undefined]) {
    expect(validateConfig({ routeRules: { "/admin/**": { appMiddleware: value } } } as never)).toEqual([
      'routeRules["/admin/**"].appMiddleware was removed; put the middleware in app/pages/admin/_meta.ts',
    ])
  }
  for (const [pattern, folder] of [
    ["/**", "app/pages/_meta.ts"],
    ["/", "app/pages/_meta.ts"],
    ["/users/:id/**", "app/pages/users/[id]/_meta.ts"],
    ["/docs/*/edit", "app/pages/docs/_meta.ts"],
    ["/blog", "app/pages/blog/_meta.ts"],
  ]) {
    expect(validateConfig({ routeRules: { [pattern]: { appMiddleware: "auth" } } } as never)).toEqual([
      `routeRules[${JSON.stringify(pattern)}].appMiddleware was removed; put the middleware in ${folder}`,
    ])
  }
})

test("the appMiddleware message names the folder config in the configured srcDir and first dir.pages folder", () => {
  const rule = { "/admin/**": { appMiddleware: "auth" } }
  for (const [config, file] of [
    [{ srcDir: "src", dir: { pages: ["views", "more"] } }, "src/views/admin/_meta.ts"],
    [{ srcDir: "./site/", dir: { pages: "routes" } }, "site/routes/admin/_meta.ts"],
    [{ dir: { pages: "screens" } }, "app/screens/admin/_meta.ts"],
  ] as const) {
    expect(validateConfig({ ...config, routeRules: rule } as never)).toEqual([
      `routeRules["/admin/**"].appMiddleware was removed; put the middleware in ${file}`,
    ])
  }
})

test("an appLayout name no file has fails at build", () => {
  const layouts = ["default", "wide"]
  expect(appRuleNameProblems({ "/admin/**": { appLayout: "wide" }, "/q/**": { appLayout: false } }, layouts)).toEqual(
    [],
  )
  expect(appRuleNameProblems({ "/admin/**": { appLayout: "huge" } }, layouts)).toEqual([
    'routeRules["/admin/**"].appLayout names "huge", which is not in app/layouts',
  ])
})

test("dir takes folder names, pages one or a list of them", () => {
  for (const dir of [
    { pages: "routes" },
    { pages: ["pages", "admin-pages"], layouts: "views", middleware: "guards" },
    createDefaults(false).dir,
  ])
    expect(validateConfig({ dir } as never)).toEqual([])
  expect(validateConfig({ dir: "pages" } as never)).toEqual([
    'dir must be an object { pages?, layouts?, middleware? } (got "pages")',
  ])
  expect(validateConfig({ dir: { pages: 3, layouts: "", views: "x" } } as never)).toEqual([
    "dir.views is not an option",
    "dir.pages must be a folder name or a non-empty array of folder names (got 3)",
    'dir.layouts must be a folder name (got "")',
  ])
  expect(validateConfig({ dir: { pages: [] } } as never)).toEqual([
    "dir.pages must be a folder name or a non-empty array of folder names (got an array)",
  ])
  expect(validateConfig({ dir: { pages: ["pages", "pages"] } } as never)).toEqual(['dir.pages lists "pages" twice'])
})

test("routeRules[…].rewrite is a string; its target is checked by the preset check", () => {
  expect(validateConfig({ routeRules: { "/old/**": { rewrite: "/new/**" } } } as never)).toEqual([])
  expect(validateConfig({ routeRules: { "/old": { rewrite: 5 } } } as never)).toEqual([
    `routeRules["/old"].rewrite must be an app path string (got 5)`,
  ])
})

test("app.pageTransition and app.layoutTransition are false or { name, mode?, appear?, duration? }", () => {
  expect(
    validateConfig({
      app: {
        pageTransition: false,
        layoutTransition: { name: "fade", mode: "out-in", appear: true, duration: { enter: 200, leave: 100 } },
      },
    }),
  ).toEqual([])
  expect(validateConfig({ app: { pageTransition: { name: "page", duration: 0 } } })).toEqual([])
  expect(validateConfig({ app: { pageTransition: "fade" } } as never)).toEqual([
    'app.pageTransition must be false or { name, mode?, appear?, duration? } (got "fade")',
  ])
  expect(validateConfig({ app: { layoutTransition: true } } as never)).toEqual([
    "app.layoutTransition must be false or { name, mode?, appear?, duration? } (got true)",
  ])
  expect(validateConfig({ app: { pageTransition: { mode: "out-in" } } } as never)).toEqual([
    "app.pageTransition must be false or { name, mode?, appear?, duration? } (got an object)",
  ])
  expect(validateConfig({ app: { pageTransition: { name: "x", mode: "both" } } } as never)).toEqual([
    'app.pageTransition.mode must be "out-in", "in-out" or "default" (got "both")',
  ])
  expect(validateConfig({ app: { pageTransition: { name: "x", appear: "yes" } } } as never)).toEqual([
    'app.pageTransition.appear must be a boolean (got "yes")',
  ])
  expect(validateConfig({ app: { layoutTransition: { name: "x", duration: "1s" } } } as never)).toEqual([
    'app.layoutTransition.duration must be a number of milliseconds or { enter, leave } (got "1s")',
  ])
  expect(validateConfig({ app: { layoutTransition: { name: "x", duration: { enter: 1 } } } } as never)).toEqual([
    "app.layoutTransition.duration must be a number of milliseconds or { enter, leave } (got an object)",
  ])
})

test('app.viewTransition is true, false, "always" or { enabled?, types? }', () => {
  for (const value of [
    true,
    false,
    "always",
    {},
    { enabled: "always" },
    { enabled: false, types: ["slide"] },
    { types: [] },
  ]) {
    expect(validateConfig({ app: { viewTransition: value as never } })).toEqual([])
  }
  expect(validateConfig({ app: {} })).toEqual([])
  expect(validateConfig({ app: { viewTransition: 1 } } as never)).toEqual([
    'app.viewTransition must be true, false, "always" or { enabled, types? } (got 1)',
  ])
  expect(validateConfig({ app: { viewTransition: "yes" } } as never)).toEqual([
    'app.viewTransition must be true, false, "always" or { enabled, types? } (got "yes")',
  ])
  expect(validateConfig({ app: { viewTransition: { enabled: "sometimes" } } } as never)).toEqual([
    'app.viewTransition must be true, false, "always" or { enabled, types? } (got an object)',
  ])
  expect(validateConfig({ app: { viewTransition: { types: "slide" } } } as never)).toEqual([
    'app.viewTransition.types must be an array of non-empty strings without whitespace, not "false"',
  ])
  for (const types of [["false"], ["a b"], [""], ["a\tb"]])
    expect(validateConfig({ app: { viewTransition: { types } } })).toEqual([
      'app.viewTransition.types must be an array of non-empty strings without whitespace, not "false"',
    ])
  expect(validateConfig({ app: { viewTransition: { types: [1] } } } as never)).toEqual([
    'app.viewTransition.types must be an array of non-empty strings without whitespace, not "false"',
  ])
})

test("app.navigation.focus is heading, root or none", () => {
  for (const focus of ["heading", "root", "none"] as const)
    expect(validateConfig({ app: { navigation: { focus } } })).toEqual([])
  expect(validateConfig({ app: { navigation: { focus: "h1" } } } as never)).toEqual([
    'app.navigation.focus must be "heading", "root" or "none" (got "h1")',
  ])
  expect(validateConfig({ app: { navigation: { focus: true } } } as never)).toHaveLength(1)
})

test("app.routeAnnouncer is false or { politeness?: polite, assertive or off }", () => {
  for (const routeAnnouncer of [
    false,
    {},
    { politeness: "polite" },
    { politeness: "assertive" },
    { politeness: "off" },
  ] as const)
    expect(validateConfig({ app: { routeAnnouncer } })).toEqual([])
  expect(validateConfig({ app: { routeAnnouncer: { politeness: "loud" } } } as never)).toEqual([
    'app.routeAnnouncer.politeness must be "polite", "assertive" or "off" (got "loud")',
  ])
  expect(validateConfig({ app: { routeAnnouncer: { politeness: true } } } as never)).toHaveLength(1)
  expect(validateConfig({ app: { routeAnnouncer: true } } as never)).toEqual([
    'app.routeAnnouncer must be false or an object such as { politeness: "polite" } (got true)',
  ])
  expect(validateConfig({ app: { routeAnnouncer: "polite" } } as never)).toHaveLength(1)
})

test("app.link takes class names, a rel, prefetch, prefetchOn and prefetchDelay", () => {
  const link = {
    activeClass: "a",
    exactActiveClass: "e",
    pendingClass: "p",
    prefetchedClass: "f",
    externalRelAttribute: false,
    prefetch: false,
    prefetchOn: { tap: true, render: false },
    prefetchDelay: 50,
  } as const
  expect(validateConfig({ app: { link } } as never)).toEqual([])
  for (const prefetchOn of ["interaction", "visibility", "tap", "render"] as const)
    expect(validateConfig({ app: { link: { prefetchOn, externalRelAttribute: "noreferrer" } } } as never)).toEqual([])
  expect(validateConfig({ app: { link: { prefetchOn: "hover" } } } as never)).toEqual([
    'app.link.prefetchOn must be "interaction", "visibility", "tap", "render" or an object of those keys (got "hover")',
  ])
  expect(validateConfig({ app: { link: { prefetchOn: { hover: true } } } } as never)).toEqual([
    'app.link.prefetchOn must be "interaction", "visibility", "tap", "render" or an object of those keys (got an object)',
  ])
  expect(validateConfig({ app: { link: { activeClass: 1 } } } as never)).toEqual([
    "app.link.activeClass must be a string (got 1)",
  ])
  expect(validateConfig({ app: { link: { externalRelAttribute: true } } } as never)).toEqual([
    "app.link.externalRelAttribute must be a string or false (got true)",
  ])
  expect(validateConfig({ app: { link: { prefetch: "yes" } } } as never)).toEqual([
    'app.link.prefetch must be true or false (got "yes")',
  ])
  expect(validateConfig({ app: { link: { prefetchDelay: -1 } } } as never)).toEqual([
    "app.link.prefetchDelay must be a finite number of milliseconds, 0 or more (got -1)",
  ])
  expect(validateConfig({ app: { link: "on" } } as never)).toEqual([
    'app.link must be an object such as { activeClass: "on" } (got "on")',
  ])
})

test("app.speculationRules is false or { prefetch?, prerender? }, each an eagerness or false", () => {
  for (const speculationRules of [
    false,
    {},
    { prefetch: "moderate" },
    { prerender: "conservative", prefetch: false },
    { prefetch: "eager", prerender: "immediate" },
  ] as const)
    expect(validateConfig({ app: { speculationRules } })).toEqual([])
  expect(validateConfig({ app: { speculationRules: { prerender: "soon" } } } as never)).toEqual([
    'app.speculationRules.prerender must be "conservative", "moderate", "eager", "immediate" or false (got "soon")',
  ])
  expect(validateConfig({ app: { speculationRules: { prefetch: true } } } as never)).toEqual([
    'app.speculationRules.prefetch must be "conservative", "moderate", "eager", "immediate" or false (got true)',
  ])
  expect(validateConfig({ app: { speculationRules: { preload: "eager" } } } as never)).toEqual([
    "app.speculationRules.preload is not an option; use prefetch or prerender",
  ])
  expect(validateConfig({ app: { speculationRules: true } } as never)).toEqual([
    'app.speculationRules must be false or an object such as { prefetch: "moderate" } (got true)',
  ])
})

test("routeRules[...].speculation is false only", () => {
  expect(validateConfig({ routeRules: { "/count/**": { speculation: false } } })).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { speculation: true } } } as never)).toEqual([
    'routeRules["/x"].speculation must be false (got true)',
  ])
})

test("routeRules[...].ensureStatic is a boolean", () => {
  expect(validateConfig({ routeRules: { "/x": { ensureStatic: true } } })).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { ensureStatic: "yes" } } } as never)).toEqual([
    'routeRules["/x"].ensureStatic must be a boolean (got "yes")',
  ])
})

test("app.htmlLimitedBots is a RegExp or false, and routeRules[...].stream a boolean", () => {
  for (const htmlLimitedBots of [false, /bot/i] as const)
    expect(validateConfig({ app: { htmlLimitedBots } })).toEqual([])
  expect(validateConfig({ app: { htmlLimitedBots: "bot" } } as never)).toEqual([
    'app.htmlLimitedBots must be a RegExp or false (got "bot")',
  ])
  expect(validateConfig({ app: { htmlLimitedBots: true } } as never)).toEqual([
    "app.htmlLimitedBots must be a RegExp or false (got true)",
  ])
  for (const stream of [true, false]) expect(validateConfig({ routeRules: { "/x": { stream } } })).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { stream: "yes" } } } as never)).toEqual([
    'routeRules["/x"].stream must be a boolean (got "yes")',
  ])
})

test("future is an object of flags; an unknown key logs one line naming the known keys", () => {
  expect(createDefaults(false).future).toEqual({})
  expect(validateConfig({ future: {} })).toEqual([])
  expect(validateConfig({ future: 1 } as never)).toEqual(["future must be an object (got 1)"])
  expect(unknownKeyWarnings(["future"])).toEqual([])
  expect(configWarnings({ future: {} })).toEqual([])
  expect(configWarnings({ future: { zzz: true } } as never)).toEqual([
    diagnostic("HAMUR_W0191", `Unknown future key "zzz"; known keys: none`),
  ])
})

test('appId defaults to "hamur" and is lower-case letters, digits and "-", starting with a letter', () => {
  expect(createDefaults(false).appId).toBe("hamur")
  for (const appId of ["hamur", "a", "shop-2", "b-"]) expect(validateConfig({ appId })).toEqual([])
  expect(validateConfig({ appId: "My App" })).toEqual([
    'appId must be lower-case letters, digits and "-", starting with a letter (got "My App")',
  ])
  for (const appId of ["", "2a", "-a", "a_b", "a.b"])
    expect(validateConfig({ appId })).toEqual([
      `appId must be lower-case letters, digits and "-", starting with a letter (got ${JSON.stringify(appId)})`,
    ])
  expect(validateConfig({ appId: 1 } as never)).toEqual([
    'appId must be lower-case letters, digits and "-", starting with a letter (got 1)',
  ])
  expect(unknownKeyWarnings(["appId"])).toEqual([])
  expect(
    validateConfig({
      appId: "a",
      app: { importMap: { "#a-chunk/x": "/x.js", "#hamur-css/app": "/y.css", "#b-chunk/x": "/z.js" } },
    } as never),
  ).toEqual([
    `app.importMap key "#a-chunk/x" is reserved for Hamur's chunks`,
    `app.importMap key "#hamur-css/app" is reserved for Hamur's chunks`,
  ])
})

test('routeRules[...].prerender is true, false or "shell", and "shell" needs islands', () => {
  for (const prerender of [true, false, "shell"] as const)
    expect(validateConfig({ routeRules: { "/x": { prerender } } })).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { prerender: "yes" } } } as never)).toEqual([
    'routeRules["/x"].prerender must be true, false or "shell" (got "yes")',
  ])
  const rules = {
    "/product/**": { prerender: "shell" as const },
    "/about": { prerender: true },
    "/list": [{ prerender: "shell" as const }],
  }
  const react = { name: "react", shells: true }
  expect(shellRuleProblems(rules, true, react)).toEqual([])
  expect(shellRuleProblems(rules, false, react)).toEqual([
    'routeRules["/product/**"].prerender: "shell" needs islands',
    'routeRules["/list"].prerender: "shell" needs islands',
  ])
  expect(shellRuleProblems({ "/product": { prerender: "shell" } }, true, { name: "vue" })).toEqual([
    'routeRules["/product"].prerender: "shell" needs an adapter whose Await writes a held value as its fallback; vue does not, so its render would wait for the value',
  ])
  expect(
    shellRuleProblems(
      {
        "/product": { prerender: "shell", headers: { "Cache-Control": "public, max-age=600" } },
        "/about": { prerender: true, headers: { "cache-control": "public" } },
      },
      true,
      react,
    ),
  ).toEqual([
    `routeRules["/product"].headers sets cache-control on a prerender: "shell" route; its answer holds the visitor's holes, so it is always private, no-store`,
  ])
})

test("app.streamTimeout is a positive integer of milliseconds", () => {
  for (const streamTimeout of [1, 10000]) expect(validateConfig({ app: { streamTimeout } })).toEqual([])
  expect(validateConfig({ app: { streamTimeout: 0 } })).toEqual([
    "app.streamTimeout must be a positive integer of milliseconds (got 0)",
  ])
  expect(validateConfig({ app: { streamTimeout: 1.5 } })).toEqual([
    "app.streamTimeout must be a positive integer of milliseconds (got 1.5)",
  ])
  expect(validateConfig({ app: { streamTimeout: "10s" } } as never)).toEqual([
    'app.streamTimeout must be a positive integer of milliseconds (got "10s")',
  ])
})

test("app.htmlLimitedBots refuses the g and y flags, whose test keeps state between requests", () => {
  expect(validateConfig({ app: { htmlLimitedBots: /bot/gi } })).toEqual([
    "app.htmlLimitedBots must not use the g or y flag, which makes each test start where the last one ended (got /bot/gi)",
  ])
  expect(validateConfig({ app: { htmlLimitedBots: /bot/y } })).toEqual([
    "app.htmlLimitedBots must not use the g or y flag, which makes each test start where the last one ended (got /bot/y)",
  ])
})

test("stream: true beside prerender, swr or cache on one pattern warns once; stream: false or alone does not", () => {
  expect(
    configWarnings({
      routeRules: {
        "/a": { stream: true, prerender: true, swr: 60 },
        "/b": { stream: true, swr: 60 },
        "/c": { stream: true, cache: { maxAge: 60 } },
        "/d": { stream: true },
        "/e": { stream: false, swr: 60 },
        "/f": { stream: true, swr: false },
        "/g": { stream: true, swr: 60, cache: false },
      },
    }),
  ).toEqual([
    diagnostic(
      "HAMUR_W0194",
      'routeRules["/a"].stream: true has no effect: the path is prerendered, and a prerendered page is written whole',
    ),
    diagnostic(
      "HAMUR_W0194",
      'routeRules["/b"].stream: true has no effect: the path is cached by swr, and a cached answer is buffered',
    ),
    diagnostic(
      "HAMUR_W0194",
      'routeRules["/c"].stream: true has no effect: the path is cached by cache, and a cached answer is buffered',
    ),
  ])
})

test("app.navigation.scrollKey is entry or path", () => {
  for (const scrollKey of ["entry", "path"] as const)
    expect(validateConfig({ app: { navigation: { scrollKey } } })).toEqual([])
  expect(validateConfig({ app: { navigation: { scrollKey: "url" } } } as never)).toEqual([
    'app.navigation.scrollKey must be "entry" or "path" (got "url")',
  ])
  expect(validateConfig({ app: { navigation: { scrollKey: true } } } as never)).toHaveLength(1)
})

test("app.navigation.repaint is a boolean", () => {
  for (const repaint of [true, false]) expect(validateConfig({ app: { navigation: { repaint } } })).toEqual([])
  for (const repaint of ["yes", 1, null])
    expect(validateConfig({ app: { navigation: { repaint } } } as never)).toEqual([
      `app.navigation.repaint must be a boolean (got ${repaint === null ? "null" : JSON.stringify(repaint)})`,
    ])
})

test("app.navigation.pendingMs and pendingMinMs are finite numbers of milliseconds, 0 or more", () => {
  for (const value of [{}, { pendingMs: 0 }, { pendingMs: 1000, pendingMinMs: 500 }, { pendingMinMs: 0 }]) {
    expect(validateConfig({ app: { navigation: value } })).toEqual([])
  }
  expect(validateConfig({ app: { navigation: { pendingMs: -1 } } })).toEqual([
    "app.navigation.pendingMs must be a finite number of milliseconds, 0 or more (got -1)",
  ])
  expect(validateConfig({ app: { navigation: { pendingMinMs: -1 } } })).toEqual([
    "app.navigation.pendingMinMs must be a finite number of milliseconds, 0 or more (got -1)",
  ])
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, "500", true]) {
    expect(validateConfig({ app: { navigation: { pendingMs: value } } } as never)).toHaveLength(1)
    expect(validateConfig({ app: { navigation: { pendingMinMs: value } } } as never)).toHaveLength(1)
  }
  expect(validateConfig({ app: { navigation: 5 } } as never)).toEqual([
    "app.navigation must be an object such as { pendingMs: 1000 } (got 5)",
  ])
})

test("app.keepalive is true, false or { max } with a positive integer max", () => {
  for (const keepalive of [true, false, {}, { max: 1 }, { max: 10 }] as const)
    expect(validateConfig({ app: { keepalive } })).toEqual([])
  expect(validateConfig({ app: { keepalive: { max: 0 } } })).toEqual([
    "app.keepalive.max must be a positive integer (got 0)",
  ])
  for (const max of [-1, 1.5, Number.NaN, "10"])
    expect(validateConfig({ app: { keepalive: { max } } } as never)).toEqual([
      `app.keepalive.max must be a positive integer (got ${typeof max === "string" ? JSON.stringify(max) : String(max)})`,
    ])
  expect(validateConfig({ app: { keepalive: 10 } } as never)).toEqual([
    "app.keepalive must be true, false or { max } (got 10)",
  ])
})

test('config ssr and a route rule ssr take true, false or "data-only"', () => {
  for (const ssr of [true, false, "data-only"] as const)
    expect(validateConfig({ ssr, routeRules: { "/chart": { ssr } } })).toEqual([])
  expect(validateConfig({ ssr: "data", routeRules: { "/chart": { ssr: 1 } } } as never)).toEqual([
    `ssr must be true, false or "data-only" (got "data")`,
    `routeRules["/chart"].ssr must be true, false or "data-only" (got 1)`,
  ])
})

test("a rule's cache and swr name a known profile; an unknown one is a load error", () => {
  expect(
    validateConfig({
      routeRules: { "/x": { cache: "hours" }, "/y": { swr: "days" }, "/z": { cache: { profile: "minutes" } } },
    } as never),
  ).toEqual([])
  expect(
    validateConfig({
      server: { cache: { profiles: { blog: { maxAge: 300 } } } },
      routeRules: { "/x": { swr: "blog" } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { cache: "hourz" } } } as never)).toEqual([
    'routeRules["/x"].cache: unknown profile "hourz"',
  ])
  expect(validateConfig({ routeRules: { "/x": { swr: "hourz" } } } as never)).toEqual([
    'routeRules["/x"].swr: unknown profile "hourz"',
  ])
  expect(validateConfig({ routeRules: { "/x": { cache: { profile: "hourz" } } } } as never)).toEqual([
    'routeRules["/x"].cache.profile: unknown profile "hourz"',
  ])
})

test("server.cache.profiles keys and fields", () => {
  expect(
    validateConfig({
      server: {
        cache: { profiles: { blog: { maxAge: 300, staleMaxAge: 0, clientMaxAge: 10 }, "a-1": { maxAge: 1 } } },
      },
    } as never),
  ).toEqual([])
  expect(
    validateConfig({ server: { cache: { profiles: { "1x": { maxAge: 1 }, Blog: { maxAge: 1 } } } } } as never),
  ).toEqual([
    'server.cache.profiles key "1x" must start with a lower-case letter and hold only a-z, 0-9 and -',
    'server.cache.profiles key "Blog" must start with a lower-case letter and hold only a-z, 0-9 and -',
  ])
  expect(validateConfig({ server: { cache: { profiles: { blog: { maxAge: 0 } } } } } as never)).toEqual([
    "server.cache.profiles.blog.maxAge must be a positive number of seconds (got 0)",
  ])
  expect(
    validateConfig({ server: { cache: { profiles: { blog: { maxAge: 1, staleMaxAge: -1 } } } } } as never),
  ).toEqual(["server.cache.profiles.blog.staleMaxAge must be a non-negative number of seconds (got -1)"])
})

test("server.cache.statusHeader and the rule key cache.statusHeader are a boolean or a header name", () => {
  expect(
    validateConfig({
      server: { cache: { statusHeader: true } },
      routeRules: { "/x": { cache: { maxAge: 5, statusHeader: "x-c" } } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ server: { cache: { statusHeader: "bad name" } } } as never)).toEqual([
    'server.cache.statusHeader must be true, false or a header name (got "bad name")',
  ])
  expect(validateConfig({ routeRules: { "/x": { cache: { maxAge: 5, statusHeader: 1 } } } } as never)).toEqual([
    'routeRules["/x"].cache.statusHeader must be true, false or a header name (got 1)',
  ])
})

test("a rule's cache.allowQuery is true or a list of names and cache.allowCookies a list of cookie names", () => {
  expect(
    validateConfig({
      routeRules: {
        "/x": { cache: { maxAge: 5, allowQuery: ["page"], allowCookies: ["theme"] } },
        "/y": { cache: { maxAge: 5, allowQuery: true } },
        "/z": { cache: { maxAge: 5, allowQuery: [], varies: ["accept-language"] } },
      },
    } as never),
  ).toEqual([])
  for (const bad of ["page", false, [1], [""], {}]) {
    expect(validateConfig({ routeRules: { "/x": { cache: { maxAge: 5, allowQuery: bad } } } } as never)).toEqual([
      'routeRules["/x"].cache.allowQuery must be true or an array of query names',
    ])
  }
  for (const bad of ["theme", true, [1], ["a b"], [""]]) {
    expect(validateConfig({ routeRules: { "/x": { cache: { maxAge: 5, allowCookies: bad } } } } as never)).toEqual([
      'routeRules["/x"].cache.allowCookies must be an array of cookie names',
    ])
  }
  expect(
    validateConfig({
      routeRules: { "/x": { cache: { maxAge: 5, allowCookies: ["theme"], varies: ["Cookie"] } } },
    } as never),
  ).toEqual(['routeRules["/x"].cache: allowCookies and varies: ["cookie"] cannot be set together'])
})

test("allowCookies with a cookie condition of a when entry is a load error, as with varies naming cookie", () => {
  const conflict = ['routeRules["/x"].cache: allowCookies and varies: ["cookie"] cannot be set together']
  expect(
    validateConfig({
      routeRules: {
        "/**": { cache: { maxAge: 5, allowCookies: ["t"] } },
        "/x": [{ when: { has: [{ type: "cookie", key: "a" }] }, noindex: true }],
      },
    } as never),
  ).toEqual(conflict)
  expect(
    validateConfig({
      routeRules: {
        "/**": { cache: { maxAge: 5, allowCookies: ["t"] } },
        "/x": [{ when: { has: [{ type: "header", key: "x-a" }] }, noindex: true }],
      },
    } as never),
  ).toEqual([])
  expect(
    validateConfig({
      routeRules: {
        "/**": { cache: { maxAge: 5 } },
        "/x": [{ when: { has: [{ type: "cookie", key: "a" }] }, noindex: true }],
      },
    } as never),
  ).toEqual([])
})

test("isr with allowCookies or varies naming cookie is a build error under vercel and netlify only", () => {
  const rules = {
    "/dash": { isr: 60, cache: { allowCookies: ["session"] } },
    "/ok": { isr: 60 },
    "/swr": { swr: 60, cache: { allowCookies: ["session"] } },
    "/v": { isr: 60, cache: { varies: ["Cookie"] } },
  } as never
  const message = (key: string, preset: string) =>
    `routeRules["${key}"] sets isr with cache.allowCookies or varies naming cookie; the ${preset} preset keeps isr pages in its CDN, which keys on the path and cache.allowQuery and ignores Vary, so one visitor's page would be served to everyone; use swr or cache instead of isr, or drop allowCookies and the cookie in varies`
  expect(isrCookieProblems(rules, "vercel", true)).toEqual([message("/dash", "vercel"), message("/v", "vercel")])
  expect(isrCookieProblems(rules, "netlify", true)).toEqual([message("/dash", "netlify"), message("/v", "netlify")])
  expect(isrCookieProblems(rules, "bun", true)).toEqual([])
  expect(
    isrCookieProblems(
      { "/**": { cache: { maxAge: 5, allowCookies: ["s"] } }, "/news": { isr: 60 } } as never,
      "vercel",
      true,
    ),
  ).toEqual([message("/news", "vercel")])
})

test("isr in an app with tenants is a build error under vercel and netlify only, for each rule that sets it", () => {
  const rules = {
    "/blog/**": { isr: 60 },
    "/blog/drafts": { isr: false },
    "/list": [{ when: { has: [{ type: "query", key: "q" }] }, noindex: true }, { isr: true }],
    "/swr": { swr: 60 },
  } as never
  const vercel = (key: string) =>
    `routeRules["${key}"] sets isr, and this app serves tenants: the vercel preset revalidates an isr page at the deployment's own host only and can answer a tenant's visitor with the base site's prerendered page; use swr or cache instead of isr`
  const netlify = (key: string) =>
    `routeRules["${key}"] sets isr, and this app serves tenants: the netlify preset keeps an isr page in Netlify's durable cache, which is not known to keep one per host, so one tenant's page could answer another's; use swr or cache instead of isr`
  expect(isrTenantProblems(rules, "vercel", true)).toEqual([vercel("/blog/**"), vercel("/list")])
  expect(isrTenantProblems(rules, "netlify", true)).toEqual([netlify("/blog/**"), netlify("/list")])
  for (const preset of ["vercel", "netlify"]) expect(isrTenantProblems(rules, preset, false)).toEqual([])
  for (const preset of ["bun", "node", "cloudflare", "static"])
    expect(isrTenantProblems(rules, preset, true)).toEqual([])
})

test("server.cache.defaults holds plain-data options only", () => {
  expect(
    validateConfig({
      server: { cache: { defaults: { maxAge: 60, swr: false, staleMaxAge: 10, maxResolveTime: 5, profile: "hours" } } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ server: { cache: { defaults: { getKey: () => "k" } } } } as never)).toEqual([
    "server.cache.defaults.getKey is not an option here; defaults reach the server as JSON",
  ])
  expect(validateConfig({ server: { cache: { defaults: { maxAge: 0, profile: "nope" } } } } as never)).toEqual([
    "server.cache.defaults.maxAge must be a positive number of seconds (got 0)",
    'server.cache.defaults.profile: unknown profile "nope"',
  ])
})

test('server.revalidate is false or { token?, path? }, the token a string or env("NAME"), the path starting with /', () => {
  for (const revalidate of [
    false,
    {},
    { token: "t" },
    { token: { "~env": "REVALIDATE_TOKEN" } },
    { path: "/hooks/revalidate" },
  ])
    expect(validateConfig({ server: { revalidate } } as never)).toEqual([])
  expect(validateConfig({ server: { revalidate: { path: "hooks" } } } as never)).toEqual([
    'server.revalidate.path must be a path starting with "/" (got "hooks")',
  ])
  expect(validateConfig({ server: { revalidate: true } } as never)).toEqual([
    "server.revalidate must be false or { token?, path? } (got true)",
  ])
  expect(validateConfig({ server: { revalidate: { token: 42, secret: "x" } } } as never)).toEqual([
    "server.revalidate.secret is not an option",
    'server.revalidate.token must be a string or env("NAME") (got 42)',
  ])
})

test('server.cdnPurge holds each host\'s credentials, a token a string or env("NAME")', () => {
  const valid = {
    cloudflare: { zoneId: "zone", token: { "~env": "CLOUDFLARE_TOKEN" } },
    netlify: {},
    vercel: { projectId: "prj_1", teamId: "team_1", token: "t" },
  }
  expect(validateConfig({ server: { cdnPurge: valid } } as never)).toEqual([])
  expect(validateConfig({ server: { cdnPurge: { netlify: { siteId: "site", token: "t" } } } } as never)).toEqual([])
  expect(validateConfig({ server: { cdnPurge: true } } as never)).toEqual([
    "server.cdnPurge must be an object (got true)",
  ])
  expect(validateConfig({ server: { cdnPurge: { fastly: {}, netlify: "t" } } } as never)).toEqual([
    "server.cdnPurge.fastly is not an option; use cloudflare, netlify or vercel",
    "server.cdnPurge.netlify must be { siteId?, token? } (got a string)",
  ])
  expect(
    validateConfig({
      server: {
        cdnPurge: { cloudflare: { zoneId: "", apiKey: "k" }, vercel: { projectId: "prj_1", token: 42, teamId: 7 } },
      },
    } as never),
  ).toEqual([
    "server.cdnPurge.cloudflare.apiKey is not an option",
    'server.cdnPurge.cloudflare.zoneId must be a non-empty string (got "")',
    "server.cdnPurge.cloudflare.token is required",
    'server.cdnPurge.vercel.token must be a string or env("NAME") (got 42)',
    "server.cdnPurge.vercel.teamId must be a non-empty string (got 7)",
  ])
})

test("server.etag takes a boolean, weak or strong, and true resolves to weak", () => {
  for (const etag of [true, false, "weak", "strong"]) expect(validateConfig({ server: { etag } } as never)).toEqual([])
  expect(validateConfig({ server: { etag: "md5" } } as never)).toEqual([
    `server.etag must be a boolean, "weak" or "strong" (got "md5")`,
  ])
  expect([
    resolveETag(undefined),
    resolveETag(false),
    resolveETag(true),
    resolveETag("weak"),
    resolveETag("strong"),
  ]).toEqual([false, false, "weak", "weak", "strong"])
  expect(createDefaults(false).server).toMatchObject({ etag: false })
})

test("server.earlyHints takes a boolean and defaults to false", () => {
  for (const earlyHints of [true, false]) expect(validateConfig({ server: { earlyHints } } as never)).toEqual([])
  expect(validateConfig({ server: { earlyHints: "yes" } } as never)).toEqual([
    `server.earlyHints must be a boolean (got "yes")`,
  ])
  expect(createDefaults(false).server).toMatchObject({ earlyHints: false })
})

test("server.compress takes a boolean or { threshold, encodings } and resolves to the defaults", () => {
  for (const compress of [true, false, {}, { threshold: 0, encodings: ["gzip", "deflate", "zstd", "br"] }])
    expect(validateConfig({ server: { compress } } as never)).toEqual([])
  expect(validateConfig({ server: { compress: "br" } } as never)).toEqual([
    `server.compress must be a boolean or { threshold?, encodings? } (got "br")`,
  ])
  expect(validateConfig({ server: { compress: { level: 1 } } } as never)).toEqual([
    `server.compress.level is not an option; use threshold or encodings`,
  ])
  expect(validateConfig({ server: { compress: { threshold: -1 } } } as never)).toEqual([
    `server.compress.threshold must be a non-negative integer (got -1)`,
  ])
  expect(validateConfig({ server: { compress: { encodings: [] } } } as never)).toEqual([
    `server.compress.encodings must be a non-empty array of "zstd", "br", "gzip" or "deflate" (got an array)`,
  ])
  expect(validateConfig({ server: { compress: { encodings: ["lz4"] } } } as never)).toEqual([
    `server.compress.encodings entry "lz4" is not a coding; use zstd, br, gzip or deflate`,
  ])
  expect(createDefaults(false).server).toMatchObject({ compress: true })
})

test("server.cache.defaults.maxEntrySize and the rule key cache.maxEntrySize are a positive integer of bytes", () => {
  expect(
    validateConfig({
      server: { cache: { defaults: { maxEntrySize: 1024 } } },
      routeRules: { "/a": { cache: { maxAge: 5, maxEntrySize: 1 } } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ server: { cache: { defaults: { maxEntrySize: 0 } } } } as never)).toEqual([
    "server.cache.defaults.maxEntrySize must be a positive integer of bytes (got 0)",
  ])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, maxEntrySize: "1mb" } } } } as never)).toEqual([
    'routeRules["/a"].cache.maxEntrySize must be a positive integer of bytes (got "1mb")',
  ])
})

test("the rule key cache.streamFill is a boolean", () => {
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, streamFill: true } } } } as never)).toEqual([])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, streamFill: "yes" } } } } as never)).toEqual([
    'routeRules["/a"].cache.streamFill must be a boolean (got "yes")',
  ])
})

test("the rule key cache.base is a mount name or a non-empty list of distinct ones", () => {
  expect(
    validateConfig({
      routeRules: {
        "/a": { cache: { maxAge: 5, base: "pages" } },
        "/b": { cache: { maxAge: 5, base: ["cache-mem", "cache-redis"] } },
      },
    } as never),
  ).toEqual([])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, base: [] } } } } as never)).toEqual([
    'routeRules["/a"].cache.base must be a mount name or a non-empty array of distinct mount names (got an array)',
  ])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, base: 5 } } } } as never)).toEqual([
    'routeRules["/a"].cache.base must be a mount name or a non-empty array of distinct mount names (got 5)',
  ])
})

test("server.cache.defaults.staleIfError and the rule key cache.staleIfError are a non-negative number of seconds", () => {
  expect(
    validateConfig({
      server: { cache: { defaults: { staleIfError: 600 } } },
      routeRules: { "/a": { cache: { maxAge: 5, staleIfError: 0 } } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ server: { cache: { defaults: { staleIfError: -1 } } } } as never)).toEqual([
    "server.cache.defaults.staleIfError must be a non-negative number of seconds (got -1)",
  ])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, staleIfError: "1h" } } } } as never)).toEqual([
    'routeRules["/a"].cache.staleIfError must be a non-negative number of seconds (got "1h")',
  ])
  expect(validateConfig({ routeRules: { "/a": { cache: { maxAge: 5, staleIfError: Infinity } } } } as never)).toEqual([
    'routeRules["/a"].cache.staleIfError must be a non-negative number of seconds (got Infinity)',
  ])
})

test('server.pubsub is false or { driver: "redis", url?, channelPrefix? }, and resolves channelPrefix to hamur:', () => {
  for (const pubsub of [
    false,
    { driver: "redis" },
    { driver: "redis", url: "redis://cache:6379/1", channelPrefix: "shop:" },
    { driver: "redis", url: "rediss://:secret@cache" },
  ]) {
    expect(validateConfig({ server: { pubsub } } as never)).toEqual([])
  }
  const shape = 'server.pubsub must be false or { driver: "redis", url?, channelPrefix? }'
  expect(validateConfig({ server: { pubsub: true } } as never)).toEqual([shape])
  expect(validateConfig({ server: { pubsub: { driver: "redis", host: "x" } } } as never)).toEqual([shape])
  expect(validateConfig({ server: { pubsub: { driver: "redis", channelPrefix: 1 } } } as never)).toEqual([shape])
  expect(validateConfig({ server: { pubsub: { driver: "nats" } } } as never)).toEqual([
    'server.pubsub.driver must be "redis" (got "nats")',
  ])
  expect(validateConfig({ server: { pubsub: { driver: "redis", url: "http://cache:6379" } } } as never)).toEqual([
    "server.pubsub.url must be a redis:// or rediss:// URL",
  ])
  expect(resolvePubsub(undefined)).toBe(false)
  expect(resolvePubsub({ driver: "redis" })).toEqual({ driver: "redis", channelPrefix: "hamur:" })
  expect(resolvePubsub({ driver: "redis", url: "redis://cache", channelPrefix: "shop:" })).toEqual({
    driver: "redis",
    url: "redis://cache",
    channelPrefix: "shop:",
  })
  expect(createDefaults(false).server).toMatchObject({ pubsub: false })
})

test("routeRules[...].function takes maxDuration, memory and regions", () => {
  expect(
    validateConfig({ routeRules: { "/x": { function: { maxDuration: 300, memory: 1024, regions: ["fra1"] } } } }),
  ).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { function: { maxDuration: "max" } } } })).toEqual([])
  expect(
    validateConfig({ routeRules: { "/x": { function: { maxDuration: 0, memory: 1.5, regions: [] } } } } as never),
  ).toEqual([
    'routeRules["/x"].function.maxDuration must be a positive integer of seconds or "max" (got 0)',
    'routeRules["/x"].function.memory must be a positive integer of megabytes (got 1.5)',
    'routeRules["/x"].function.regions must be a non-empty array of region names (got an array)',
  ])
  expect(validateConfig({ routeRules: { "/x": { function: { runtime: "edge", regions: ["fra1"] } } } })).toEqual([])
  expect(validateConfig({ routeRules: { "/x": { function: { runtime: "node" } } } } as never)).toEqual([
    'routeRules["/x"].function.runtime must be "edge" (got "node")',
  ])
  expect(validateConfig({ routeRules: { "/x": { function: { runtime: "edge", memory: 512 } } } } as never)).toEqual([
    'routeRules["/x"].function with runtime "edge" takes regions only; the Edge runtime has no maxDuration or memory setting',
  ])
  expect(validateConfig({ routeRules: { "/x": { function: { color: 1 } } } } as never)).toEqual([
    'routeRules["/x"].function has no key "color"; use maxDuration, memory, regions or runtime',
  ])
  expect(validateConfig({ routeRules: { "/x": { function: {} } } } as never)).toEqual([
    'routeRules["/x"].function must be { maxDuration?: number | "max", memory?: number, regions?: string[], runtime?: "edge" } with at least one key (got an object)',
  ])
  expect(validateConfig({ routeRules: { "/x": { function: 300 } } } as never)).toEqual([
    'routeRules["/x"].function must be { maxDuration?: number | "max", memory?: number, regions?: string[], runtime?: "edge" } with at least one key (got 300)',
  ])
})

test("build.worker.plugins is an array of Bun plugins", () => {
  const plugin = { name: "glsl", setup() {} }
  expect(validateConfig({ build: { worker: { plugins: [plugin] } } } as never)).toEqual([])
  expect(validateConfig({ build: { worker: { plugins: {} } } } as never)).toEqual([
    "build.worker.plugins must be an array of Bun plugins (got an object)",
  ])
  expect(validateConfig({ build: { worker: { plugins: [{ name: "x" }] } } } as never)).toEqual([
    "build.worker.plugins must be an array of Bun plugins (got an array)",
  ])
  expect(validateConfig({ build: { worker: "x" } } as never)).toEqual([`build.worker must be an object (got "x")`])
})

test("build.conditions, build.dedupe and build.features entries", () => {
  expect(
    validateConfig({
      build: {
        conditions: { client: ["custom"], server: ["node"] },
        dedupe: ["zustand", "@scope/pkg"],
        features: ["BETA", "my_flag"],
      },
    } as never),
  ).toEqual([])
  expect(validateConfig({ build: { conditions: { client: "custom" } } } as never)).toEqual([
    `build.conditions.client must be an array of strings (got "custom")`,
  ])
  expect(validateConfig({ build: { conditions: { server: [1] } } } as never)).toEqual([
    `build.conditions.server must be an array of strings (got an array)`,
  ])
  expect(validateConfig({ build: { conditions: ["custom"] } } as never)).toEqual([
    `build.conditions must be an object (got an array)`,
  ])
  expect(validateConfig({ build: { dedupe: ["./zustand"] } } as never)).toEqual([
    `build.dedupe entries are package names (got "./zustand")`,
  ])
  expect(validateConfig({ build: { dedupe: ["zustand/middleware"] } } as never)).toEqual([
    `build.dedupe entries are package names (got "zustand/middleware")`,
  ])
  expect(validateConfig({ build: { dedupe: "zustand" } } as never)).toEqual([
    `build.dedupe must be an array of package names (got "zustand")`,
  ])
  expect(validateConfig({ build: { features: ["my flag"] } } as never)).toEqual([
    `build.features entries are non-empty strings without spaces (got "my flag")`,
  ])
  expect(validateConfig({ build: { features: [""] } } as never)).toEqual([
    `build.features entries are non-empty strings without spaces (got "")`,
  ])
})

test("build.drop entries", () => {
  expect(
    validateConfig({
      build: { drop: { client: ["console", "console.log", "debugger"], server: ["console.debug", "debugger"] } },
    } as never),
  ).toEqual([])
  expect(validateConfig({ build: { drop: { client: ["console.*"] } } } as never)).toEqual([
    `build.drop.client entries are "debugger" or a name such as "console" or "console.log" (got "console.*")`,
  ])
  expect(validateConfig({ build: { drop: { server: [""] } } } as never)).toEqual([
    `build.drop.server entries are "debugger" or a name such as "console" or "console.log" (got "")`,
  ])
  expect(validateConfig({ build: { drop: { client: "console" } } } as never)).toEqual([
    `build.drop.client must be an array of strings (got "console")`,
  ])
  expect(validateConfig({ build: { drop: ["console"] } } as never)).toEqual([
    `build.drop must be an object (got an array)`,
  ])
  for (const entry of ["console", "console.log", "console.warn", "console.error"]) {
    expect(validateConfig({ build: { drop: { server: [entry] } } } as never)).toEqual([
      `build.drop.server cannot drop "${entry}": the server logger writes through console.log, console.warn and console.error; drop "console.debug" or set server.logLevel`,
    ])
  }
  expect(validateConfig({ build: { drop: { client: ["console"] } } } as never)).toEqual([])
})

test("build.optimizeImports entries", () => {
  expect(validateConfig({ build: { optimizeImports: ["antd", "@mui/material", "lodash-es"] } } as never)).toEqual([])
  expect(validateConfig({ build: { optimizeImports: [""] } } as never)).toEqual([
    `build.optimizeImports entries are package names (got "")`,
  ])
  expect(validateConfig({ build: { optimizeImports: ["./icons"] } } as never)).toEqual([
    `build.optimizeImports entries are package names (got "./icons")`,
  ])
  expect(validateConfig({ build: { optimizeImports: "lucide-react" } } as never)).toEqual([
    `build.optimizeImports must be an array of package names (got "lucide-react")`,
  ])
  expect(validateConfig({ build: { optimizeImports: [["a"]] } } as never)).toEqual([
    `build.optimizeImports entries are package names (got an array)`,
  ])
})

test("css and plugins fail as removed keys pointing at app imports, and are not unknown keys", () => {
  const css = 'css was removed; import the stylesheet in app/app.<ext> (import "modern-normalize")'
  const plugins =
    'plugins was removed; put the plugin in app/plugins/ or re-export it there (export { default } from "@acme/analytics/plugin")'
  expect(validateConfig({ css: ["#app/main.css"] } as never)).toEqual([css])
  expect(validateConfig({ plugins: [{ src: "#app/a.ts", mode: "client" }] } as never)).toEqual([plugins])
  expect(validateConfig({ css: [], plugins: [] } as never)).toEqual([css, plugins])
  expect(validateConfig({ build: { plugins: [] } })).toEqual([])
  expect(unknownKeyWarnings(["css", "plugins"])).toEqual([])
})

test("agentRules is a boolean", () => {
  expect(validateConfig({ agentRules: false })).toEqual([])
  expect(validateConfig({ agentRules: "no" } as never)).toEqual([`agentRules must be a boolean (got "no")`])
})

test("ignore is an array of non-empty glob strings and ignorePrefix a non-empty string", () => {
  expect(validateConfig({ ignore: ["**/*.draft.*", "!keep.ts"], ignorePrefix: "~" })).toEqual([])
  expect(validateConfig({ ignore: "x" } as never)).toEqual([`ignore must be an array of glob strings (got "x")`])
  expect(validateConfig({ ignore: ["a", 1] } as never)).toEqual([
    `ignore must be an array of glob strings (got an array)`,
  ])
  expect(validateConfig({ ignore: ["a", ""] })).toEqual([`ignore entry "" is empty`])
  expect(validateConfig({ ignore: ["!"] })).toEqual([`ignore entry "!" is empty`])
  expect(validateConfig({ ignorePrefix: "" })).toEqual([`ignorePrefix must be a non-empty string (got "")`])
  expect(validateConfig({ ignorePrefix: 1 } as never)).toEqual([`ignorePrefix must be a non-empty string (got 1)`])
})

test("build.inlineStyles is a non-negative integer", () => {
  for (const value of [0, 1, 4096]) expect(validateConfig({ build: { inlineStyles: value } } as never)).toEqual([])
  for (const [value, shown] of [
    [-1, "-1"],
    [1.5, "1.5"],
    ["4k", '"4k"'],
  ] as const) {
    expect(validateConfig({ build: { inlineStyles: value } } as never)).toEqual([
      `build.inlineStyles must be a non-negative integer (got ${shown})`,
    ])
  }
})

test("build.hashSalt is a string", () => {
  for (const value of ["", "pepper"]) expect(validateConfig({ build: { hashSalt: value } } as never)).toEqual([])
  expect(validateConfig({ build: { hashSalt: 1 } } as never)).toEqual(["build.hashSalt must be a string (got 1)"])
})

test("build.chunkSizeWarningLimit and build.minChunkSize are non-negative integers", () => {
  for (const key of ["chunkSizeWarningLimit", "minChunkSize"]) {
    for (const value of [0, 1, 16384]) expect(validateConfig({ build: { [key]: value } } as never)).toEqual([])
    for (const [value, shown] of [
      [-1, "-1"],
      [1.5, "1.5"],
      ["16k", '"16k"'],
    ] as const) {
      expect(validateConfig({ build: { [key]: value } } as never)).toEqual([
        `build.${key} must be a non-negative integer (got ${shown})`,
      ])
    }
  }
})

test('build.clientBundle is "split", "single" or "inline"', () => {
  for (const value of ["split", "single", "inline"])
    expect(validateConfig({ build: { clientBundle: value } } as never)).toEqual([])
  expect(validateConfig({ build: { clientBundle: "one" } } as never)).toEqual([
    'build.clientBundle must be "split", "single" or "inline" (got "one")',
  ])
})

test("react is an object of a boolean strictMode and a string identifierPrefix", () => {
  expect(validateConfig({ react: { strictMode: false, identifierPrefix: "x-" } })).toEqual([])
  expect(validateConfig({ react: { strictMode: "yes" } } as never)).toEqual([
    `react.strictMode must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ react: { identifierPrefix: 1 } } as never)).toEqual([
    "react.identifierPrefix must be a string (got 1)",
  ])
  expect(validateConfig({ react: { rootOptions: {} } } as never)).toEqual(["react.rootOptions is not an option"])
  expect(validateConfig({ react: 1 } as never)).toEqual(["react must be an object (got 1)"])
})

test("app.importMap keys and values are checked", () => {
  expect(
    validateConfig({ app: { importMap: { "remote/widget": "https://r.test/w.js", local: "/vendor/l.js" } } } as never),
  ).toEqual([])
  expect(validateConfig({ app: { importMap: { "#hamur-chunk/entry": "/x.js" } } } as never)).toEqual([
    `app.importMap key "#hamur-chunk/entry" is reserved for Hamur's chunks`,
  ])
  expect(validateConfig({ app: { importMap: { "remote/widget": "w.js" } } } as never)).toEqual([
    `app.importMap["remote/widget"] must be an absolute https: URL or a path starting with "/" (got "w.js")`,
  ])
  expect(validateConfig({ app: { importMap: { a: "http://r.test/w.js" } } } as never)).toEqual([
    `app.importMap["a"] must be an absolute https: URL or a path starting with "/" (got "http://r.test/w.js")`,
  ])
  expect(validateConfig({ app: { importMap: [] } } as never)).toEqual([
    "app.importMap must be an object of strings (got an array)",
  ])
})

test("app.spaLoader and app.spaLoadingTemplate are checked", () => {
  expect(
    validateConfig({
      app: {
        spaLoadingTemplate: "app/l.html",
        spaLoader: { tag: "section", attrs: { class: "a" }, location: "within" },
      },
    } as never),
  ).toEqual([])
  expect(validateConfig({ app: { spaLoadingTemplate: false } } as never)).toEqual([])
  expect(validateConfig({ app: { spaLoader: { location: "top" } } } as never)).toEqual([
    'app.spaLoader.location must be "body" or "within" (got "top")',
  ])
  expect(validateConfig({ app: { spaLoader: { tag: "img" } } } as never)).toEqual([
    'app.spaLoader.tag must be a lower-case HTML element name that is not void or raw text (got "img")',
  ])
  expect(validateConfig({ app: { spaLoader: { tag: "Div" } } } as never)).toEqual([
    'app.spaLoader.tag must be a lower-case HTML element name that is not void or raw text (got "Div")',
  ])
  expect(validateConfig({ app: { spaLoader: { attrs: { id: "x" } } } } as never)).toEqual([
    "app.spaLoader.attrs.id is set by Hamur",
  ])
  expect(validateConfig({ app: { spaLoadingTemplate: 1 } } as never)).toEqual([
    "app.spaLoadingTemplate must be a file path or false (got 1)",
  ])
})

test("build.cssModules is { localsConvention?, generateScopedName? }", () => {
  expect(validateConfig({ build: { cssModules: {} } } as never)).toEqual([])
  for (const localsConvention of ["asIs", "camelCase", "camelCaseOnly"])
    expect(validateConfig({ build: { cssModules: { localsConvention } } } as never)).toEqual([])
  for (const generateScopedName of ["[name]_[local]_[hash]", "[hash]", "x-[local]"])
    expect(validateConfig({ build: { cssModules: { generateScopedName } } } as never)).toEqual([])
  expect(validateConfig({ build: { cssModules: true } } as never)).toEqual([
    "build.cssModules must be an object (got true)",
  ])
  expect(validateConfig({ build: { cssModules: { localsConvention: "snake" } } } as never)).toEqual([
    `build.cssModules.localsConvention must be "asIs", "camelCase" or "camelCaseOnly" (got "snake")`,
  ])
  expect(validateConfig({ build: { cssModules: { scopeBehaviour: "global" } } } as never)).toEqual([
    "build.cssModules.scopeBehaviour is not an option; use localsConvention or generateScopedName",
  ])
  const template = (got: string) =>
    `build.cssModules.generateScopedName must be a template such as "[name]_[local]_[hash]": [name], [local] and [hash] with letters, digits, _ and -, holding [local] or [hash] (got ${got})`
  expect(validateConfig({ build: { cssModules: { generateScopedName: "[name]" } } } as never)).toEqual([
    template('"[name]"'),
  ])
  expect(validateConfig({ build: { cssModules: { generateScopedName: "a.[local]" } } } as never)).toEqual([
    template('"a.[local]"'),
  ])
  expect(validateConfig({ build: { cssModules: { generateScopedName: () => "x" } } } as never)).toEqual([
    template("a function"),
  ])
})

test("markdown.remarkPlugins and rehypePlugins list imported plugins or [plugin, ...options]; a string names its import line", () => {
  const plugin = () => {}
  expect(
    validateConfig({
      markdown: { remarkPlugins: [plugin, [plugin, { a: 1 }]], rehypePlugins: [[plugin], [plugin, 1, { b: 2 }]] },
    }),
  ).toEqual([])
  expect(validateConfig({ markdown: { remarkPlugins: ["remark-gfm"] } } as never)).toEqual([
    'markdown.remarkPlugins[0] is "remark-gfm", a string; import the plugin and list it: import remarkGfm from "remark-gfm"',
  ])
  expect(validateConfig({ markdown: { rehypePlugins: [plugin, ["./plugins/y.ts", {}]] } } as never)).toEqual([
    'markdown.rehypePlugins[1] is "./plugins/y.ts", a string; import the plugin and list it: import y from "./plugins/y.ts"',
  ])
  expect(validateConfig({ markdown: { rehypePlugins: [plugin, [1, {}]] } } as never)).toEqual([
    "markdown.rehypePlugins[1] must be an imported plugin or [plugin, ...options] (got an array)",
  ])
  expect(validateConfig({ markdown: { remarkPlugins: [[]] } } as never)).toEqual([
    "markdown.remarkPlugins[0] must be an imported plugin or [plugin, ...options] (got an array)",
  ])
  expect(validateConfig({ markdown: { rehypePlugins: "rehype-z" } } as never)).toEqual([
    `markdown.rehypePlugins must be an array (got "rehype-z")`,
  ])
})

test("devServer.updateCheck is a boolean, false by default", () => {
  expect(createDefaults(false).devServer?.updateCheck).toBe(false)
  expect(validateConfig({ devServer: { updateCheck: true } })).toEqual([])
  expect(validateConfig({ devServer: { updateCheck: "yes" } } as never)).toEqual([
    `devServer.updateCheck must be a boolean (got "yes")`,
  ])
})

test("serviceWorker takes register and dev, each a boolean", () => {
  expect(validateConfig({ serviceWorker: { register: false, dev: true } })).toEqual([])
  expect(validateConfig({ serviceWorker: { register: "yes" } } as never)).toEqual([
    `serviceWorker.register must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ serviceWorker: { dev: 1 } } as never)).toEqual([
    `serviceWorker.dev must be a boolean (got 1)`,
  ])
  expect(validateConfig({ serviceWorker: "on" } as never)).toEqual([`serviceWorker must be an object (got "on")`])
})

test('serviceWorker.generate is false, "precache" or "unregister"', () => {
  expect(createDefaults(false).serviceWorker?.generate).toBe(false)
  for (const generate of [false, "precache", "unregister"])
    expect(validateConfig({ serviceWorker: { generate } } as never)).toEqual([])
  expect(validateConfig({ serviceWorker: { generate: "workbox" } } as never)).toEqual([
    `serviceWorker.generate must be false, "precache" or "unregister" (got "workbox")`,
  ])
  expect(validateConfig({ serviceWorker: { generate: true } } as never)).toEqual([
    `serviceWorker.generate must be false, "precache" or "unregister" (got true)`,
  ])
})

test("serviceWorker.exclude is an array of globs relative to the root", () => {
  expect(createDefaults(false).serviceWorker?.exclude).toEqual([])
  expect(validateConfig({ serviceWorker: { exclude: ["app/locales/**", "../shared/public/*.mp4"] } })).toEqual([])
  expect(validateConfig({ serviceWorker: { exclude: "app/locales/**" } } as never)).toEqual([
    `serviceWorker.exclude must be an array of globs of source files relative to the root (got "app/locales/**")`,
  ])
  expect(
    validateConfig({ serviceWorker: { exclude: ["/app/locales", "", "!app/en.ts", "C:/app", 1] } } as never),
  ).toEqual([
    `serviceWorker.exclude[0] must be a non-empty glob relative to the root (got "/app/locales")`,
    `serviceWorker.exclude[1] must be a non-empty glob relative to the root (got "")`,
    `serviceWorker.exclude[2] must be a non-empty glob relative to the root (got "!app/en.ts")`,
    `serviceWorker.exclude[3] must be a non-empty glob relative to the root (got "C:/app")`,
    `serviceWorker.exclude[4] must be a non-empty glob relative to the root (got 1)`,
  ])
})

test('app.chunkErrors is "reload", "reload-immediate" or "manual"', () => {
  for (const value of ["reload", "reload-immediate", "manual"] as const)
    expect(validateConfig({ app: { chunkErrors: value } })).toEqual([])
  expect(validateConfig({ app: { chunkErrors: "auto" } } as never)).toEqual([
    `app.chunkErrors must be "reload", "reload-immediate" or "manual" (got "auto")`,
  ])
})

test("app.restoreState is a boolean", () => {
  expect(validateConfig({ app: { restoreState: true } })).toEqual([])
  expect(validateConfig({ app: { restoreState: "yes" } } as never)).toEqual([
    `app.restoreState must be a boolean (got "yes")`,
  ])
})

test("app.update takes pollInterval (a positive integer of ms or false) and reloadOnNavigate", () => {
  expect(validateConfig({ app: { update: { pollInterval: 60000, reloadOnNavigate: false } } })).toEqual([])
  expect(validateConfig({ app: { update: { pollInterval: false } } })).toEqual([])
  expect(validateConfig({ app: { update: { pollInterval: 0 } } } as never)).toEqual([
    `app.update.pollInterval must be a positive integer of milliseconds or false (got 0)`,
  ])
  expect(validateConfig({ app: { update: { pollInterval: 1.5 } } } as never)).toEqual([
    `app.update.pollInterval must be a positive integer of milliseconds or false (got 1.5)`,
  ])
  expect(validateConfig({ app: { update: { reloadOnNavigate: "yes" } } } as never)).toEqual([
    `app.update.reloadOnNavigate must be a boolean (got "yes")`,
  ])
  expect(validateConfig({ app: { update: "on" } } as never)).toEqual([
    `app.update must be an object such as { pollInterval: 3600000 } (got "on")`,
  ])
})

test("skewProtection.keep is an integer from 0 to 10", () => {
  for (const keep of [0, 1, 10]) expect(validateConfig({ skewProtection: { keep } })).toEqual([])
  expect(validateConfig({ skewProtection: {} })).toEqual([])
  for (const keep of [1.5, -1, 11, "2"])
    expect(validateConfig({ skewProtection: { keep } } as never)).toEqual([
      `skewProtection.keep must be an integer from 0 to 10 (got ${typeof keep === "string" ? JSON.stringify(keep) : keep})`,
    ])
  expect(validateConfig({ skewProtection: { keep: 1, ids: [] } } as never)).toEqual([
    `skewProtection.ids is not an option`,
  ])
  expect(validateConfig({ skewProtection: 1 } as never)).toEqual([`skewProtection must be an object (got 1)`])
})

test("audit.firstLoad is a positive integer and audit.rules a list of groups and rules", () => {
  expect(validateConfig({ audit: { firstLoad: 150 * 1024, rules: ["seo", "!h1-count", "img-format"] } })).toEqual([])
  expect(validateConfig({ audit: {} })).toEqual([])
  for (const firstLoad of [0, -1, 1.5])
    expect(validateConfig({ audit: { firstLoad } })).toEqual([
      `audit.firstLoad must be a positive integer (got ${firstLoad})`,
    ])
  const names = [...SEO_RULES, ...PERF_RULES].join(", ")
  expect(validateConfig({ audit: { rules: ["perf", "!perf-x"] } })).toEqual([
    `audit.rules[1] "perf-x" is not an audit group or rule; use seo, perf or one of: ${names}`,
  ])
  expect(validateConfig({ audit: { rules: "perf", limit: 1 } } as never)).toEqual([
    "audit.limit is not an option",
    'audit.rules must be an array of audit groups and rules (got "perf")',
  ])
})

test("skewProtection.keep above 0 needs an app.buildAssetsDir below the root", () => {
  expect(validateConfig({ skewProtection: { keep: 1 }, app: { buildAssetsDir: "/assets/" } })).toEqual([])
  expect(validateConfig({ skewProtection: { keep: 0 }, app: { buildAssetsDir: "/" } })).toEqual([])
  expect(validateConfig({ skewProtection: { keep: 1 }, app: { buildAssetsDir: "/" } })).toEqual([
    `skewProtection.keep needs an app.buildAssetsDir below the root, such as "/_hamur/" (got "/")`,
  ])
  expect(validateConfig({ skewProtection: { keep: 2 }, app: { buildAssetsDir: "" } })).toEqual([
    `skewProtection.keep needs an app.buildAssetsDir below the root, such as "/_hamur/" (got "")`,
  ])
})

test("build.sourcemap takes a mode or an object of the two sides and the server's sources", () => {
  for (const sourcemap of [
    "none",
    "linked",
    "external",
    {},
    { client: "linked", server: "none" },
    { serverSources: true },
  ])
    expect(validateConfig({ build: { sourcemap } } as never)).toEqual([])
})

test("build.sourcemap names what it was given in each of its five problems", () => {
  const problems = (sourcemap: unknown) => validateConfig({ build: { sourcemap } } as never)
  expect(problems("inline")).toEqual([
    'build.sourcemap must be "none", "linked", "external" or an object { client?, server?, serverSources? } (got "inline")',
  ])
  expect(problems({ client: "yes" })).toEqual([
    'build.sourcemap.client must be "none", "linked" or "external" (got "yes")',
  ])
  expect(problems({ server: true })).toEqual([
    'build.sourcemap.server must be "none", "linked" or "external" (got true)',
  ])
  expect(problems({ serverSources: "yes" })).toEqual(['build.sourcemap.serverSources must be a boolean (got "yes")'])
  expect(problems({ serverr: "linked" })).toEqual([
    'build.sourcemap has no key "serverr" (keys: "client", "server", "serverSources")',
  ])
  expect(problems({ server: "none", serverSources: true })).toEqual([
    'build.sourcemap.serverSources is true but build.sourcemap.server is "none"',
  ])
})

test("moveExperimentalKeys moves a graduated key unless the new key is given, drops a removed key and warns once for each", () => {
  const config = {
    experimental: { islands: true, offlineRetry: true, mcp: true, gone: 1 },
    app: { rootId: "a" },
  } as never
  expect(
    moveExperimentalKeys(
      config,
      {} as never,
      { islands: "islands", offlineRetry: "app.offlineRetry" },
      {
        gone: { version: "0.2", replacement: "use mcp" },
      },
    ),
  ).toEqual([
    diagnostic("HAMUR_W0262", "experimental.islands is now islands; rename it in hamur.config.ts"),
    diagnostic("HAMUR_W0262", "experimental.offlineRetry is now app.offlineRetry; rename it in hamur.config.ts"),
    diagnostic("HAMUR_W0263", "experimental.gone was removed in 0.2: use mcp"),
  ])
  expect(config as unknown).toEqual({
    experimental: { mcp: true },
    islands: true,
    app: { rootId: "a", offlineRetry: true },
  })
  const kept = { experimental: { islands: true }, islands: false } as never
  moveExperimentalKeys(kept, { islands: false } as never)
  expect(kept as unknown).toEqual({ experimental: {}, islands: false })
  expect(moveExperimentalKeys({} as never, {} as never)).toEqual([])
})
