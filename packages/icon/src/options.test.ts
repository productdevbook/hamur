import { describe, expect, test } from "bun:test"
import { resolve } from "node:path"
import { env } from "hamur"
import { loadStaticPreset } from "../../../tests/utils/static-preset.ts"
import { iconDefaults, iconDefaultsUnder, resolveOptions, type OptionsContext } from "./options.ts"

const ctx = (overrides: Partial<OptionsContext> = {}): OptionsContext => ({
  rootDir: "/app",
  preset: "bun",
  exists: (path) => path === resolve("/app/app/assets/icons"),
  listed: ["mdi"],
  locate: (prefix, full) =>
    prefix === "mdi"
      ? "/app/node_modules/@iconify-json/mdi/icons.json"
      : full && prefix === "logos"
        ? "/app/node_modules/@iconify/json/json/logos.json"
        : undefined,
  ...overrides,
})

const LOAD_ERRORS: Array<[string, unknown, string]> = [
  ["provider", { provider: "cdn" }, 'icon.provider "cdn" is not "server", "iconify" or "none"'],
  [
    "iconifyApiEndpoint",
    { iconifyApiEndpoint: "api" },
    'icon.iconifyApiEndpoint must be an http or https URL (got "api")',
  ],
  ["fetchTimeout", { fetchTimeout: 0 }, "icon.fetchTimeout must be a positive integer (got 0)"],
  [
    "serverBundle",
    { serverBundle: "all" },
    'icon.serverBundle must be "local", false or { collections: string[] } (got "all")',
  ],
  [
    "serverBundle collection not installed",
    { serverBundle: { collections: ["lucide"] } },
    `icon.serverBundle.collections[0] "lucide" is not installed; add @iconify-json/lucide to the app's dependencies`,
  ],
  [
    "clientBundle.icons",
    { clientBundle: { icons: ["home"] } },
    'icon.clientBundle.icons[0] "home" must be "prefix:name" (got "home")',
  ],
  [
    "clientBundle.sizeLimitKb",
    { clientBundle: { sizeLimitKb: 0 } },
    "icon.clientBundle.sizeLimitKb must be a positive integer (got 0)",
  ],
  ["clientBundle not an object", { clientBundle: true }, "icon.clientBundle must be an object (got true)"],
  [
    "clientBundle unknown key",
    { clientBundle: { limit: 1 } },
    "icon.clientBundle.limit is not an option; use icons, scan, sizeLimitKb",
  ],
  [
    "clientBundle.icons not a list",
    { clientBundle: { icons: "mdi:home" } },
    'icon.clientBundle.icons must be an array of "prefix:name" (got "mdi:home")',
  ],
  [
    "clientBundle.scan glob not a string",
    { clientBundle: { scan: { include: [1] } } },
    'icon.clientBundle.scan must be a boolean or { include?, exclude? } (got {"include":[1]})',
  ],
  [
    "clientBundle.scan",
    { clientBundle: { scan: "yes" } },
    'icon.clientBundle.scan must be a boolean or { include?, exclude? } (got "yes")',
  ],
  [
    "customCollections prefix",
    { customCollections: [{ prefix: "My Icons" }] },
    'icon.customCollections[0].prefix "My Icons" must match /^[a-z0-9]+(-[a-z0-9]+)*$/',
  ],
  [
    "customCollections dir missing from the entry",
    { customCollections: [{ prefix: "x" }] },
    "icon.customCollections[0].dir must be a non-empty string (got undefined)",
  ],
  [
    "customCollections dir not on disk",
    { customCollections: [{ prefix: "brand", dir: "./app/assets/svg" }] },
    'icon.customCollections[0].dir "./app/assets/svg" does not exist',
  ],
  [
    "customCollections prefix of an installed collection",
    { customCollections: [{ prefix: "mdi", dir: "./app/assets/icons" }] },
    'icon.customCollections[0].prefix "mdi" is already an installed collection',
  ],
  [
    "customCollections prefix used twice",
    {
      customCollections: [
        { prefix: "brand", dir: "./app/assets/icons" },
        { prefix: "brand", dir: "./app/assets/icons" },
      ],
    },
    'icon.customCollections[1].prefix "brand" is used twice',
  ],
  ["cssSelectorPrefix", { cssSelectorPrefix: "1" }, 'icon.cssSelectorPrefix "1" must match /^[a-z_][a-z0-9_-]*$/i'],
  ["cssLayer", { cssLayer: "" }, 'icon.cssLayer must be a non-empty string (got "")'],
  ["cssWherePseudo", { cssWherePseudo: "yes" }, 'icon.cssWherePseudo must be a boolean (got "yes")'],
  ["cssClasses", { cssClasses: 1 }, "icon.cssClasses must be a boolean (got 1)"],
  [
    "an unknown key",
    { theme: "dark" },
    "icon.theme is not an option; use provider, iconifyApiEndpoint, fallbackToApi, fetchTimeout, serverBundle, clientBundle, customCollections, cssLayer, cssSelectorPrefix, cssWherePseudo, cssClasses, size, class, mode, aliases",
  ],
  [
    "customize, a prop of Icon only",
    { customize: () => "" },
    "icon.customize is not an option; use provider, iconifyApiEndpoint, fallbackToApi, fetchTimeout, serverBundle, clientBundle, customCollections, cssLayer, cssSelectorPrefix, cssWherePseudo, cssClasses, size, class, mode, aliases",
  ],
]

describe("load errors", () => {
  for (const [what, input, message] of LOAD_ERRORS) {
    test(what, () => {
      expect(() => resolveOptions(input as never, ctx())).toThrow(message)
    })
  }
})

