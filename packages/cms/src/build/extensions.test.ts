import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext } from "hamur/kit"
import { bundleExtensions, readExtensions } from "./extensions.ts"

const CLIENT = join(import.meta.dir, "../client/index.ts")
let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "cms-extensions-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

const source = (extension: string) =>
  `import { defineCmsExtension } from ${JSON.stringify(CLIENT)}\nexport default defineCmsExtension(${extension})\n`
const save = async (name: string, text: string) => {
  const file = join(dir, name)
  await Bun.write(file, text)
  return file
}
let count = 0
/** The files of the extensions written as `sources`, named as `cms.extensions` names them. */
const files = (...sources: string[]) =>
  Promise.all(
    sources.map(async (text, index) => ({
      subject: `cms.extensions[${index}] "./${index}.ts"`,
      file: await save(`${++count}.ts`, text),
    })),
  )
const failure = async (...sources: string[]) =>
  readExtensions(await files(...sources)).then(
    () => "",
    (error: Error) => error.message,
  )

const ELEMENT = 'element: () => import("./missing.ts")'
const named = (more: string, name = "shop") => source(`{ name: "${name}", ${more} }`)

describe("readExtensions", () => {
  test("gives what the server needs of each extension, with the default right and schema", async () => {
    const list = await readExtensions(
      await files(
        named(`fields: { "acme-color": { label: "Color", ${ELEMENT} } }, pages: [{ path: "acme-stock", title: "Stock", ${ELEMENT} }],
          panels: [{ title: "Shop", ${ELEMENT} }, { title: "Feed", can: "Cms::read", ${ELEMENT} }]`),
        named("", "empty"),
      ),
    )
    expect(list).toEqual([
      {
        name: "shop",
        fields: [{ name: "acme-color", label: "Color", schema: { type: "string" } }],
        pages: [{ path: "acme-stock", title: "Stock", can: "Cms::read" }],
        panels: [
          { title: "Shop", can: "Cms::settings" },
          { title: "Feed", can: "Cms::read" },
        ],
      },
      { name: "empty", fields: [], pages: [], panels: [] },
    ])
  })

  test.each(["export const x = 1\n", "export default {}\n", 'export default { name: "shop" }\n'])(
    "a file that does not default-export an extension fails word for word: %s",
    async (text) => {
      expect(await failure(text)).toContain('cms.extensions[0] "./0.ts" does not default-export defineCmsExtension(…)')
    },
  )

  test("a missing file and one that throws in the build say so", async () => {
    const missing = readExtensions([{ subject: 'cms.extensions[0] "./x.ts"', file: join(dir, "x.ts") }])
    await expect(missing).rejects.toThrow('cms.extensions[0] "./x.ts" could not be read: there is no such file')
    expect(await failure(`${named("")}\nthrow new Error("no shop")\n`)).toMatch(
      /cms\.extensions\[0\] "\.\/0\.ts" could not be read: .*no shop/,
    )
  })

  test("a name, a field type or a page that two extensions claim names both files", async () => {
    const color = `fields: { "acme-color": { label: "Color", ${ELEMENT} } }`
    const stock = `pages: [{ path: "acme-stock", title: "Stock", ${ELEMENT} }]`
    for (const [first, second, claim] of [
      [named(""), named(""), 'the name "shop"'],
      [named(color), named(color, "other"), 'the field type "acme-color"'],
      [named(stock), named(stock, "other"), 'the page "acme-stock"'],
    ] as const)
      expect(await failure(first, second)).toContain(
        `cms.extensions[1] "./1.ts" is not valid: it claims ${claim}, which cms.extensions[0] "./0.ts" claims too`,
      )
  })

  test.each([
    [
      source('{ name: "Acme Shop" }'),
      'name must be lower-case letters, digits and "-", such as "acme-shop" (got "Acme Shop")',
    ],
    [
      named(`fields: { media: { label: "M", ${ELEMENT} } }`),
      'fields["media"] needs a hyphen in its name, such as "acme-color"; a name without one is the CMS\'s own',
    ],
    [named(`fields: { "acme-color": { ${ELEMENT} } }`), 'fields["acme-color"].label must be a text (got undefined)'],
    [
      named('fields: { "acme-color": { label: "C" } }'),
      'fields["acme-color"].element must be a function that imports the element (got undefined)',
    ],
    [
      named(`fields: { "acme-color": { label: "C", schema: { type: "string", pattern: "x" }, ${ELEMENT} } }`),
      'fields["acme-color"].schema has "pattern", a keyword the CMS does not check',
    ],
    [named(`pages: [{ path: "a/b", title: "A", ${ELEMENT} }]`), "pages[0].path must be one segment"],
    [
      named(`pages: [{ path: "users", title: "A", ${ELEMENT} }]`),
      'pages[0].path "users" needs a hyphen, such as "acme-stock"; a path without one is the CMS\'s own',
    ],
    [
      named(`pages: [{ path: "sign-in", title: "A", ${ELEMENT} }]`),
      'pages[0].path "sign-in" is a page of the CMS; choose another path',
    ],
    [named(`panels: [{ title: "A", can: "Cms::publish", ${ELEMENT} }]`), "panels[0].can must be one of Cms::read, "],
    [
      named(`panels: [{ title: "A", ${ELEMENT} }, { title: "A", ${ELEMENT} }]`),
      'panels[1].title "A" is the title of two panels',
    ],
  ])("%s is refused", async (text, problem) => {
    expect(await failure(text)).toContain(`cms.extensions[0] "./0.ts" is not valid: ${problem}`)
  })
})

describe("bundleExtensions", () => {
  const context = () => ({ options: { rootDir: dir, dev: false, build: { plugins: [] } } }) as unknown as HamurContext

  test("one module holds the extensions, their elements and their CSS, and its inputs are the files read", async () => {
    await save("color-field.css", "color-field { display: block }\n")
    await save(
      "color-field.ts",
      'import "./color-field.css"\nexport default class extends HTMLElement { text = "a color element" }\n',
    )
    const file = await save(
      "color.ts",
      named('fields: { "acme-color": { label: "Color", element: () => import("./color-field.ts") } }'),
    )
    const { code, inputs } = await bundleExtensions(context(), [file])
    expect(code).toContain("a color element")
    expect(code).toContain("replaceSync(")
    expect(code).toContain("color-field")
    const names = inputs.map((input) => input.split("/").at(-1))
    expect(names).toEqual(expect.arrayContaining(["color.ts", "color-field.ts", "color-field.css"]))
  })

  test("an import that does not resolve or is no script or CSS fails with the reason", async () => {
    const broken = await save(
      "broken.ts",
      named('pages: [{ path: "p", title: "P", element: () => import("./nowhere.ts") }]'),
    )
    await expect(bundleExtensions(context(), [broken])).rejects.toThrow("nowhere.ts")
    await save("logo.png", "not a picture")
    const picture = await save(
      "picture.ts",
      `import logo from "./logo.png"\n${named("")}export { logo }\nconsole.log(logo)\n`,
    )
    await expect(bundleExtensions(context(), [picture])).rejects.toThrow("neither script nor CSS")
  })
})
