import { expect, test } from "bun:test"
import { DiagnosticError } from "hamur/kit"
import { BUILT_IN } from "./build/registry.ts"
import { bundleURLs, checkRegistry, configuredScripts, resolveOptions } from "./options.ts"

const entries = Object.fromEntries(BUILT_IN.map((entry) => [entry.name, entry]))

const fails = (run: () => unknown): string => {
  try {
    run()
  } catch (error) {
    return error instanceof DiagnosticError ? error.text : (error as Error).message
  }
  throw new Error("it passed")
}

test("each option error carries its code", () => {
  const code = (run: () => unknown) => {
    try {
      run()
    } catch (error) {
      return (error as DiagnosticError).code
    }
  }
  expect(code(() => resolveOptions({ theme: 1 } as never))).toBe("HAMUR_E6330")
  expect(code(() => resolveOptions({ globals: { a: "/a.js", b: ["/a.js", { trigger: "manual" }] } }))).toBe(
    "HAMUR_E6302",
  )
  expect(
    code(() => resolveOptions({ registry: { clarity: { id: "x" } }, globals: { clarity: "/a.js" } } as never)),
  ).toBe("HAMUR_E6303")
})

test("an input or [input, { trigger }] per name; no scripts key is the empty registry", () => {
  expect(resolveOptions(undefined)).toEqual({
    registry: {},
    globals: {},
    defaultScriptOptions: {},
    bundle: [],
    bundleFallback: false,
    privacy: {},
    debug: false,
  })
  expect(
    resolveOptions({
      registry: {
        plausibleAnalytics: { domain: "example.com" },
        googleAnalytics: [{ id: "G-A" }, { trigger: "manual" }],
        clarity: [{ id: "x" }],
      },
    } as never),
  ).toEqual({
    registry: {
      plausibleAnalytics: { input: { domain: "example.com" } },
      googleAnalytics: { input: { id: "G-A" }, trigger: "manual" },
      clarity: { input: { id: "x" } },
    },
    globals: {},
    defaultScriptOptions: {},
    bundle: [],
    bundleFallback: false,
    privacy: {},
    debug: false,
  })
})

test("the load errors", () => {
  expect(fails(() => resolveOptions({ theme: 1 } as never))).toBe(
    "scripts.theme is not an option; use registry, globals, defaultScriptOptions, bundle, bundleFallback, privacy, debug",
  )
  expect(fails(() => resolveOptions({ registry: [] as never }))).toBe(
    "scripts.registry must be an object (got an array)",
  )
  expect(
    fails(() => resolveOptions({ registry: { googleAnalytics: [{ id: "G-1" }, { trigger: "later" }] } } as never)),
  ).toBe('scripts.registry.googleAnalytics[1].trigger "later" is not "client", "server" or "manual"')
  expect(fails(() => resolveOptions({ registry: { googleAnalytics: [{ id: "G-1" }, { when: 1 }] } } as never))).toBe(
    "scripts.registry.googleAnalytics[1].when is not an option; use trigger, privacy",
  )
  expect(fails(() => checkRegistry(resolveOptions({ registry: { foo: {} } } as never).registry, entries))).toBe(
    `scripts.registry key "foo" is not a registry script; use one of ${BUILT_IN.map((entry) => entry.name).join(", ")} or scripts.globals`,
  )
  expect(
    fails(() => checkRegistry(resolveOptions({ registry: { googleAnalytics: { id: "UA-1" } } }).registry, entries)),
  ).toBe('scripts.registry.googleAnalytics has an invalid input: id "UA-1" is not a GA4 measurement id (G-XXXXXXXXXX)')
  expect(
    fails(() => checkRegistry(resolveOptions({ registry: { plausibleAnalytics: {} as never } }).registry, entries)),
  ).toBe("scripts.registry.plausibleAnalytics has an invalid input: domain is required")
  expect(
    fails(() => checkRegistry(resolveOptions({ registry: { googleAnalytics: 5 as never } }).registry, entries)),
  ).toBe("scripts.registry.googleAnalytics has an invalid input: must be an object (got 5)")
})

test("scripts.privacy and a registry entry's [input, { privacy }] keep the flags given; its privacy errors", () => {
  const resolved = resolveOptions({
    privacy: { ip: true, userAgent: false },
    registry: { googleAnalytics: [{ id: "G-A" }, { privacy: { screen: false } }] },
  })
  expect(resolved.privacy).toEqual({ ip: true, userAgent: false })
  expect(resolved.registry.googleAnalytics).toEqual({ input: { id: "G-A" }, privacy: { screen: false } })
  expect(fails(() => resolveOptions({ privacy: { ip: "yes" } } as never))).toBe(
    'scripts.privacy.ip must be a boolean (got "yes")',
  )
  expect(fails(() => resolveOptions({ privacy: { cookie: false } } as never))).toBe(
    "scripts.privacy.cookie is not a flag; cookie and authorization are always removed",
  )
  expect(fails(() => resolveOptions({ privacy: { fonts: true } } as never))).toBe(
    "scripts.privacy.fonts is not a flag; use ip, userAgent, language, screen, timezone, hardware",
  )
  expect(fails(() => resolveOptions({ privacy: true } as never))).toBe("scripts.privacy must be an object (got true)")
  expect(
    fails(() =>
      resolveOptions({ registry: { googleAnalytics: [{ id: "G-A" }, { privacy: { authorization: true } }] } } as never),
    ),
  ).toBe(
    "scripts.registry.googleAnalytics[1].privacy.authorization is not a flag; cookie and authorization are always removed",
  )
})