describe("size, class, mode and aliases are module options", () => {
  test("only the keys set are read, and resolveOptions takes them", () => {
    expect(iconDefaults(undefined)).toEqual({})
    const input = { mode: "css", size: 24, class: "icon", aliases: { logo: "mdi:home" }, cssClasses: true } as const
    expect(iconDefaults(input)).toEqual({ mode: "css", size: 24, class: "icon", aliases: { logo: "mdi:home" } })
    expect(() => resolveOptions(input, ctx())).not.toThrow()
  })

  const errors: Array<[string, unknown, string]> = [
    ["size", { size: true }, "icon.size must be a string or a positive number (got true)"],
    ["class", { class: 1 }, "icon.class must be a string (got 1)"],
    ["mode", { mode: "png" }, 'icon.mode "png" is not "svg" or "css"'],
    ["aliases", { aliases: { logo: 1 } }, 'icon.aliases must be an object of strings (got {"logo":1})'],
  ]
  for (const [what, input, message] of errors)
    test(what, () => {
      expect(() => iconDefaults(input as never)).toThrow(message)
    })

  test("the app's runtimeConfig.public.icon wins per key and per alias; an env reference counts as set", () => {
    const defaults = { size: 24, class: "big", mode: "css", aliases: { logo: "brand:logo", home: "mdi:home" } } as const
    expect(iconDefaultsUnder(defaults, undefined)).toEqual(defaults)
    expect(
      iconDefaultsUnder(defaults, { size: env("ICON_SIZE" as never), mode: "svg", aliases: { logo: "app:logo" } }),
    ).toEqual({ class: "big", aliases: { home: "mdi:home" } })
    expect(
      iconDefaultsUnder(defaults, { size: "1em", class: "x", mode: "svg", aliases: { logo: "a", home: "b" } }),
    ).toEqual({})
    expect(iconDefaultsUnder({ aliases: { logo: "brand:logo" } }, { aliases: env("ALIASES" as never) })).toEqual({})
  })
})

test("the defaults: provider server, the listed collections in the server bundle, the i- prefix and :where()", () => {
  expect(resolveOptions(undefined, ctx())).toEqual({
    provider: "server",
    iconifyApiEndpoint: "https://api.iconify.design",
    fallbackToApi: false,
    fetchTimeout: 1500,
    installed: { mdi: "/app/node_modules/@iconify-json/mdi/icons.json" },
    clientBundle: { icons: [], scan: true, sizeLimitKb: 256 },
    customCollections: [],
    cssSelectorPrefix: "i-",
    cssWherePseudo: true,
    cssClasses: false,
  })
})

test("every static preset, one of your own included, defaults the provider to none", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["static", "cloudflare-static", "cloudflare-pages-static", "vercel-static", "github-pages", own])
    expect([preset, resolveOptions({}, ctx({ preset })).provider]).toEqual([preset, "none"])
  expect(resolveOptions({}, ctx({ preset: "cloudflare-pages" })).provider).toBe("server")
  expect(resolveOptions({ provider: "iconify" }, ctx({ preset: "static" })).provider).toBe("iconify")
})

test("serverBundle { collections } reads @iconify/json too, and false embeds none", () => {
  expect(resolveOptions({ serverBundle: { collections: ["logos"] } }, ctx()).installed).toEqual({
    logos: "/app/node_modules/@iconify/json/json/logos.json",
  })
  expect(resolveOptions({ serverBundle: false }, ctx()).installed).toEqual({})
})

test("the CSS keys and a trailing / of the endpoint", () => {
  const options = resolveOptions(
    {
      cssLayer: "icons",
      cssSelectorPrefix: "icon-",
      cssWherePseudo: false,
      iconifyApiEndpoint: "https://icons.example.com/",
    },
    ctx(),
  )
  expect(options.cssLayer).toBe("icons")
  expect(options.cssSelectorPrefix).toBe("icon-")
  expect(options.cssWherePseudo).toBe(false)
  expect(options.iconifyApiEndpoint).toBe("https://icons.example.com")
})

describe("customCollections dir", () => {
  const layered = (exists: (path: string) => boolean) =>
    ctx({ rootDir: "/app", layerRoots: ["/base", "/theme"], exists })

  test("a relative dir resolves from the app, else from the first layer that has it", () => {
    const entry = [{ prefix: "brand", dir: "./assets/icons" }]
    expect(
      resolveOptions(
        { customCollections: entry },
        layered((path) => path === resolve("/app/assets/icons") || path === resolve("/base/assets/icons")),
      ).customCollections[0]!.dir,
    ).toBe(resolve("/app/assets/icons"))
    expect(
      resolveOptions(
        { customCollections: entry },
        layered((path) => path === resolve("/theme/assets/icons")),
      ).customCollections[0]!.dir,
    ).toBe(resolve("/theme/assets/icons"))
  })

  test("an absolute dir is kept, recursive defaults to false", () => {
    const [entry] = resolveOptions(
      { customCollections: [{ prefix: "brand", dir: "/svg" }] },
      layered((path) => path === "/svg"),
    ).customCollections
    expect(entry).toEqual({ prefix: "brand", dir: "/svg", recursive: false })
  })

  test("a dir no root has names the dir as written", () => {
    expect(() =>
      resolveOptions(
        { customCollections: [{ prefix: "brand", dir: "./nope" }] },
        layered(() => false),
      ),
    ).toThrow('icon.customCollections[0].dir "./nope" does not exist')
  })
})
