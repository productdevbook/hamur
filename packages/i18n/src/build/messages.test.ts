import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { createContext } from "../../../hamur/src/build/context.ts"
import { compileCatalog } from "../compiler/compile.ts"
import { linkPackages } from "../../../../tests/utils/app.ts"
import { duplicateKey, fillFromChain, flattenMessages, mergeLocaleFiles, scanLocaleFiles } from "./messages.ts"
import { diagnostic } from "hamur/kit"

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-messages-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function tree(files: Record<string, string>): Promise<string> {
  const root = join(dir, `t${count++}`)
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(root, name, ".."), { recursive: true })
    await writeFile(join(root, name), text)
  }
  return root
}

test("nested keys flatten with a dot", () => {
  expect(flattenMessages({ home: { title: "T", deep: { er: "D" } }, plain: "P" }, "locales/en.json")).toEqual({
    "home.title": "T",
    "home.deep.er": "D",
    plain: "P",
  })
})

test("the app wins over a layer and an earlier layer over a later one", async () => {
  const app = await tree({ "locales/fr.json": '{ "a": "app", "nested": { "x": "app-x" } }' })
  const first = await tree({ "locales/fr.json": '{ "a": "first", "b": "first", "nested": { "y": "first-y" } }' })
  const second = await tree({ "locales/fr.json": '{ "b": "second", "c": "second" }' })
  const files = (await scanLocaleFiles([app, first, second], ["fr"])).byCode.get("fr")!
  const { messages, origin } = await mergeLocaleFiles(files, app)
  expect(messages).toEqual({ a: "app", "nested.x": "app-x", b: "first", "nested.y": "first-y", c: "second" })
  expect(origin.a).toBe("locales/fr.json")
  expect(origin.c).toMatch(/t\d+\/locales\/fr\.json$/)
})

test.each([
  ['{ "a": { "b": 3 } }', 'locales/fr.json: HAMUR_E5810 "a.b" must be a string or an object'],
  ['{ "a": [] }', 'locales/fr.json: HAMUR_E5810 "a" must be a string or an object'],
  ['{ "a": null }', 'locales/fr.json: HAMUR_E5810 "a" must be a string or an object'],
  [
    '{ "a.b": "x" }',
    'locales/fr.json: HAMUR_E5835 key "a.b" contains "."; "." nests keys ({ "a": { "b": … } } is "a.b"), so use a key without it and put the text in the value: "Type to search": "Type to search..."',
  ],
  ['{ "x": { "": "y" } }', 'locales/fr.json: HAMUR_E5809 key "x." must not be empty or contain "."'],
  ['{ "Type to search...": "x" }', 'locales/fr.json: HAMUR_E5835 key "Type to search..." contains "."; "." nests keys'],
  ['{ "a": "x", "b": { "c": "1", "c": "2" } }', 'locales/fr.json: HAMUR_E5813 "b.c" is defined twice'],
  ['{ "a": "x", "a": "y" }', 'locales/fr.json: HAMUR_E5813 "a" is defined twice'],
  ['["x"]', "locales/fr.json: HAMUR_E5811 must be a JSON object"],
  ['{ "a": ', "locales/fr.json: HAMUR_E5812 invalid JSON"],
])("the JSON error of %s names file and key", async (json, message) => {
  const root = await tree({ "locales/fr.json": json })
  await expect(mergeLocaleFiles([join(root, "locales/fr.json")], root)).rejects.toThrow(message)
})

test("duplicateKey ignores equal keys in different objects and strings that look like keys", () => {
  expect(
    duplicateKey(
      '{ "a": { "b": 1 }, "c": { "b": 2 }, "d": ["x", { "b": 3 }, { "b": 4 }], "e": "\\"b\\": 1, \\"b\\": 2" }',
    ),
  ).toBeUndefined()
})

test("files whose name is not a code are listed apart", async () => {
  const root = await tree({
    "locales/fr.json": "{}",
    "locales/Readme.json": "{}",
    "locales/fr_FR.json": "{}",
    "locales/notes.md": "x",
    "locales/de.json": "{}",
  })
  const { byCode, ignored } = await scanLocaleFiles([root], ["fr", "en"])
  expect([...byCode.keys()]).toEqual(["fr"])
  expect(ignored.map((path) => basename(path))).toEqual(["Readme.json", "fr_FR.json"])
})

test("the no-file and non-code-file warnings are logged once", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-i18n-warn-"))
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await cp(join(import.meta.dir, "../../../../tests/fixtures/i18n-basic"), root, {
      recursive: true,
      filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await mkdir(join(root, "locales"))
    await writeFile(join(root, "locales/en.json"), '{ "a": "A" }')
    await writeFile(join(root, "locales/Readme.json"), "{}")
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root })
    for (const template of hamur.templates) await hamur.vfs.source(`#hamur/${template.filename}`, "server")
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("i18n:"))
    expect(lines.sort()).toEqual(
      [
        "[hamur] " +
          diagnostic(
            {
              code: "HAMUR_W5831",
              message: "i18n: no locales/ar.json in the app or a layer; every key of ar falls back",
            },
            {},
          ),
        "[hamur] " +
          diagnostic(
            {
              code: "HAMUR_W5831",
              message: "i18n: no locales/fr.json in the app or a layer; every key of fr falls back",
            },
            {},
          ),
        "[hamur] " +
          diagnostic(
            { code: "HAMUR_W5831", message: 'i18n: locales/Readme.json is ignored: "Readme" is not a locale code' },
            {},
          ),
      ].sort(),
    )
  } finally {
    warn.mockRestore()
    await rm(root, { recursive: true, force: true })
  }
})

test("fillFromChain adds the keys only the default has and lists them", () => {
  const own = { messages: { a: "fr-a" }, origin: { a: "locales/fr.json" } }
  const base = {
    messages: { a: "en-a", b: "en-b {n, number}" },
    origin: { a: "locales/en.json", b: "locales/en.json" },
  }
  const { merged, filled } = fillFromChain(own, [base])
  expect(merged.messages).toEqual({ a: "fr-a", b: "en-b {n, number}" })
  expect(merged.origin.b).toBe("locales/en.json")
  expect(filled).toEqual(["b"])
  expect(compileCatalog(merged.messages, "fr").args.b).toEqual({ n: "number" })
})

test("fillFromChain takes a key from the first locale of the chain that has it", () => {
  const own = { messages: { a: "es-ar-a" }, origin: { a: "locales/es-ar.json" } }
  const es = {
    messages: { a: "es-a", "cart.title": "Carrito" },
    origin: { a: "locales/es.json", "cart.title": "locales/es.json" },
  }
  const en = {
    messages: { a: "en-a", "cart.title": "Cart", "cart.empty": "Empty" },
    origin: { a: "locales/en.json", "cart.title": "locales/en.json", "cart.empty": "locales/en.json" },
  }
  const { merged, filled } = fillFromChain(own, [es, en])
  expect(merged.messages).toEqual({ a: "es-ar-a", "cart.title": "Carrito", "cart.empty": "Empty" })
  expect(merged.origin["cart.title"]).toBe("locales/es.json")
  expect(filled).toEqual(["cart.title", "cart.empty"])
})