test("each global is stored as { src, … } with its trigger beside it; defaultScriptOptions and debug are kept", () => {
  expect(
    resolveOptions({
      globals: {
        support: "https://cdn.example.com/widget.js",
        chat: ["/chat.js", { trigger: "manual" }],
        map: [{ src: "/map.js", defer: true, "data-key": "k" }],
      },
      defaultScriptOptions: { trigger: "manual", warmupStrategy: false, crossorigin: false },
      debug: true,
    }),
  ).toEqual({
    registry: {},
    globals: {
      support: { input: { src: "https://cdn.example.com/widget.js" } },
      chat: { input: { src: "/chat.js" }, trigger: "manual" },
      map: { input: { src: "/map.js", defer: true, "data-key": "k" } },
    },
    defaultScriptOptions: { trigger: "manual", warmupStrategy: false, crossorigin: false },
    bundle: [],
    bundleFallback: false,
    privacy: {},
    debug: true,
  })
})

test("the load errors of globals, defaultScriptOptions and debug", () => {
  expect(fails(() => resolveOptions({ globals: { a: 5 } } as never))).toBe(
    "scripts.globals.a must be a URL or [input, options] (got 5)",
  )
  expect(fails(() => resolveOptions({ globals: { a: "a.js" } }))).toBe(
    'scripts.globals.a "a.js" must be an absolute http or https URL, or start with "/"',
  )
  expect(fails(() => resolveOptions({ globals: { a: [{ src: "a.js" }] } }))).toBe(
    'scripts.globals.a[0].src "a.js" must be an absolute http or https URL, or start with "/"',
  )
  expect(fails(() => resolveOptions({ globals: { a: [{ src: "/a.js", nonce: "x" } as never] } }))).toBe(
    "scripts.globals.a[0].nonce is not a script attribute; use src, async, defer, type, nomodule, integrity, crossorigin, referrerpolicy, key or data-*",
  )
  expect(fails(() => resolveOptions({ globals: { a: ["/a.js", { trigger: "later" as never }] } }))).toBe(
    'scripts.globals.a[1].trigger "later" is not "client", "server" or "manual"',
  )
  expect(fails(() => resolveOptions({ globals: { a: [] as never } }))).toBe(
    "scripts.globals.a must be a URL or [input, options] (got an array of 0)",
  )
  expect(fails(() => resolveOptions({ globals: { "chat-widget": "/a.js" } }))).toBe(
    'scripts.globals key "chat-widget" must be letters and digits, starting with a letter',
  )
  expect(
    fails(() => resolveOptions({ registry: { clarity: { id: "x" } }, globals: { clarity: "/a.js" } } as never)),
  ).toBe("scripts.globals.clarity is also a scripts.registry name; a name loads one script")
  expect(fails(() => resolveOptions({ defaultScriptOptions: { warmupStrategy: "now" as never } }))).toBe(
    'scripts.defaultScriptOptions.warmupStrategy "now" is not false, "preload", "preconnect" or "dns-prefetch"',
  )
  expect(fails(() => resolveOptions({ defaultScriptOptions: { trigger: "later" as never } }))).toBe(
    'scripts.defaultScriptOptions.trigger "later" is not "client", "server" or "manual"',
  )
  expect(fails(() => resolveOptions({ defaultScriptOptions: { use: 1 } as never }))).toBe(
    "scripts.defaultScriptOptions.use is not an option; use trigger, warmupStrategy, crossorigin",
  )
  expect(fails(() => resolveOptions({ debug: "yes" as never }))).toBe('scripts.debug must be a boolean (got "yes")')
})

