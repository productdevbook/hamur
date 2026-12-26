import { describe, expect, test } from "bun:test"
import { apiChanges, describeChanges } from "./api-changes.ts"

const NAME = "@hamur/m"
type Stability = Record<string, string>

const report = (entries: Record<string, string>, after = "") =>
  `// Written by scripts/api-report.ts.\n\n${Object.entries(entries)
    .map(([specifier, body]) => {
      const lines = body.split("\n").map((line) => (line ? `  ${line}` : line))
      return `// ${specifier}\ndeclare module "${specifier}" {\n${lines.join("\n")}\n}`
    })
    .join("\n\n")}\n${after}`

const snapshot = (text: string, stability: Stability = {}) => ({
  manifest: { name: NAME, exports: {}, hamur: { stability } },
  report: text,
})

const between = (before: string, after: string, was: Stability = {}, now: Stability = was) =>
  apiChanges(snapshot(report({ [NAME]: before }), was), snapshot(report({ [NAME]: after }), now)).map(
    ({ name, kind, tier }) => `${tier} ${kind} ${name}`,
  )

const OPTIONS = `export interface Options {
  name: string
  when: {
    at: Date
  }
}`

describe("apiChanges", () => {
  test("a name that is gone, one that is no longer exported and an entry that is gone are removed", () => {
    expect(between("export const a: 1\nexport const b: 2", "export const a: 1")).toEqual(["stable removed b"])
    expect(between("export type A = string", "type A = string")).toEqual(["stable removed A"])
    const changes = apiChanges(
      snapshot(report({ [NAME]: "export const a: 1", [`${NAME}/kit`]: "export const k: 1" })),
      snapshot(report({ [NAME]: "export const a: 1" })),
    )
    expect(changes).toEqual([{ specifier: `${NAME}/kit`, kind: "removed", tier: "stable" }])
  })

  test("a changed parameter, member or type is a change; a new name is none", () => {
    expect(between("export function f(a: string): void", "export function f(a: number): void")).toEqual([
      "stable changed f",
    ])
    expect(between("export function f(a: string): void", "export function f(a: string, b: number): void")).toEqual([
      "stable changed f",
    ])
    expect(between(OPTIONS, OPTIONS.replace("name: string", "name?: string"))).toEqual(["stable changed Options"])
    expect(between(OPTIONS, OPTIONS.replace("  name: string\n", ""))).toEqual(["stable changed Options"])
    expect(between(OPTIONS, OPTIONS.replace("at: Date", "at: Date\n    zone: string"))).toEqual([
      "stable changed Options",
    ])
    expect(between("export const a: 1", "export const a: 1\nexport const b: 2")).toEqual([])
  })

  test("a type that no name exports counts when it changed, not when it is gone", () => {
    const uses = "export function send(input: Input): void"
    expect(
      between(`interface Input {\n  id: string\n}\n${uses}`, `interface Input {\n  id: number\n}\n${uses}`),
    ).toEqual(["stable changed Input"])
    expect(between(`type Old = string\n${uses}`, uses)).toEqual([])
  })

  test("an added optional member or a last optional parameter is no change", () => {
    expect(between(OPTIONS, OPTIONS.replace("{\n  name", "{\n  first?: Map<string, number>\n  name"))).toEqual([])
    expect(between(OPTIONS, OPTIONS.replace("at: Date", "at: Date\n    zone?(name: string): string"))).toEqual([])
    expect(between(OPTIONS, OPTIONS.replace(/\}$/, "  readonly last?: { a: 1 }\n}"))).toEqual([])
    expect(between("export interface A {}", "export interface A {\n  b?: string\n}")).toEqual([])
    expect(between("export function f(): void", "export function f(a?: string): void")).toEqual([])
    expect(between("export function f(a: string): void", "export function f(a: string, b?: Map<1, 2>): void")).toEqual(
      [],
    )
    expect(between("export function f(a: string): void", "export function f(b?: string, a: string): void")).toEqual([
      "stable changed f",
    ])
  })

  test("a readonly member that a constant gains is no change, one that a type or a parameter gains is", () => {
    const table = (rows: string, kind = "export const T:") => `${kind} {\n${rows}  } & {\n    readonly z: 1\n  }`
    const a = '    readonly A: {\n      readonly title: "a"\n    }\n'
    const b = '    readonly B: {\n      readonly title: "b"\n    }\n'
    expect(between(table(a), table(a + b))).toEqual([])
    expect(between(table(b), table(a + b))).toEqual([])
    expect(between(table(a + b), table(a))).toEqual(["stable changed T"])
    expect(between(table(a), table(a.replace('"a"', '"c"')))).toEqual(["stable changed T"])
    expect(between(table(a), table(a + b.replace("readonly B", "B")))).toEqual(["stable changed T"])
    expect(between(table(a, "export type T ="), table(a + b, "export type T ="))).toEqual(["stable changed T"])
    expect(
      between(
        "export const f: (o: { readonly a: 1 }) => void",
        "export const f: (o: { readonly a: 1; readonly b: 2 }) => void",
      ),
    ).toEqual(["stable changed f"])
  })

  test("an added overload is no change, a removed one is", () => {
    const one = "export function f(a: string): void"
    const two = `${one}\nexport function f(a: number): void`
    expect(between(one, two)).toEqual([])
    expect(between(two, one)).toEqual(["stable changed f"])
  })

  test("a declaration the formatter breaks over lines, and a moved source file, are no change", () => {
    expect(
      between(
        'export type A = "a" | "b"\nexport function f(o: { a: 1; b: 2 }, c: string): void',
        'export type A =\n  | "a"\n  | "b"\nexport function f(\n  o: {\n    a: 1\n    b: 2\n  },\n  c: string,\n): void',
      ),
    ).toEqual([])
    expect(between('export const a: import("./src/a.ts").A', 'export const a: import("./src/b/a.ts").A')).toEqual([])
    expect(between('export const a: import("lib/core").A', 'export const a: import("lib/core.js").A')).toEqual([])
    expect(between('export const a: import("lib/core").A', 'export const a: import("lib/other.js").A')).toEqual([
      "stable changed a",
    ])
  })

  test("an entry's tier and a name's tag make the change experimental", () => {
    const tag = "/** @experimental experimental.webmcp */\n"
    expect(between("export const a: 1", "export const a: 2", { ".": "experimental" })).toEqual([
      "experimental changed a",
    ])
    expect(between(`${tag}export const a: 1\nexport const b: 1`, `${tag}export const a: 2\nexport const b: 2`)).toEqual(
      ["experimental changed a", "stable changed b"],
    )
    expect(between(`${tag}export const a: 1`, "")).toEqual(["experimental removed a"])
  })

  test("a stable name or entry that becomes experimental is a change of a stable one, the other way is none", () => {
    const tag = "/** @experimental experimental.webmcp */\n"
    expect(between("export const a: 1", `${tag}export const a: 1`)).toEqual(["stable changed a"])
    expect(between(`${tag}export const a: 1`, "export const a: 1")).toEqual([])
    expect(between("export const a: 1", "export const a: 1", {}, { ".": "experimental" })).toEqual(["stable changed a"])
    expect(between("export const a: 1", "export const a: 1", { ".": "experimental" }, {})).toEqual([])
  })

  test("what an entry adds to another module is compared too", () => {
    const augmented = (type: string) =>
      report(
        { [NAME]: "export const a: 1" },
        `declare module "hamur" {\n  interface HamurConfig {\n    m?: ${type}\n  }\n}\n`,
      )
    expect(apiChanges(snapshot(augmented("string")), snapshot(augmented("number")))).toEqual([
      { specifier: NAME, name: 'HamurConfig in "hamur"', kind: "changed", tier: "stable" },
    ])
  })
})

test("describeChanges writes one line for each entry", () => {
  expect(
    describeChanges([
      { specifier: "hamur", name: "a", kind: "changed", tier: "stable" },
      { specifier: "hamur", name: "b", kind: "removed", tier: "stable" },
      { specifier: "hamur", name: "c", kind: "changed", tier: "experimental" },
      { specifier: "hamur/kit", kind: "removed", tier: "stable" },
    ]),
  ).toEqual(["Declarations of `hamur`: removed `b`; changed `a`, `c` (experimental)", "Removed the entry `hamur/kit`"])
})
