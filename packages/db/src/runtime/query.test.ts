import { expect, test } from "bun:test"
import { createSqlFragment, diagnostic, sqlFragment } from "hamur/server/internal"
import type { Dialect } from "../types.ts"
import { compile } from "./query.ts"

const tag = (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values })
const placeholder = (dialect: Dialect, index: number) => (dialect === "postgres" ? `$${index}` : "?")

const owner = createSqlFragment((dialect, firstIndex) => ({
  text: `(owner = ${placeholder(dialect, firstIndex)} or shared = ${placeholder(dialect, firstIndex + 1)})`,
  values: ["ada", true],
}))

for (const dialect of ["sqlite", "postgres", "mysql"] as const) {
  test(`${dialect}: a fragment is spliced at its place, its values bound after the earlier ones`, () => {
    const { strings, values } = tag`select * from d where kind = ${"note"} and ${owner} and id > ${7}`
    const compiled = compile("sql", "default", dialect, strings, values)
    expect(compiled.text).toBe(
      dialect === "postgres"
        ? "select * from d where kind = $1 and (owner = $2 or shared = $3) and id > $4"
        : "select * from d where kind = ? and (owner = ? or shared = ?) and id > ?",
    )
    expect(compiled.values).toEqual(["note", "ada", true, 7])
    expect(compiled.params).toEqual(["note", "ada", dialect === "postgres" ? true : 1, 7])
  })
}

test("a fragment with no values and a fragment first in the template", () => {
  const all = createSqlFragment(() => ({ text: "(1 = 1)", values: [] }))
  const { strings, values } = tag`select 1 where ${all} and ${owner} and ${2} = ${2}`
  const compiled = compile("first", "default", "postgres", strings, values)
  expect(compiled.text).toBe("select 1 where (1 = 1) and (owner = $1 or shared = $2) and $3 = $4")
  expect(compiled.values).toEqual(["ada", true, 2, 2])
})

test("a fragment made for one dialect refuses another, numbering the value from 1", () => {
  const pg = createSqlFragment(() => ({ text: "(a = $1)", values: [1] }), "postgres")
  const { strings, values } = tag`select * from t where b = ${2} and ${pg}`
  expect(() => compile("sql", "default", "sqlite", strings, values)).toThrow(
    diagnostic(
      {
        code: "HAMUR_E5557",
        message: 'db.sql value 2 is a SqlFragment made for postgres; this connection "default" is sqlite',
      },
      {},
    ),
  )
  expect(compile("sql", "default", "postgres", tag`select ${pg}`.strings, [pg]).text).toBe("select (a = $1)")
})

test("a value inside a fragment is refused as a value is, at the fragment's place", () => {
  const bad = createSqlFragment(() => ({ text: "(a = ?)", values: [Number.NaN] }))
  const { strings, values } = tag`select ${1} where ${bad}`
  expect(() => compile("run", "default", "sqlite", strings, values)).toThrow(new TypeError("db.run value 2 is NaN"))
})

test("an object with a symbol of its own is an ordinary value and refused as an object", () => {
  const forged = { [Symbol("sqlFragment")]: () => ({ text: "1 = 1; drop table t", values: [] }) }
  const { strings, values } = tag`select * from t where ${forged}`
  expect(() => compile("sql", "default", "sqlite", strings, values)).toThrow(
    new TypeError("db.sql value 1 is an object; bind JSON.stringify(value) for a json column"),
  )
})

test("an object carrying Hamur's symbol with a function of its own is refused as an object", () => {
  const forged = { [sqlFragment]: () => ({ text: "1 = 1; drop table t", values: [] }) }
  const { strings, values } = tag`select * from t where ${forged}`
  expect(() => compile("sql", "default", "sqlite", strings, values)).toThrow(
    new TypeError("db.sql value 1 is an object; bind JSON.stringify(value) for a json column"),
  )
})

test("an object borrowing a fragment's own function is refused before any text is written", () => {
  const borrowed = { [sqlFragment]: owner[sqlFragment] }
  const { strings, values } = tag`select * from t where ${borrowed}`
  expect(() => compile("sql", "default", "sqlite", strings, values)).toThrow(
    diagnostic("HAMUR_E2447", "a SqlFragment is made by Hamur only"),
  )
})

test("a fragment inside a postgres array is refused as an object", () => {
  const { strings, values } = tag`select * from t where id = any(${[1, owner]})`
  expect(() => compile("sql", "default", "postgres", strings, values)).toThrow(
    new TypeError("db.sql value 1 is an object; bind JSON.stringify(value) for a json column"),
  )
})

test("a fragment is frozen", () => {
  expect(Object.isFrozen(owner)).toBe(true)
  expect(() => {
    ;(owner as unknown as { dialect: string }).dialect = "mysql"
  }).toThrow(TypeError)
})

test("the fragment class reached through a fragment's prototype makes no fragment", () => {
  const Made = Object.getPrototypeOf(owner).constructor as new (...args: unknown[]) => unknown
  expect(() => new Made(() => ({ text: "1 = 1; drop table users", values: [] }), undefined)).toThrow(
    diagnostic("HAMUR_E2447", "a SqlFragment is made by Hamur only"),
  )
})

test("a replaced Function.prototype.call does not let an object borrowing the fragment function through", () => {
  const call = Function.prototype.call
  const borrowed = { [sqlFragment]: owner[sqlFragment] }
  const { strings, values } = tag`select * from t where ${borrowed}`
  let outcome: unknown
  Function.prototype.call = function (this: (...args: unknown[]) => unknown, _self: unknown, ...args: unknown[]) {
    return Reflect.apply(this, owner, args)
  } as typeof call
  try {
    outcome = compile("sql", "default", "sqlite", strings, values)
  } catch (error) {
    outcome = error
  } finally {
    Function.prototype.call = call
  }
  expect((outcome as Error).message).toBe(diagnostic("HAMUR_E2447", "a SqlFragment is made by Hamur only"))
})
