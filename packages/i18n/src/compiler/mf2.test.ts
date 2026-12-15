import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { analyzeLocales } from "../build/types.ts"
import { resolveOptions } from "../options.ts"
import { createFormatters } from "../runtime/format.ts"
import { richText } from "../runtime/rich.ts"
import type { RichParts } from "../types.ts"
import { compileCatalog } from "./compile.ts"
import type { DiagnosticError } from "hamur/kit"

const SUITE = join(import.meta.dir, "../../../../tests/i18n/mf2")

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-mf2-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

type Catalog = Record<
  string,
  string | ((a: Record<string, unknown>, f: ReturnType<typeof createFormatters>) => string | RichParts)
>

async function build(messages: Record<string, string>, language = "en") {
  const compiled = compileCatalog(messages, language, { syntax: "mf2" })
  const file = join(dir, "catalog-" + count++ + ".mjs")
  await writeFile(file, compiled.code)
  const catalog = (await import(file)).default as Catalog
  const f = createFormatters(language, "UTC")
  const t = (key: string, args: Record<string, unknown> = {}) => {
    const message = catalog[key]!
    return typeof message === "string" ? message : message(args, f)
  }
  return { ...compiled, catalog, t }
}

const fault = (source: string): string => {
  try {
    compileCatalog({ k: source }, "en", { syntax: "mf2" })
  } catch (error) {
    const { at, text } = error as DiagnosticError
    return `${at}: ${text}`
  }
  return ""
}

interface Case {
  src: string
  exp?: string
  locale?: string
  params?: { name: string; type?: string; value: unknown }[]
  expErrors?: { type: string }[]
}
interface Suite {
  defaultTestProperties?: { locale?: string; bidiIsolation?: string; expErrors?: { type: string }[] }
  tests: Case[]
}

const FILES = [
  "syntax",
  "syntax-errors",
  "data-model-errors",
  "fallback",
  "bidi",
  "pattern-selection",
  "functions/string",
  "functions/number",
  "functions/integer",
  "functions/date",
  "functions/time",
  "functions/datetime",
]
const BUILD_ERRORS = new Set([
  "syntax-error",
  "unknown-function",
  "variant-key-mismatch",
  "missing-fallback-variant",
  "missing-selector-annotation",
  "duplicate-declaration",
  "duplicate-option-name",
  "duplicate-variant",
])
const TEST_FUNCTIONS =
  "the suite's :test: functions are registered by the implementation under test; Hamur has no way to register a function"

for (const name of FILES) {
  const suite = JSON.parse(await readFile(join(SUITE, name + ".json"), "utf8")) as Suite
  const defaults = suite.defaultTestProperties ?? {}
  describe("specification test cases: " + name, () => {
    for (const c of suite.tests) {
      const errors = (c.expErrors ?? defaults.expErrors ?? []).map((error) => error.type)
      const buildError = errors.some((type) => BUILD_ERRORS.has(type))
      const title = JSON.stringify(c.src)
      if (c.src.includes(":test:") && !errors.includes("unknown-function")) {
        test.skip(title + " (" + TEST_FUNCTIONS + ")", () => {})
        continue
      }
      test(title + (errors.includes("unknown-function") ? " (another function is a build error)" : ""), async () => {
        if (buildError) {
          const message = fault(c.src)
          expect(message).toStartWith('locales/en.json "k": ')
          if (errors.includes("syntax-error")) expect(message).toMatch(/ \(column \d+\)$/)
          else if (errors.includes("unknown-function"))
            expect(message).toMatch(/: function :\S+ is not supported \(column \d+\)$/)
          return
        }
        const language = c.locale ?? defaults.locale ?? "en-US"
        const { t } = await build({ k: c.src }, language)
        const args: Record<string, unknown> = {}
        for (const param of c.params ?? [])
          args[param.name] = param.type === "datetime" ? new Date(String(param.value)) : param.value
        const out = t("k", args)
        const text = typeof out === "string" ? out : richText(out)
        if (c.exp !== undefined)
          expect(text).toBe(defaults.bidiIsolation === "default" ? c.exp.replace(/[⁦-⁩]/g, "") : c.exp)
      })
    }
  })
}

