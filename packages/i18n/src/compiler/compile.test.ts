import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createFormatters } from "../runtime/format.ts"
import { richText } from "../runtime/rich.ts"
import type { RichParts } from "../types.ts"
import { compileCatalog } from "./compile.ts"

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-compile-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function build(messages: Record<string, string>, language: string, timeZone = "UTC") {
  const compiled = compileCatalog(messages, language)
  const file = join(dir, `catalog-${count++}.mjs`)
  await writeFile(file, compiled.code)
  const catalog = (await import(file)).default as Record<
    string,
    string | ((a: Record<string, unknown>, f: ReturnType<typeof createFormatters>) => string | RichParts)
  >
  const f = createFormatters(language, timeZone)
  const t = (key: string, args: Record<string, unknown> = {}) => {
    const message = catalog[key]!
    return typeof message === "string" ? message : message(args, f)
  }
  return { ...compiled, catalog, t }
}

describe("plural", () => {
  test("ar selects every category", async () => {
    const { t } = await build({ k: "{n, plural, zero {Z} one {O} two {T} few {F} many {M} other {X}}" }, "ar")
    expect([0, 1, 2, 3, 11, 100].map((n) => t("k", { n }))).toEqual(["Z", "O", "T", "F", "M", "X"])
  })

  test("=0 wins over zero", async () => {
    const { t } = await build({ k: "{n, plural, zero {Z} =0 {exact} other {X}}" }, "ar")
    expect(t("k", { n: 0 })).toBe("exact")
    expect(t("k", { n: 5 })).toBe("X")
  })

  test("offset:1 with #", async () => {
    const { t } = await build(
      { k: "{n, plural, offset:1 =0 {nobody} =1 {just you} one {you and # other} other {you and # others}}" },
      "en",
    )
    expect([0, 1, 2, 3, 1235].map((n) => t("k", { n }))).toEqual([
      "nobody",
      "just you",
      "you and 1 other",
      "you and 2 others",
      "you and 1,234 others",
    ])
  })

  test("selectordinal in en", async () => {
    const { t } = await build({ k: "{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}" }, "en")
    expect([1, 2, 3, 4, 11, 21].map((n) => t("k", { n }))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "21st"])
  })

  test("a nested plural's # is its own, and a select inside sees the outer one", async () => {
    const { t } = await build({ k: "{a, plural, other {{b, plural, other {#}} / {s, select, x {#} other {-}}}}" }, "en")
    expect(t("k", { a: 7, b: 3, s: "x" })).toBe("3 / 7")
  })
})

test("select falls to other", async () => {
  const { t } = await build({ k: "{g, select, female {She} male {He} other {They}}" }, "en")
  expect([t("k", { g: "female" }), t("k", { g: "male" }), t("k", { g: "x" }), t("k", { g: "constructor" })]).toEqual([
    "She",
    "He",
    "They",
    "They",
  ])
})

test("number and date arguments", async () => {
  const { t } = await build({ price: "{n, number, ::currency/EUR}", plain: "{n} / {d}" }, "de")
  expect(t("price", { n: 1234.5 })).toBe("1.234,50\u00a0€")
  expect(t("plain", { n: 1234.5, d: new Date(Date.UTC(2026, 0, 2)) })).toBe("1.234,5 / 2.1.2026")
  const tr = await build({ day: "{d, date, long}" }, "tr", "UTC")
  expect(tr.t("day", { d: new Date(Date.UTC(2026, 9, 28, 23, 30)) })).toBe("28 Ekim 2026")
  const istanbul = await build({ day: "{d, date, long}" }, "tr", "Europe/Istanbul")
  expect(istanbul.t("day", { d: new Date(Date.UTC(2026, 9, 28, 23, 30)) })).toBe("29 Ekim 2026")
})

test("a missing argument renders {name}", async () => {
  const { t } = await build({ k: "Hello {name}, {n, number}", p: "{n, plural, one {# a} other {# b}}" }, "en")
  expect(t("k", { n: 2 })).toBe("Hello {name}, 2")
  expect(t("k")).toBe("Hello {name}, {n}")
  expect(t("p")).toBe("{n} b")
})

test("a message without arguments is a string literal, and the module has no import", async () => {
  const { code, catalog } = await build({ plain: "Bienvenue, l'ami", quoted: "'{x}' ''", withArg: "Hi {name}" }, "fr")
  expect(catalog.plain).toBe("Bienvenue, l'ami")
  expect(catalog.quoted).toBe("{x} '")
  expect(typeof catalog.withArg).toBe("function")
  expect(code).toContain('"plain": "Bienvenue, l\'ami"')
  expect(code).not.toMatch(/\bimport\b/)
})

test("args has the kinds of the message format", () => {
  const { args } = compileCatalog(
    {
      a: "{name} {n, number} {p, number, percent} {d, date} {t, time, short} {c, plural, other {#}} {o, selectordinal, other {#}} {g, select, other {x}}",
      b: "none",
    },
    "en",
  )
  expect(args).toEqual({
    a: { name: "text", n: "number", p: "number", d: "date", t: "date", c: "number", o: "number", g: "select" },
    b: {},
  })
})

test("a name used with two kinds is an error; text plus a kind is that kind", () => {
  expect(compileCatalog({ a: "{n} {n, number}" }, "en").args.a).toEqual({ n: "number" })
  expect(() => compileCatalog({ a: "{n, number} {n, date}" }, "en")).toThrow(
    'locales/en.json "a": HAMUR_E5808 argument "n" is used as both number and date',
  )
})

