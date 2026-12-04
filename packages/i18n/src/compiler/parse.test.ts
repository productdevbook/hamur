import { describe, expect, test } from "bun:test"
import { MessageSyntaxError, parseMessage } from "./parse.ts"

describe("the message format table", () => {
  test("text, '' and quoted braces are literal text", () => {
    expect(parseMessage("Hello, world")).toEqual([{ type: "text", value: "Hello, world" }])
    expect(parseMessage("it''s")).toEqual([{ type: "text", value: "it's" }])
    expect(parseMessage("'{x}'")).toEqual([{ type: "text", value: "{x}" }])
    expect(parseMessage("a '{b}' c ''d''")).toEqual([{ type: "text", value: "a {b} c 'd'" }])
    expect(parseMessage("don't")).toEqual([{ type: "text", value: "don't" }])
    expect(parseMessage("")).toEqual([])
  })

  test("{name} is an argument", () => {
    expect(parseMessage("Hi {name}!")).toEqual([
      { type: "text", value: "Hi " },
      { type: "arg", name: "name" },
      { type: "text", value: "!" },
    ])
    expect(parseMessage("{ name }")).toEqual([{ type: "arg", name: "name" }])
  })

  test("number styles", () => {
    expect(parseMessage("{n, number}")).toEqual([{ type: "number", name: "n", style: "decimal" }])
    expect(parseMessage("{n, number, integer}")).toEqual([{ type: "number", name: "n", style: "integer" }])
    expect(parseMessage("{n, number, percent}")).toEqual([{ type: "number", name: "n", style: "percent" }])
    expect(parseMessage("{n, number, ::currency/EUR}")).toEqual([
      { type: "number", name: "n", style: "currency", currency: "EUR" },
    ])
  })

  test("date and time styles, medium by default", () => {
    expect(parseMessage("{d, date}")).toEqual([{ type: "date", name: "d", kind: "date", style: "medium" }])
    for (const style of ["short", "medium", "long", "full"] as const) {
      expect(parseMessage(`{d, date, ${style}}`)).toEqual([{ type: "date", name: "d", kind: "date", style }])
      expect(parseMessage(`{d, time, ${style}}`)).toEqual([{ type: "date", name: "d", kind: "time", style }])
    }
  })

  test("plural with offset, exact cases and #", () => {
    expect(parseMessage("{n, plural, offset:1 =0 {none} one {# item} other {# items}}")).toEqual([
      {
        type: "plural",
        name: "n",
        ordinal: false,
        offset: 1,
        cases: [
          { key: "=0", body: [{ type: "text", value: "none" }] },
          { key: "one", body: [{ type: "pound" }, { type: "text", value: " item" }] },
          { key: "other", body: [{ type: "pound" }, { type: "text", value: " items" }] },
        ],
      },
    ])
  })

  test("selectordinal", () => {
    expect(parseMessage("{n, selectordinal, one {#st} other {#th}}")).toEqual([
      {
        type: "plural",
        name: "n",
        ordinal: true,
        offset: 0,
        cases: [
          { key: "one", body: [{ type: "pound" }, { type: "text", value: "st" }] },
          { key: "other", body: [{ type: "pound" }, { type: "text", value: "th" }] },
        ],
      },
    ])
  })

  test("select, with nesting", () => {
    expect(parseMessage("{x, select, a {A {n, plural, other {#}}} other {B}}")).toEqual([
      {
        type: "select",
        name: "x",
        cases: [
          {
            key: "a",
            body: [
              { type: "text", value: "A " },
              {
                type: "plural",
                name: "n",
                ordinal: false,
                offset: 0,
                cases: [{ key: "other", body: [{ type: "pound" }] }],
              },
            ],
          },
          { key: "other", body: [{ type: "text", value: "B" }] },
        ],
      },
    ])
  })

  test("a # outside a plural is text; inside a select in a plural it counts", () => {
    expect(parseMessage("No. #1")).toEqual([{ type: "text", value: "No. #1" }])
    expect(parseMessage("{x, select, a {#} other {#}}")).toEqual([
      {
        type: "select",
        name: "x",
        cases: [
          { key: "a", body: [{ type: "text", value: "#" }] },
          { key: "other", body: [{ type: "text", value: "#" }] },
        ],
      },
    ])
    const [plural] = parseMessage("{n, plural, other {{x, select, a {#} other {-}}}}")
    expect(JSON.stringify(plural)).toContain('{"type":"pound"}')
    expect(parseMessage("{n, plural, other {'#' #}}")[0]).toMatchObject({
      cases: [{ body: [{ type: "text", value: "# " }, { type: "pound" }] }],
    })
  })
})

