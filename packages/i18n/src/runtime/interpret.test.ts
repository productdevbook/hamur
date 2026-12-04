import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { compileCatalog } from "../compiler/compile.ts"
import { createFormatters, type Formatters } from "./format.ts"
import { interpretCatalog, parseCatalog } from "./interpret.ts"
import type { Catalog, Message } from "./messages.ts"

const SUITE = join(import.meta.dir, "../../../../tests/i18n/mf2")

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-interpret-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function compiled(messages: Record<string, string>, language: string, syntax: "mf1" | "mf2"): Promise<Catalog> {
  const file = join(dir, "catalog-" + count++ + ".mjs")
  await writeFile(file, compileCatalog(messages, language, { syntax }).code)
  return (await import(file)).default as Catalog
}

const run = (message: Message | undefined, args: Record<string, unknown>, f: Formatters) =>
  typeof message === "function" ? message(args, f) : message

/** The interpreter of the messages after a JSON round trip, as `useStorage("cache")` gives them back. */
function interpreted(messages: Record<string, string>, syntax: "mf1" | "mf2"): Catalog {
  const { parsed, skipped } = parseCatalog(messages, syntax)
  expect(skipped).toEqual([])
  return interpretCatalog(JSON.parse(JSON.stringify(parsed)), syntax)
}

const MF1: Record<string, string> = {
  plain: "Plain text",
  empty: "",
  quoted: "It''s '{quoted}' and '#'",
  hello: "Hello {name}!",
  number: "{n, number}",
  integer: "{n, number, integer}",
  percent: "{ratio, number, percent}",
  currency: "{n, number, ::currency/EUR}",
  compact: "{n, number, ::compact-short}",
  scaled: "{ratio, number, ::percent scale/100}",
  unit: "{speed, number, ::unit/kilometer-per-hour}",
  date: "{at, date, long}",
  time: "{at, time, short}",
  plain_arg: "{at} and {n} and {name}",
  plural: "{count, plural, =0 {none} one {# item} other {# items}}",
  offset: "{count, plural, offset:1 =0 {nobody} =1 {just {name}} one {{name} and # other} other {{name} and # others}}",
  ordinal: "{place, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}",
  select: "{g, select, female {She} male {He} other {They}} said",
  nested:
    "{count, plural, one {{g, select, female {# woman} other {# person}}} other {{g, select, female {# women} other {# people}}}}",
  rich: "Hello <b>{name}</b>, <i>you</i>!",
  richPlural: "{count, plural, one {<b>one</b> left} other {<i>#</i> left}}",
  richNested: "<b>bold <i>{name}</i></b><br/>end",
  lessThan: "x < y and a <3 b",
}

const ARGS: Record<string, unknown>[] = [
  {
    name: "Ada",
    n: 1234.5,
    ratio: 0.256,
    speed: 50,
    at: new Date(Date.UTC(2026, 0, 3, 12, 30)),
    count: 1,
    place: 2,
    g: "female",
  },
  { name: "Bo", n: -0, ratio: 1, speed: 0, at: 0, count: 5, place: 23, g: "male" },
  { count: 0, place: 11, g: "x" },
  {},
]

describe("MF1: the interpreter prints what the compiled module prints", () => {
  for (const language of ["en", "fr-FR", "ar-EG"]) {
    test(language, async () => {
      const module = await compiled(MF1, language, "mf1")
      const walked = interpreted(MF1, "mf1")
      for (const key of Object.keys(MF1)) {
        expect(typeof walked[key], key).toBe(typeof module[key])
        for (const args of ARGS)
          expect(run(walked[key], args, createFormatters(language, "UTC")), key + " " + JSON.stringify(args)).toEqual(
            run(module[key], args, createFormatters(language, "UTC")),
          )
      }
    })
  }
})

interface Case {
  src: string
  locale?: string
  params?: { name: string; type?: string; value: unknown }[]
}

/** `pattern-selection` is left out: every case of it calls a `:test:` function the implementation under test registers. */
const FILES = [
  "syntax",
  "fallback",
  "bidi",
  "functions/string",
  "functions/number",
  "functions/integer",
  "functions/date",
  "functions/time",
  "functions/datetime",
]

describe("MF2: the interpreter prints what the compiled module prints for every case of the specification's suite that builds", () => {
  for (const name of FILES) {
    test(name, async () => {
      const suite = JSON.parse(await readFile(join(SUITE, name + ".json"), "utf8")) as {
        defaultTestProperties?: { locale?: string }
        tests: Case[]
      }
      let compared = 0
      for (const c of suite.tests) {
        if (c.src.includes(":test:")) continue
        const language = c.locale ?? suite.defaultTestProperties?.locale ?? "en-US"
        let module: Catalog
        try {
          module = await compiled({ k: c.src }, language, "mf2")
        } catch {
          continue
        }
        const args: Record<string, unknown> = {}
        for (const param of c.params ?? [])
          args[param.name] = param.type === "datetime" ? new Date(String(param.value)) : param.value
        const walked = interpreted({ k: c.src }, "mf2")
        expect(run(walked.k, args, createFormatters(language, "UTC")), c.src).toEqual(
          run(module.k, args, createFormatters(language, "UTC")),
        )
        compared++
      }
      expect(compared).toBeGreaterThan(0)
    })
  }
})

describe("parseCatalog", () => {
  test("a message that does not parse, or is not a string, is skipped with its reason and column", () => {
    const { messages, parsed, skipped } = parseCatalog({ ok: "Fine", "promo.title": "Sale {", n: 3 }, "mf1")
    expect(Object.keys(parsed)).toEqual(["ok"])
    expect({ ...messages }).toEqual({ ok: "Fine" })
    expect(skipped).toEqual([
      { key: "promo.title", reason: 'unclosed "{" (column 7)' },
      { key: "n", reason: "a message must be a string" },
    ])
  })

  test("an MF2 function the build does not know is skipped as the build refuses it", () => {
    expect(parseCatalog({ total: "Total: {$n :currency}" }, "mf2").skipped).toEqual([
      { key: "total", reason: "function :currency is not supported (column 12)" },
    ])
  })

  test("anything but an object gives no message", () => {
    for (const value of [null, "x", ["a"], 3]) expect(Object.keys(parseCatalog(value, "mf1").parsed)).toEqual([])
  })

  test("a key such as __proto__ or constructor is a message like any other and touches no prototype", () => {
    const catalog = interpretCatalog(
      parseCatalog(JSON.parse('{"__proto__": "P", "constructor": "C"}'), "mf1").parsed,
      "mf1",
    )
    expect(Object.hasOwn(catalog, "__proto__")).toBe(true)
    expect(catalog["constructor" as string]).toBe("C")
    expect(Object.getPrototypeOf(catalog)).toBeNull()
    expect(({} as Record<string, unknown>).P).toBeUndefined()
  })
})

test("the interpreter builds no code at run time, so Workers run it", async () => {
  for (const file of ["interpret.ts", "../compiler/parse.ts", "../compiler/mf2-parse.ts", "../compiler/skeleton.ts"]) {
    const source = await readFile(join(import.meta.dir, file), "utf8")
    expect(source, file).not.toMatch(/\bnew Function\b|\beval\s*\(/)
  }
})