describe("function errors and syntax errors", () => {
  test("another function is a build error naming file, key, function and column", () => {
    expect(() => compileCatalog({ "cart.total": "Total: {$n :currency}" }, "fr", { syntax: "mf2" })).toThrow(
      'locales/fr.json "cart.total": HAMUR_E5807 Syntax error in the message: function :currency is not supported (column 12)',
    )
  })

  test("a selector without a function names the column of the selector", () => {
    expect(fault(".match $count * {{x}}")).toBe(
      'locales/en.json "k": Syntax error in the message: .match needs an annotated selector such as {$count :number} (column 8)',
    )
  })

  test.each([
    ["{$x", "expected } (column 4)"],
    [".foo {42} {{x}}", 'unknown keyword ".foo" (column 1)'],
    ["a } b", "unexpected }; write \\} for a brace in text (column 3)"],
    ["{{open", "expected }} to close the pattern (column 7)"],
    [".input {$n :number} .match $n one {{x}}", ".match needs a variant whose keys are all * (column 21)"],
  ])("%j gives its reason and column", (source, text) => {
    expect(fault(source)).toBe('locales/en.json "k": Syntax error in the message: ' + text)
  })
})

describe("module shape", () => {
  test("no import, and a message without arguments is a string literal", async () => {
    const { code, catalog } = await build({ plain: "Hello {|world|} \\{ok\\}", fn: "{$n :number}" })
    expect(code).not.toContain("import")
    expect(catalog.plain).toBe("Hello world {ok}")
    expect(typeof catalog.fn).toBe("function")
    expect(code).toContain('"plain": "Hello world {ok}",')
  })

  test("an empty catalog is an empty module", () => {
    expect(compileCatalog({}, "en", { syntax: "mf2" }).code).toBe("export default {};\n")
  })

  test("argument kinds come from the functions", () => {
    const { args } = compileCatalog(
      {
        a: ".input {$count :number} {{{$count}}}",
        b: "{$n :integer} {$d :datetime} {$s :string} {$p}",
        c: ".local $x = {$when :time} {{{$x}}}",
        d: ".input {$u :string} .match $u * {{x}}",
      },
      "en",
      { syntax: "mf2" },
    )
    expect(args).toEqual({
      a: { count: "number" },
      b: { n: "number", d: "date", s: "text", p: "text" },
      c: { when: "date" },
      d: { u: "text" },
    })
  })

  test("the errors carry their codes", () => {
    const code = (source: string) => {
      try {
        compileCatalog({ k: source }, "en", { syntax: "mf2" })
      } catch (error) {
        return (error as DiagnosticError).code
      }
    }
    expect(code(".match $count * {{x}}")).toBe("HAMUR_E5807")
    expect(code("{$x :number} {$x :date}")).toBe("HAMUR_E5808")
  })

  test("an argument used as a number and as a date is an error", () => {
    expect(fault("{$x :number} {$x :date}")).toBe('locales/en.json "k": argument "x" is used as both number and date')
  })

  test("typegen types .input {$count :number} as number", async () => {
    const root = join(dir, "types" + count++)
    await mkdir(join(root, "locales"), { recursive: true })
    await writeFile(
      join(root, "locales/en.json"),
      JSON.stringify({ cart: { items: ".input {$count :number} {{{$count} items}}" }, hi: "Hello {$name}" }),
    )
    const analysis = await analyzeLocales(
      resolveOptions({ locales: ["en"], defaultLocale: "en", syntax: "mf2" }),
      [root],
      root,
    )
    expect(analysis.messages).toEqual({ "cart.items": { count: "number" }, hi: { name: "string | number" } })
  })
})