test("a script loads under one name: two globals of one key or a global of a registry entry's URL fail", () => {
  expect(fails(() => resolveOptions({ globals: { a: "/a.js", b: ["/a.js", { trigger: "manual" }] } }))).toBe(
    'scripts.globals.b loads "/a.js", as scripts.globals.a does; a script is loaded once, under one name',
  )
  expect(
    fails(() => resolveOptions({ globals: { a: [{ src: "/a.js", key: "w" }], b: [{ src: "/b.js", key: "w" }] } })),
  ).toBe('scripts.globals.b loads "w", as scripts.globals.a does; a script is loaded once, under one name')
  expect(resolveOptions({ globals: { myAnalytics: "/a.js", MyAnalytics: "/b.js" } }).globals).toHaveProperty(
    "MyAnalytics",
  )
  const options = resolveOptions({
    registry: { plausibleAnalytics: { domain: "example.com" } },
    globals: { stats: "https://plausible.io/js/script.js" },
  })
  expect(fails(() => checkRegistry(options.registry, entries, undefined, options.globals))).toBe(
    'scripts.globals.stats loads "https://plausible.io/js/script.js", as scripts.registry.plausibleAnalytics does; a script is loaded once, under one name',
  )
  expect(() => checkRegistry(options.registry, entries)).not.toThrow()
})

test("scripts.bundle takes https URLs and registry names; its load errors and bundleFallback's", () => {
  expect(
    resolveOptions({ bundle: ["https://cdn.example.com/a.js", "plausibleAnalytics"], bundleFallback: true }),
  ).toMatchObject({ bundle: ["https://cdn.example.com/a.js", "plausibleAnalytics"], bundleFallback: true })
  expect(fails(() => resolveOptions({ bundle: ["http://x.test/a.js"] }))).toBe(
    'scripts.bundle[0] "http://x.test/a.js" must be an https URL or a registry name',
  )
  expect(fails(() => resolveOptions({ bundle: ["https://a.test/a.js", "/a.js"] }))).toBe(
    'scripts.bundle[1] "/a.js" must be an https URL or a registry name',
  )
  expect(fails(() => resolveOptions({ bundle: ["//cdn.test/a.js"] }))).toBe(
    'scripts.bundle[0] "//cdn.test/a.js" must be an https URL or a registry name',
  )
  expect(fails(() => resolveOptions({ bundle: ["data:text/javascript,1"] }))).toBe(
    'scripts.bundle[0] "data:text/javascript,1" must be an https URL or a registry name',
  )
  expect(fails(() => resolveOptions({ bundle: ["a.js"] }))).toBe(
    'scripts.bundle[0] "a.js" is not a URL or a registry name that can be bundled',
  )
  expect(fails(() => resolveOptions({ bundle: [5] as never }))).toBe(
    "scripts.bundle[0] must be an https URL or a registry name (got 5)",
  )
  expect(fails(() => resolveOptions({ bundle: "https://a.test/a.js" as never }))).toBe(
    'scripts.bundle must be an array of https URLs and registry names (got "https://a.test/a.js")',
  )
  expect(fails(() => resolveOptions({ bundleFallback: 1 as never }))).toBe(
    "scripts.bundleFallback must be a boolean (got 1)",
  )
})

test("bundleURLs: each URL once and as written, a name by its configured input, and the errors of a name", () => {
  const options = resolveOptions({
    registry: {
      plausibleAnalytics: { domain: "example.com", apiHost: "https://stats.example.com" },
      clarity: { id: "abc" },
    },
    bundle: ["https://CDN.test/a.js", "plausibleAnalytics", "https://CDN.test/a.js"],
  })
  expect(bundleURLs(options, entries)).toEqual(["https://CDN.test/a.js", "https://stats.example.com/js/script.js"])
  expect(fails(() => bundleURLs(resolveOptions({ bundle: ["nope"] }), entries))).toBe(
    'scripts.bundle[0] "nope" is not a URL or a registry name that can be bundled',
  )
  expect(bundleURLs(resolveOptions({ bundle: ["nope"] }), entries, true)).toEqual([])
  expect(fails(() => bundleURLs({ ...options, bundle: ["clarity"] }, entries))).toBe(
    'scripts.bundle[0] "clarity" is not a URL or a registry name that can be bundled',
  )
  expect(fails(() => bundleURLs(resolveOptions({ bundle: ["googleAnalytics"] }), entries))).toBe(
    'scripts.bundle[0] "googleAnalytics" needs scripts.registry.googleAnalytics, whose input gives its URL',
  )
  const plain = resolveOptions({
    registry: { plausibleAnalytics: { domain: "example.com", apiHost: "http://stats.example.com" } },
    bundle: ["plausibleAnalytics"],
  })
  expect(fails(() => bundleURLs(plain, entries))).toBe(
    'scripts.bundle[0] "plausibleAnalytics" gives "http://stats.example.com/js/script.js", which is not an https URL',
  )
})

test("configuredScripts: each global and registry script by name, with its src and the integrity it pins", () => {
  const options = resolveOptions({
    registry: { plausibleAnalytics: { domain: "example.com" } },
    globals: { widget: [{ src: "https://cdn.test/w.js", integrity: "sha384-x" }], chat: "/chat.js" },
  })
  expect(configuredScripts(options, entries)).toEqual([
    { name: "widget", src: "https://cdn.test/w.js", integrity: "sha384-x" },
    { name: "chat", src: "/chat.js" },
    { name: "plausibleAnalytics", src: "https://plausible.io/js/script.js" },
  ])
})