describe("errors give the reason and the column", () => {
  const fault = (source: string): { reason: string; column: number } => {
    try {
      parseMessage(source)
    } catch (error) {
      expect(error).toBeInstanceOf(MessageSyntaxError)
      const { reason, offset } = error as MessageSyntaxError
      return { reason, column: offset + 1 }
    }
    throw new Error(`${JSON.stringify(source)} parsed`)
  }

  test.each([
    ["Hello {name", 'unclosed "{"', 7],
    ["Hello {n, plural, one {x}", 'unclosed "{"', 7],
    ["a {b, plural, one {x", 'unclosed "{"', 19],
    ["a } b", 'unmatched "}"', 3],
    ["{n, choice, 0 {a}}", 'unknown argument type "choice"', 5],
    ["{n, number, bogus}", 'unknown number style "bogus"', 13],
    ["{n, number, ::scientific}", 'number skeleton stem "scientific" is not supported', 15],
    ["{n, number, ::percent bogus/1}", 'number skeleton stem "bogus" is not supported', 23],
    ["{n, number, ::unit/furlong}", 'number skeleton unit "furlong" is not supported', 15],
    [
      "{n, number, ::unit-width-short}",
      'number skeleton "unit-width-short" needs a unit/<unit> or currency/<code> stem',
      15,
    ],
    ["{n, number, ::currency/EUR unit-width-short}", 'number skeleton stem "unit-width-short" is not supported', 28],
    ["{n, number, ::scale/x}", 'number skeleton scale "x" is not a number', 15],
    ["Hi <b>{name}", "tag <b> is not closed", 4],
    ["<b><i>x</b></i>", "tag <i> is not closed", 4],
    ["a </b>", "closing tag </b> has no opening tag", 3],
    ["{n, plural, one {<b>x} other {y}}", "tag <b> is not closed", 18],
    ["{d, date, tiny}", 'unknown date style "tiny"', 11],
    ["{d, time, tiny}", 'unknown time style "tiny"', 11],
    ["{n, plural, one {a} one {b} other {c}}", 'duplicate case "one"', 21],
    ["{n, select, a {x}}", 'select needs an "other" case', 1],
    ["x {n, plural, one {a}}", 'plural needs an "other" case', 3],
    ["{n, selectordinal, one {a}}", 'selectordinal needs an "other" case', 1],
    ["{x, select, offset:1 other {a}}", '"offset" is only valid in a plural', 13],
    [
      "{n, plural, few2 {a} other {b}}",
      '"few2" is not a plural case; use =<integer>, zero, one, two, few, many or other',
      13,
    ],
    [
      "{n, plural, =x {a} other {b}}",
      '"=x" is not a plural case; use =<integer>, zero, one, two, few, many or other',
      13,
    ],
    ["{n, plural, offset: other {b}}", "offset must be an integer", 21],
    ["{}", "expected an argument name", 2],
    ["{n, }", "expected an argument type", 5],
    ["{n x}", 'expected "," or "}" after "n"', 4],
    ["{n, plural one {a}}", 'expected "," after "plural"', 12],
    ["{n, plural, one a}", 'expected "{" after case "one"', 17],
  ] as const)("%j", (source, reason, column) => {
    expect(fault(source)).toEqual({ reason, column })
  })

  test("the message carries the column", () => {
    expect(() => parseMessage("x {n, plural, one {a}}")).toThrow('plural needs an "other" case (column 3)')
  })
})

describe("number skeletons", () => {
  const skeleton = (text: string) => parseMessage("{n, number, " + text + "}")[0]

  test.each([
    ["::percent", { style: "percent" }, undefined],
    ["::percent scale/100", { style: "percent" }, undefined],
    ["::scale/1000", {}, 1000],
    ["::compact-short", { notation: "compact", compactDisplay: "short" }, undefined],
    ["::compact-long", { notation: "compact", compactDisplay: "long" }, undefined],
    ["::unit/kilometer-per-hour", { style: "unit", unit: "kilometer-per-hour" }, undefined],
    ["::unit/meter unit-width-full-name", { style: "unit", unit: "meter", unitDisplay: "long" }, undefined],
    ["::unit/meter unit-width-narrow", { style: "unit", unit: "meter", unitDisplay: "narrow" }, undefined],
    [
      "::currency/eur unit-width-narrow",
      { style: "currency", currency: "EUR", currencyDisplay: "narrowSymbol" },
      undefined,
    ],
    ["::.00", { minimumFractionDigits: 2, maximumFractionDigits: 2 }, undefined],
    ["::.##", { minimumFractionDigits: 0, maximumFractionDigits: 2 }, undefined],
    ["::.0#", { minimumFractionDigits: 1, maximumFractionDigits: 2 }, undefined],
    ["::sign-always", { signDisplay: "always" }, undefined],
    ["::group-off", { useGrouping: false }, undefined],
    ["::integer", { maximumFractionDigits: 0 }, undefined],
    ["::compact-short sign-always", { notation: "compact", compactDisplay: "short", signDisplay: "always" }, undefined],
  ] as const)("%j", (text, options, scale) => {
    expect(skeleton(text)).toEqual(
      scale === undefined
        ? { type: "number", name: "n", style: "skeleton", options }
        : { type: "number", name: "n", style: "skeleton", options, scale },
    )
  })
})

describe("tags", () => {
  test("<b>…</b> and <br/> are tag nodes, nested", () => {
    expect(parseMessage("a <b>x <i>{n}</i></b><br/>c")).toEqual([
      { type: "text", value: "a " },
      {
        type: "tag",
        name: "b",
        children: [
          { type: "text", value: "x " },
          { type: "tag", name: "i", children: [{ type: "arg", name: "n" }] },
        ],
      },
      { type: "tag", name: "br", children: [] },
      { type: "text", value: "c" },
    ])
  })

  test("a tag may sit inside a plural case and hold #", () => {
    expect(parseMessage("{n, plural, one {<b>#</b>} other {x}}")).toEqual([
      {
        type: "plural",
        name: "n",
        ordinal: false,
        offset: 0,
        cases: [
          { key: "one", body: [{ type: "tag", name: "b", children: [{ type: "pound" }] }] },
          { key: "other", body: [{ type: "text", value: "x" }] },
        ],
      },
    ])
  })

  test("a < that is not a tag stays text", () => {
    expect(parseMessage("1 < 2, a<3, <b c>, <>, <1>, x <")).toEqual([
      { type: "text", value: "1 < 2, a<3, <b c>, <>, <1>, x <" },
    ])
  })
})