describe("errors and warnings", () => {
  test("a syntax error names file, key, reason and column", () => {
    expect(() =>
      compileCatalog({ "cart.items": "You have {count, plural, one {x}}" }, "fr", { file: "locales/fr.json" }),
    ).toThrow(
      'locales/fr.json "cart.items": HAMUR_E5807 Syntax error in the message: plural needs an "other" case (column 10)',
    )
  })

  test("a category the language never selects is a warning", () => {
    const warnings: string[] = []
    compileCatalog(
      { x: "{n, plural, one {a} few {b} =3 {c} other {d}}", y: "{n, selectordinal, few {a} other {b}}" },
      "en",
      { file: "locales/en.json", warn: (text) => warnings.push(text) },
    )
    expect(warnings).toEqual(['locales/en.json "x": plural case "few" never applies to en'])
  })
})

describe("number skeletons", () => {
  const one = async (skeleton: string, value: number | bigint, language = "en") =>
    (await build({ k: "{n, number, ::" + skeleton + "}" }, language)).t("k", { n: value })

  test("::percent", async () => {
    expect(await one("percent", 0.256)).toBe("26%")
    expect(await one("percent scale/100", 0.256)).toBe("26%")
  })

  test("::compact-short and ::compact-long", async () => {
    expect(await one("compact-short", 1234)).toBe("1.2K")
    expect(await one("compact-long", 1234)).toBe("1.2 thousand")
  })

  test("::unit/<unit> with unit-width-*", async () => {
    expect(await one("unit/kilometer-per-hour", 50)).toBe("50 km/h")
    expect(await one("unit/kilometer unit-width-full-name", 5)).toBe("5 kilometers")
  })

  test("::currency/<code> with unit-width-narrow", async () => {
    expect(await one("currency/USD unit-width-narrow", 1234.5)).toBe("$1,234.50")
    expect(await one("currency/CAD unit-width-narrow", 3)).toBe("$3.00")
  })

  test("::.00, ::.##, ::sign-always, ::group-off and ::integer", async () => {
    expect(await one(".00", 3)).toBe("3.00")
    expect(await one(".##", 3.14159)).toBe("3.14")
    expect(await one(".##", 3)).toBe("3")
    expect(await one("sign-always", 5)).toBe("+5")
    expect(await one("group-off", 1234567)).toBe("1234567")
    expect(await one("integer", 2.7)).toBe("3")
  })

  test("scale/<n> multiplies the value first", async () => {
    expect(await one("scale/1000", 1.5)).toBe("1,500")
  })

  test("a number skeleton is a number argument and an unknown stem is a build error", () => {
    expect(compileCatalog({ k: "{n, number, ::percent}" }, "en").args.k).toEqual({ n: "number" })
    expect(() =>
      compileCatalog({ price: "Price {p, number, ::scientific}" }, "fr", { file: "locales/fr.json" }),
    ).toThrow(
      'locales/fr.json "price": HAMUR_E5807 Syntax error in the message: number skeleton stem "scientific" is not supported (column 21)',
    )
  })
})

describe("tags", () => {
  test("a message with tags returns parts, any other keeps its shape", async () => {
    const { t, code, tags } = await build(
      {
        k: "Hello <b>{name}</b>, you have <i>{n, plural, one {# item} other {# items}}</i>.",
        plain: "just text",
        arg: "{n}",
      },
      "en",
    )
    expect(t("k", { name: "Ada", n: 2 })).toEqual([
      "Hello ",
      { tag: "b", children: ["Ada"] },
      ", you have ",
      { tag: "i", children: ["2 items"] },
      ".",
    ])
    expect(code).toContain('"plain": "just text",')
    expect(t("plain")).toBe("just text")
    expect(t("arg", { n: 4 })).toBe("4")
    expect(tags).toEqual({ k: ["b", "i"] })
  })

  test("a plural case may hold a tag", async () => {
    const { t } = await build({ k: "{n, plural, one {<b>#</b> item} other {# items}}" }, "en")
    expect(t("k", { n: 1 })).toEqual([{ tag: "b", children: ["1"] }, " item"])
    expect(t("k", { n: 3 })).toEqual(["3 items"])
  })

  test("<br/> has no children and plain text drops every tag", async () => {
    const { t } = await build({ k: "a<br/>b <b>c <i>d</i></b>" }, "en")
    expect(t("k")).toEqual([
      "a",
      { tag: "br", children: [] },
      "b ",
      { tag: "b", children: ["c ", { tag: "i", children: ["d"] }] },
    ])
    expect(richText(t("k") as RichParts)).toBe("ab c d")
  })

  test("a < that is not a tag stays text and the message keeps its shape", async () => {
    const { t, tags } = await build({ k: "1 < 2 and a<3" }, "en")
    expect(t("k")).toBe("1 < 2 and a<3")
    expect(tags).toEqual({})
  })

  test("an unclosed tag is a build error naming file, key and column", () => {
    expect(() => compileCatalog({ "home.bold": "Hi <b>{name}" }, "fr", { file: "locales/fr.json" })).toThrow(
      'locales/fr.json "home.bold": HAMUR_E5807 Syntax error in the message: tag <b> is not closed (column 4)',
    )
  })
})
