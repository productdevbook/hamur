import { describe, expect, test } from "bun:test"
import { addModule, addToList } from "./config-edit.ts"
import { CliError } from "./types.ts"

const wrap = (body: string) => `import { defineConfig } from "hamur";\n\nexport default defineConfig(${body});\n`

describe("addToList", () => {
  test("appends to a one-line array with the file's quotes", () => {
    expect(addToList(wrap("{ framework: 'react', modules: ['a'] }"), "modules", "b")).toBe(
      wrap("{ framework: 'react', modules: ['a', 'b'] }"),
    )
  })

  test("appends to a multi-line array at the indentation of its last item, keeping a trailing comma", () => {
    const before = wrap('{\n  modules: [\n    "a",\n    "b",\n  ],\n}')
    expect(addToList(before, "modules", "c")).toBe(wrap('{\n  modules: [\n    "a",\n    "b",\n    "c",\n  ],\n}'))
    const bare = wrap('{\n  modules: [\n    "a"\n  ],\n}')
    expect(addToList(bare, "modules", "c")).toBe(wrap('{\n  modules: [\n    "a",\n    "c"\n  ],\n}'))
  })

  test("fills an empty array", () => {
    expect(addToList(wrap("{ modules: [] }"), "modules", "a")).toBe(wrap('{ modules: ["a"] }'))
  })

  test("adds a missing key as the first key, on its own line when the literal spans lines", () => {
    expect(addToList(wrap('{ framework: "react" }'), "extends", "./layers/x")).toBe(
      wrap('{ extends: ["./layers/x"], framework: "react" }'),
    )
    expect(addToList(wrap('{\n  framework: "react",\n}'), "modules", "a")).toBe(
      wrap('{\n  modules: ["a"],\n  framework: "react",\n}'),
    )
    expect(addToList(wrap("{}"), "modules", "a")).toBe(wrap('{ modules: ["a"] }'))
  })

  test("leaves a listed entry alone", () => {
    const source = wrap('{ modules: ["a", "b"] }')
    expect(addToList(source, "modules", "b")).toBe(source)
  })

  test("a string, comment or other key that holds the word never matches", () => {
    const source = wrap('{\n  // modules: ["no"]\n  name: "modules: [",\n  extends: ["x"],\n}')
    expect(addToList(source, "modules", "a")).toBe(
      wrap('{\n  modules: ["a"],\n  // modules: ["no"]\n  name: "modules: [",\n  extends: ["x"],\n}'),
    )
  })

  test("a quoted key is found", () => {
    expect(addToList(wrap('{ "modules": ["a"] }'), "modules", "b")).toBe(wrap('{ "modules": ["a", "b"] }'))
  })

  test("a plain default-exported object works", () => {
    expect(addToList('export default { framework: "html" };\n', "modules", "a")).toBe(
      'export default { modules: ["a"], framework: "html" };\n',
    )
  })

  test("a trailing line comment after the last item stays out of the way", () => {
    expect(addToList(wrap('{\n  modules: [\n    "a", // first\n  ],\n}'), "modules", "b")).toBe(
      wrap('{\n  modules: [\n    "a",\n    "b", // first\n  ],\n}'),
    )
  })

  test.each([
    ["a config held in a variable", "const config = defineConfig({ modules: [] });\nexport default config;\n"],
    ["a call that is not defineConfig", "export default other({ modules: [] });\n"],
    ["a spread", wrap("{ ...base, modules: [] }")],
    ["a non-literal argument", wrap("base")],
    ["a modules value that is not an array literal", wrap("{ modules: base }")],
  ])("%s is refused with a clear error", (_label, source) => {
    expect(() => addToList(source, "modules", "a")).toThrow(CliError)
    expect(() => addToList(source, "modules", "a")).toThrow('add "a" to modules in hamur.config.ts yourself')
  })
})

describe("addModule", () => {
  test("imports the module after the last import and lists its name", () => {
    expect(addModule(wrap('{ framework: "react" }'), "@hamur/og-image")).toBe(
      'import { defineConfig } from "hamur";\nimport ogImage from "@hamur/og-image";\n\nexport default defineConfig({ modules: [ogImage], framework: "react" });\n',
    )
    expect(
      addModule(
        'import { defineConfig } from "hamur";\nimport db from "@hamur/db";\n\nexport default defineConfig({\n  modules: [\n    db,\n  ],\n});\n',
        "./modules/audit.ts",
      ),
    ).toBe(
      'import { defineConfig } from "hamur";\nimport db from "@hamur/db";\nimport audit from "./modules/audit.ts";\n\nexport default defineConfig({\n  modules: [\n    db,\n    audit,\n  ],\n});\n',
    )
  })

  test("a config without imports gets the import first", () => {
    expect(addModule("export default { framework: 'html' };\n", "@hamur/i18n")).toBe(
      "import i18n from \"@hamur/i18n\";\n\nexport default { modules: [i18n], framework: 'html' };\n",
    )
  })

  test("a module already imported keeps its name; one imported and listed, alone or with options, leaves the source alone", () => {
    const imported = wrap("{ modules: [] }").replace("\n\n", '\nimport content from "@hamur/content";\n\n')
    expect(addModule(imported, "@hamur/content")).toBe(imported.replace("modules: []", "modules: [content]"))
    const listed = imported.replace("modules: []", "modules: [[content, { search: true }]]")
    expect(addModule(listed, "@hamur/content")).toBe(listed)
  })

  test("a name the config already declares gets a number", () => {
    const source =
      'import { defineConfig } from "hamur";\n\nconst seo = { title: "x" };\n\nexport default defineConfig({ app: { head: seo } });\n'
    expect(addModule(source, "@hamur/seo")).toBe(
      'import { defineConfig } from "hamur";\nimport seo2 from "@hamur/seo";\n\nconst seo = { title: "x" };\n\nexport default defineConfig({ modules: [seo2], app: { head: seo } });\n',
    )
  })

  test("a config it cannot edit names the import line to write", () => {
    expect(() => addModule(wrap("base"), "@hamur/db")).toThrow(
      'add db (import db from "@hamur/db") to modules in hamur.config.ts yourself',
    )
  })
})
