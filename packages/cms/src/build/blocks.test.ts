import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import Callout, { propsSchema } from "../../../../apps/web/samples/cms/app/components/content/Callout.ts"
import Alert from "../../../../apps/web/samples/content/app/components/content/Alert.ts"
import Greeting from "../../../../apps/web/samples/testing/html/app/components/Greeting.ts"
import { declaredProps, fingerprintOf, sourcesHash, type Block } from "./blocks.ts"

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
  expect(declaredProps({ $defs: { p: { $anchor: "props", ...props("title") } }, $ref: "#props" })).toEqual(["title"])
  expect(declaredProps({ type: "object" })).toEqual([])
  expect(declaredProps({})).toBeNull()
})

test("the fingerprint changes with a schema and with the file of one", () => {
  const block = { name: "callout", schema: props("a"), props: ["a"], hash: "1" } as unknown as Block
  const of = (change: Partial<Block>) => fingerprintOf([{ ...block, ...change }])
  expect(of({})).toBe(of({ file: "/elsewhere" }))
  expect(new Set([of({}), of({ schema: props("b") }), of({ hash: "2" }), fingerprintOf([])]).size).toBe(4)
})

test("the hash of a schema's file changes with all it imports: a file of the app by its text, a package by its package.json", async () => {
  const root = await mkdtemp(join(tmpdir(), "cms-blocks-"))
  const put = (path: string, text: string) => Bun.write(join(root, path), text)
  try {
    await put("Callout.props.ts", 'import { kinds } from "./shared/kinds"\nexport const propsSchema = kinds\n')
    await put(
      "shared/kinds.ts",
      'import { one } from "checks"\nexport * from "../Callout.props"\nexport const kinds = one\n',
    )
    await put("node_modules/checks/package.json", '{ "name": "checks", "version": "1.0.0", "main": "index.js" }')
    await put("node_modules/checks/index.js", "export const one = 1\n")
    const hash = () => sourcesHash(join(root, "Callout.props.ts"))
    const first = await hash()
    expect(await hash()).toBe(first)
    await put("node_modules/checks/package.json", '{ "name": "checks", "version": "1.0.1", "main": "index.js" }')
    const updated = await hash()
    await put("shared/kinds.ts", 'import { one } from "checks"\nexport const kinds = one + 1\n')
    expect(new Set([first, updated, await hash()]).size).toBe(3)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("the components of the docs write a prop as text", async () => {
  const title = "<img src=x onerror=alert(1)>"
  for (const html of [Callout({ type: "tip", title }), Alert({ title }), Greeting({ name: title })])
    expect(html).not.toContain("<img")
  expect(await propsSchema["~standard"].validate({ type: "tip", title: 1 })).toEqual({
    issues: [{ message: "Expected a string", path: ["title"] }],
  })
})
