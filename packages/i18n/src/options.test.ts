import { describe, expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"
import type { I18nOptions } from "./types.ts"

const base: I18nOptions = {
  locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
  defaultLocale: "en",
}

test.each<[string, Partial<I18nOptions> | undefined, string]>([
  ["no options", undefined, "i18n.locales must list at least one locale"],
  ["locales: []", { ...base, locales: [] }, "i18n.locales must list at least one locale"],
  [
    "an upper-case code",
    { ...base, locales: ["en", "FR"] },
    'i18n.locales[1].code "FR" must be lower-case letters, digits and "-" (like "fr" or "pt-br")',
  ],
  ["a code twice", { ...base, locales: ["en", "fr", { code: "fr" }] }, 'i18n.locales: "fr" is listed twice'],
  [
    "a language that is not BCP 47",
    { ...base, locales: ["en", { code: "fr", language: "fr_FR" }] },
    'i18n.locales[1].language "fr_FR" is not a BCP 47 language tag',
  ],
  [
    "defaultLocale not a code",
    { ...base, defaultLocale: "de" },
    'i18n.defaultLocale "de" is not in i18n.locales (en, fr, ar)',
  ],
  [
    "a strategy outside the four",
    { ...base, strategy: "suffix" as never },
    'i18n.strategy "suffix" is not supported; use "prefix_except_default", "prefix", "prefix_and_default" or "no_prefix"',
  ],
  [
    "redirectToDefaultLocale with the default strategy",
    { ...base, redirectToDefaultLocale: true },
    'i18n.redirectToDefaultLocale needs strategy "prefix"',
  ],
  [
    "redirectToDefaultLocale with prefix_and_default",
    { ...base, strategy: "prefix_and_default", redirectToDefaultLocale: true },
    'i18n.redirectToDefaultLocale needs strategy "prefix"',
  ],
  [
    "redirectToDefaultLocale with no_prefix",
    { ...base, strategy: "no_prefix", redirectToDefaultLocale: true },
    'i18n.redirectToDefaultLocale needs strategy "prefix"',
  ],
  [
    "a pages entry under no_prefix",
    { ...base, strategy: "no_prefix", pages: { about: { fr: "/a-propos" } } },
    "i18n.pages needs a prefix strategy; no_prefix keeps one path per page",
  ],
  [
    "baseUrl, which site.url replaced",
    { ...base, baseUrl: "https://example.com" } as never,
    "i18n.baseUrl was removed: set site.url (HAMUR_SITE_URL at run time)",
  ],
  [
    "an unknown time zone",
    { ...base, timeZone: "Mars/Base" },
    'i18n.timeZone "Mars/Base" is not a time zone this runtime knows',
  ],
  [
    "a cookie name with a space",
    { ...base, detect: { cookie: "a b" } },
    'i18n.detect.cookie "a b" is not a valid cookie name',
  ],
  [
    "localizeLinks not a boolean",
    { ...base, localizeLinks: "yes" as never },
    'i18n.localizeLinks must be a boolean (got "yes")',
  ],
  [
    "a split other than false or route",
    { ...base, split: "page" as never },
    'i18n.split "page" is not supported; use false or "route"',
  ],
  [
    "dropUnusedKeys not a boolean",
    { ...base, dropUnusedKeys: "yes" as never },
    'i18n.dropUnusedKeys must be a boolean (got "yes")',
  ],
  [
    "keepKeys not an array of strings",
    { ...base, keepKeys: "status.*" as never },
    'i18n.keepKeys must be an array of key globs such as "status.*"',
  ],
  [
    "a syntax other than mf1 or mf2",
    { ...base, syntax: "icu" as never },
    'i18n.syntax must be "mf1" or "mf2" (got "icu")',
  ],
  [
    "a keepKeys entry that is not a string",
    { ...base, keepKeys: [1] as never },
    'i18n.keepKeys must be an array of key globs such as "status.*"',
  ],
  ["a catalog that is not a path", { ...base, catalog: 3 as never }, "i18n.catalog 3 does not exist"],
])("%s fails", (_, input, message) => {
  expect(() => resolveOptions(input)).toThrow(message)
})

test('"en" resolves to code, language, dir and name', () => {
  expect(resolveOptions({ locales: ["en"], defaultLocale: "en" }).locales).toEqual([
    { code: "en", language: "en", dir: "ltr", name: "English" },
  ])
})

test("ar-EG is right to left, and a given dir and name are kept", () => {
  const { locales } = resolveOptions({
    ...base,
    locales: [...base.locales, { code: "he", dir: "ltr", name: "Hebrew" }],
  })
  expect(locales[2]).toMatchObject({ code: "ar", language: "ar-EG", dir: "rtl" })
  expect(locales[3]).toEqual({ code: "he", language: "he", dir: "ltr", name: "Hebrew" })
})

test("the defaults are the table's", () => {
  const options = resolveOptions(base)
  expect(options).toEqual({
    locales: options.locales,
    defaultLocale: "en",
    strategy: "prefix_except_default",
    redirectToDefaultLocale: false,
    detect: { cookie: "hamur_locale", redirect: "root" },
    pages: {},
    timeZone: "UTC",
    missingPage: "404",
    fallback: "default",
    localizeLinks: true,
    split: false,
    dropUnusedKeys: false,
    keepKeys: [],
    syntax: "mf1",
  })
})

test('split "route" is kept', () => {
  expect(resolveOptions({ ...base, split: "route" }).split).toBe("route")
})

test("dropUnusedKeys and keepKeys are kept", () => {
  const options = resolveOptions({ ...base, dropUnusedKeys: true, keepKeys: ["status.*"] })
  expect(options.dropUnusedKeys).toBe(true)
  expect(options.keepKeys).toEqual(["status.*"])
})

test("catalog is kept as given", () => {
  expect(resolveOptions({ ...base, catalog: "server/i18n/catalog.ts" }).catalog).toBe("server/i18n/catalog.ts")
})

test('syntax "mf2" is kept', () => {
  expect(resolveOptions({ ...base, syntax: "mf2" }).syntax).toBe("mf2")
})

test("localizeLinks false is kept", () => {
  expect(resolveOptions({ ...base, localizeLinks: false }).localizeLinks).toBe(false)
})

test("detect.cookie false and detect.redirect false are kept", () => {
  expect(resolveOptions({ ...base, detect: { cookie: false, redirect: false } }).detect).toEqual({
    cookie: false,
    redirect: false,
  })
})

test("detect.redirect all is kept and another value is a build error", () => {
  expect(resolveOptions({ ...base, detect: { redirect: "all" } }).detect.redirect).toBe("all")
  expect(() => resolveOptions({ ...base, detect: { redirect: "some" as "all" } })).toThrow(
    'i18n.detect.redirect "some" is not supported; use "root", "all" or false',
  )
})

test("prefix_and_default, no_prefix and prefix with redirectToDefaultLocale are accepted", () => {
  expect(resolveOptions({ ...base, strategy: "prefix_and_default" }).strategy).toBe("prefix_and_default")
  expect(resolveOptions({ ...base, strategy: "no_prefix" }).strategy).toBe("no_prefix")
  expect(resolveOptions({ ...base, strategy: "prefix", redirectToDefaultLocale: true }).redirectToDefaultLocale).toBe(
    true,
  )
})

describe("locales[].domain", () => {
  const en = { code: "en", domain: "https://example.com" }
  const fr = { code: "fr", language: "fr-FR", domain: "https://example.fr" }

  test.each<[string, Partial<I18nOptions>, string]>([
    [
      "a domain that is not an origin",
      { locales: [en, { ...fr, domain: "example.fr" }], defaultLocale: "en" },
      'i18n.locales[1].domain "example.fr" must be an origin such as "https://example.fr"',
    ],
    [
      "a domain with a path",
      { locales: [en, { ...fr, domain: "https://example.fr/fr" }], defaultLocale: "en" },
      'i18n.locales[1].domain "https://example.fr/fr" must be an origin such as "https://example.fr"',
    ],
    [
      "a domain that is not http or https",
      { locales: [en, { ...fr, domain: "ftp://example.fr" }], defaultLocale: "en" },
      'i18n.locales[1].domain "ftp://example.fr" must be an origin such as "https://example.fr"',
    ],
    [
      "two locales on one domain",
      { locales: [en, fr, { code: "fr-be", domain: "http://example.fr" }], defaultLocale: "en" },
      'i18n.locales: "fr" and "fr-be" share the domain "https://example.fr"',
    ],
    [
      "a domain on some locales only",
      { locales: [{ code: "en" }, fr], defaultLocale: "en" },
      "i18n.locales[0] has no domain; set domain on every locale or none",
    ],
    [
      "a string locale next to domains",
      { locales: [en, "fr"], defaultLocale: "en" },
      "i18n.locales[1] has no domain; set domain on every locale or none",
    ],
    [
      "a domain with credentials",
      { locales: [en, { ...fr, domain: "https://user@example.fr" }], defaultLocale: "en" },
      'i18n.locales[1].domain "https://user@example.fr" must be an origin such as "https://example.fr"',
    ],
    [
      "an IDN host without a scheme",
      { locales: [en, { ...fr, domain: "bücher.de/x" }], defaultLocale: "en" },
      'i18n.locales[1].domain "bücher.de/x" must be an origin such as "https://xn--bcher-kva.de"',
    ],
    [
      "strategy with domains",
      { locales: [en, fr], defaultLocale: "en", strategy: "prefix_except_default" },
      "i18n.strategy cannot be set with locales[].domain; each domain serves one locale without a prefix",
    ],
  ])("%s fails", (_, input, message) => {
    expect(() => resolveOptions(input)).toThrow(message)
  })

  test("every domain resolves to its origin, and the root redirect is off", () => {
    const options = resolveOptions({ locales: [en, { ...fr, domain: "https://EXAMPLE.fr/" }], defaultLocale: "en" })
    expect(options.domains).toEqual({ en: "https://example.com", fr: "https://example.fr" })
    expect(options.detect.redirect).toBe(false)
    expect(options.locales[1]).toEqual({ code: "fr", language: "fr-FR", dir: "ltr", name: expect.any(String) })
  })

  test("a domain is stored as its URL origin: an IDN host in punycode, a default port dropped", () => {
    const options = resolveOptions({
      locales: [
        { ...en, domain: "https://example.com:443" },
        { ...fr, domain: "https://bücher.de" },
        { code: "de", domain: "http://example.de:80" },
      ],
      defaultLocale: "en",
    })
    expect(options.domains).toEqual({
      en: "https://example.com",
      fr: "https://xn--bcher-kva.de",
      de: "http://example.de",
    })
  })

  test("no domain leaves domains unset", () => {
    expect(resolveOptions(base).domains).toBeUndefined()
  })
})

describe("fallback chains, pages that are false and missingPage", () => {
  test.each<[string, Partial<I18nOptions>, string]>([
    [
      "a chain key that is not a locale",
      { ...base, fallback: { "es-xx": ["en"] } },
      'i18n.fallback: "es-xx" is not in i18n.locales',
    ],
    [
      "a chain entry that is not a locale",
      { ...base, fallback: { fr: ["pt"] } },
      'i18n.fallback["fr"]: "pt" is not in i18n.locales',
    ],
    ["a chain that lists its own key", { ...base, fallback: { fr: ["fr"] } }, 'i18n.fallback["fr"] lists "fr" itself'],
    [
      "a chain that is not an array",
      { ...base, fallback: { fr: "en" as never } },
      'i18n.fallback["fr"] must be an array of locale codes',
    ],
    [
      "a page that is false in the default locale",
      { ...base, pages: { blog: { en: false } } },
      "i18n.pages.blog.en: the default locale always has its page",
    ],
    [
      "another missingPage",
      { ...base, missingPage: "skip" as never },
      'i18n.missingPage must be "404", "redirect" or "rewrite" (got "skip")',
    ],
  ])("%s fails", (_, input, message) => {
    expect(() => resolveOptions(input)).toThrow(message)
  })

  test("missingPage defaults to 404 and a chain is kept as given", () => {
    expect(resolveOptions(base).missingPage).toBe("404")
    expect(resolveOptions({ ...base, fallback: { fr: ["ar"] }, missingPage: "rewrite" })).toMatchObject({
      fallback: { fr: ["ar"] },
      missingPage: "rewrite",
    })
  })
})
