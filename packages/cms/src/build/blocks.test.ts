import { expect, test } from "bun:test"
import Callout, { propsSchema } from "../../../../apps/web/samples/cms/app/components/content/Callout.ts"
import Alert from "../../../../apps/web/samples/content/app/components/content/Alert.ts"
import Greeting from "../../../../apps/web/samples/testing/html/app/components/Greeting.ts"
import { declaredProps, fingerprintOf, type Block } from "./blocks.ts"

const props = (...names: string[]) => ({ properties: Object.fromEntries(names.map((name) => [name, {}])) })

test("the props a JSON Schema declares are those of its branches and references too, never children", () => {
  const $defs = { base: { ...props("a", "children"), allOf: [{ $ref: "#" }] }, "x/y": props("slashed") }
  expect(
    declaredProps({
      $defs,
      ...props("z"),
      allOf: [{ $ref: "#/$defs/base" }, { $ref: "#/$defs/x~1y" }, { $ref: "https://a.test/schema" }],
      anyOf: [props("b")],
      oneOf: [{ anyOf: [props("c")] }],
      if: props("no"),
      then: props("d"),
      else: props("e"),
    }),
  ).toEqual(["a", "b", "c", "d", "e", "slashed", "z"])
  expect(declaredProps({ type: "object" })).toEqual([])
  expect(declaredProps({})).toBeNull()
})

test("the fingerprint changes with a schema and with the file of one", () => {
  const block = { name: "callout", schema: props("a"), props: ["a"], hash: "1" } as unknown as Block
  const of = (change: Partial<Block>) => fingerprintOf([{ ...block, ...change }])
  expect(of({})).toBe(of({ file: "/elsewhere" }))
  expect(new Set([of({}), of({ schema: props("b") }), of({ hash: "2" }), fingerprintOf([])]).size).toBe(4)
})

test("the components of the docs write a prop as text", async () => {
  const title = "<img src=x onerror=alert(1)>"
  for (const html of [Callout({ type: "tip", title }), Alert({ title }), Greeting({ name: title })])
    expect(html).not.toContain("<img")
  expect(await propsSchema["~standard"].validate({ type: "tip", title: 1 })).toEqual({
    issues: [{ message: "Expected a string", path: ["title"] }],
  })
})