describe(".match", () => {
  const items = ".input {$count :number} .match $count one {{{$count} item}} * {{{$count} items}}"

  test("en selects one and the catch-all through Intl.PluralRules", async () => {
    const { t } = await build({ k: items })
    expect([0, 1, 2, 1.5].map((count) => t("k", { count }))).toEqual(["0 items", "1 item", "2 items", "1.5 items"])
  })

  test("ru and ar select their own categories", async () => {
    const ru = await build({ k: ".input {$n :number} .match $n one {{O}} few {{F}} many {{M}} * {{X}}" }, "ru")
    expect([1, 2, 5, 21, 22, 1.5].map((n) => ru.t("k", { n }))).toEqual(["O", "F", "M", "O", "F", "X"])
    const ar = await build(
      { k: ".input {$n :number} .match $n zero {{Z}} one {{O}} two {{T}} few {{F}} many {{M}} * {{X}}" },
      "ar",
    )
    expect([0, 1, 2, 3, 11, 100].map((n) => ar.t("k", { n }))).toEqual(["Z", "O", "T", "F", "M", "X"])
  })

  test("an exact-value key wins over a category", async () => {
    const { t } = await build({ k: ".input {$count :number} .match $count one {{one}} 1 {{exactly one}} * {{other}}" })
    expect([t("k", { count: 1 }), t("k", { count: 2 }), t("k", { count: "1" })]).toEqual([
      "exactly one",
      "other",
      "exactly one",
    ])
  })

  test("select=ordinal uses ordinal categories and select=exact only exact keys", async () => {
    const ordinal = await build({
      k: ".input {$n :number select=ordinal} .match $n one {{{$n}st}} two {{{$n}nd}} few {{{$n}rd}} * {{{$n}th}}",
    })
    expect([1, 2, 3, 4, 11, 21].map((n) => ordinal.t("k", { n }))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "21st"])
    const exact = await build({
      k: ".input {$n :number select=exact} .match $n one {{category}} 1 {{exact}} * {{other}}",
    })
    expect(exact.t("k", { n: 1 })).toBe("exact")
    expect(exact.t("k", { n: 2 })).toBe("other")
  })

  test(":integer selects by its truncated value", async () => {
    const { t } = await build({ k: ".input {$n :integer} .match $n 1 {{one}} * {{other}}" })
    expect(t("k", { n: 1.9 })).toBe("one")
  })

  test("two selectors rank the first one first", async () => {
    const { t } = await build({
      k: ".input {$a :number} .input {$b :string} .match $a $b 1 x {{1,x}} 1 * {{1,*}} * x {{*,x}} * * {{*,*}}",
    })
    expect([
      t("k", { a: 1, b: "x" }),
      t("k", { a: 1, b: "y" }),
      t("k", { a: 2, b: "x" }),
      t("k", { a: 2, b: "y" }),
    ]).toEqual(["1,x", "1,*", "*,x", "*,*"])
  })

  test("a string selector matches its NFC form, and a missing value takes the catch-all", async () => {
    const { t } = await build({ k: ".input {$s :string} .match $s |Ḍ̇| {{normal}} * {{other}}" })
    expect(t("k", { s: "Ḍ̇" })).toBe("normal")
    expect(t("k", {})).toBe("other")
  })

  test("a value that is not a number takes the catch-all", async () => {
    const { t } = await build({ k: items })
    expect(t("k", { count: "many" })).toBe("{$count} items")
  })
})

describe("functions", () => {
  test(":number options map to Intl.NumberFormat", async () => {
    const { t } = await build({
      a: "{$n :number minimumFractionDigits=2}",
      b: "{$n :number signDisplay=always}",
      c: "{$n :number maximumFractionDigits=0}",
      d: "{$n :number useGrouping=never}",
      e: "{$n :number minimumIntegerDigits=3}",
      f: "{$n :integer}",
    })
    expect([
      t("a", { n: 4.2 }),
      t("b", { n: 4 }),
      t("c", { n: 4.6 }),
      t("d", { n: 12345 }),
      t("e", { n: 7 }),
      t("f", { n: 1234.9 }),
    ]).toEqual(["4.20", "+4", "5", "12345", "007", "1,234"])
  })

  test("a value formats in the locale's language", async () => {
    const { t } = await build({ k: "{$n :number} {$m}" }, "fr")
    expect(t("k", { n: 1234.5, m: 1.5 })).toMatch(/^1\s234,5 1,5$/)
  })

  test(":date, :time and :datetime map to Intl.DateTimeFormat in the configured zone", async () => {
    const { t } = await build({
      d: "{|2006-01-02| :date length=long}",
      s: "{|2006-01-02T15:04:06| :time precision=second}",
      m: "{|2006-01-02T15:04:06| :datetime}",
      w: "{$when :date fields=year-month-day-weekday length=long}",
      z: "{|2006-01-02T15:04:06Z| :time timeZone=UTC timeZoneStyle=short}",
    })
    expect(t("d")).toBe("January 2, 2006")
    expect(t("s")).toMatch(/^3:04:06\s?PM$/)
    expect(t("m")).toMatch(/^Jan 2, 2006(?:,| at)? 3:04\s?PM$/)
    expect(t("w", { when: new Date(Date.UTC(2006, 0, 2, 12)) })).toBe("Monday, January 2, 2006")
    expect(t("z")).toMatch(/^3:04\s?PM UTC$/)
  })

  test("a function result keeps its options through .local and .input", async () => {
    const { t } = await build({
      a: ".local $x = {$n :number minimumFractionDigits=2} {{{$x}}}",
      b: ".input {$n :number minimumFractionDigits=2} {{{$n}}}",
      c: ".local $x = {$n :number minimumFractionDigits=2} {{{$x :number minimumFractionDigits=1}}}",
      d: ".local $x = {1.25 :integer} .local $y = {$x :number} {{{$y}}}",
    })
    expect([t("a", { n: 4.2 }), t("b", { n: 4.2 }), t("c", { n: 4.2 }), t("d")]).toEqual(["4.20", "4.20", "4.2", "1"])
  })

  test("an operand a function rejects, or an unresolved variable, prints its fallback", async () => {
    const { t } = await build({
      a: "{$x :number}",
      b: "{horse :date}",
      c: "{:number}",
      d: "hello {$place}",
      e: ".local $v = {$x :number} {{{$v}}}",
    })
    expect([t("a", { x: "foo" }), t("b"), t("c"), t("d"), t("e", { x: "foo" })]).toEqual([
      "{$x}",
      "{|horse|}",
      "{:number}",
      "hello {$place}",
      "{$v}",
    ])
  })

  test("a bad option is ignored", async () => {
    const { t } = await build({ k: "{$n :number minimumFractionDigits=foo}" })
    expect(t("k", { n: 4.2 })).toBe("4.2")
  })

  test("a variable option takes its value from an argument", async () => {
    const { t } = await build({ k: "{$n :number minimumFractionDigits=$digits}" })
    expect(t("k", { n: 4.2, digits: 3 })).toBe("4.200")
  })
})

describe("markup and attributes", () => {
  test("plain text drops the markup and attributes are ignored", async () => {
    const { t } = await build({ k: "{#b}bold{/b} {#img alt=|x| /}{$n @note}", j: "{42 @foo @bar=13}" })
    expect(richText(t("k", { n: "n" }) as RichParts)).toBe("bold n")
    expect(t("j")).toBe("42")
  })

  test("markup becomes tag nodes and the compile result lists the tag names", async () => {
    const { t, tags } = await build({ k: "Hi {#b}{$name}{/b}{#br/}!", plain: "no tags", loose: "{#a}x{/b}{#c}y" })
    expect(t("k", { name: "Ada" })).toEqual(["Hi ", { tag: "b", children: ["Ada"] }, { tag: "br", children: [] }, "!"])
    expect(tags).toEqual({ k: ["b", "br"], loose: ["a", "b", "c"] })
  })

  test("an unpaired open tag closes at the end of the pattern and a stray close is ignored", async () => {
    const { t } = await build({ k: "{#a}x{/b}{#c}y" })
    expect(t("k")).toEqual([{ tag: "a", children: ["x", { tag: "c", children: ["y"] }] }])
  })

  test("a variant with markup returns parts and one without returns text", async () => {
    const { t } = await build({ k: ".input {$n :number} .match $n one {{{#b}one{/b}}} * {{many}}" })
    expect(t("k", { n: 1 })).toEqual([{ tag: "b", children: ["one"] }])
    expect(t("k", { n: 2 })).toBe("many")
  })
})

describe("MF1 stays the default", () => {
  test("a message without syntax is MF1", () => {
    expect(compileCatalog({ k: "{n, plural, one {#} other {#}}" }, "en").args).toEqual({ k: { n: "number" } })
  })
})
