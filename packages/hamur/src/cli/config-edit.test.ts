import { describe, expect, test } from "bun:test"
import { addModule, addToList } from "./config-edit.ts"
import { CliError } from "./types.ts"

const wrap = (body: string) =>
  `import { defineConfig } from "hamur";\n\nexport default defineConfig(() => (${body}));\n`
const call = (argument: string) =>
  `import { defineConfig } from "hamur";\n\nexport default defineConfig(${argument});\n`

describe("addToList", () => {
  test("appends to a one-line array with the file's quotes", () => {
    expect(addToList(wrap("{ framework: 'react', use: [a()] }"), "use", "b()", false)).toBe(
      wrap("{ framework: 'react', use: [a(), b()] }"),
    )
  })

  test("appends to a multi-line array at the indentation of its last item, keeping a trailing comma", () => {
    const before = wrap("{\n  use: [\n    a(),\n    b(),\n  ],\n}")
    expect(addToList(before, "use", "c()", false)).toBe(wrap("{\n  use: [\n    a(),\n    b(),\n    c(),\n  ],\n}"))
    const bare = wrap("{\n  use: [\n    a()\n  ],\n}")
    expect(addToList(bare, "use", "c()", false)).toBe(wrap("{\n  use: [\n    a(),\n    c()\n  ],\n}"))
  })

  test("fills an empty array", () => {
    expect(addToList(wrap("{ use: [] }"), "use", "a()", false)).toBe(wrap("{ use: [a()] }"))
  })

  test("adds a missing key as the first key, on its own line when the literal spans lines", () => {
    expect(addToList(wrap('{ framework: "react" }'), "use", "a()", false)).toBe(
      wrap('{ use: [a()], framework: "react" }'),
    )
    expect(addToList(wrap('{\n  framework: "react",\n}'), "use", "a()", false)).toBe(
      wrap('{\n  use: [a()],\n  framework: "react",\n}'),
    )
    expect(addToList(wrap("{}"), "use", "a()", false)).toBe(wrap("{ use: [a()] }"))
  })

  test("leaves a listed entry alone", () => {
    const source = wrap("{ use: [a(), b()] }")
    expect(addToList(source, "use", "b()", false)).toBe(source)
  })

  test("a string, comment or other key that holds the word never matches", () => {
    const source = wrap('{\n  // use: [no()]\n  name: "use: [",\n  other: ["x"],\n}')
    expect(addToList(source, "use", "a()", false)).toBe(
      wrap('{\n  use: [a()],\n  // use: [no()]\n  name: "use: [",\n  other: ["x"],\n}'),
    )
  })

  test("a quoted key is found", () => {
    expect(addToList(wrap('{ "use": [a()] }'), "use", "b()", false)).toBe(wrap('{ "use": [a(), b()] }'))
  })

  test.each([
    ["a plain object", 'export default { framework: "html" };\n'],
    ["defineConfig of an object", call('{ framework: "html" }')],
  ])("%s is refused with the function form to write", (_label, source) => {
    expect(() => addToList(source, "use", "a()", false)).toThrow(
      "hamur.config.ts exports an object; export a function: export default defineConfig(() => ({ … })); add a() to use in hamur.config.ts yourself",
    )
  })

  test("a config function works: the object its arrow or its only return gives", () => {
    expect(addToList(call("({ dev }) => ({ framework: dev ? 'a' : 'b' })"), "use", "a()", false)).toBe(
      call("({ dev }) => ({ use: [a()], framework: dev ? 'a' : 'b' })"),
    )
    expect(addToList(call("({ mode }) => {\n  return { use: [a()] }\n}"), "use", "b()", false)).toBe(
      call("({ mode }) => {\n  return { use: [a(), b()] }\n}"),
    )
    expect(addToList(call("function ({ mode }) { return { use: [] } }"), "use", "b()", false)).toBe(
      call("function ({ mode }) { return { use: [b()] } }"),
    )
  })

  test("a trailing line comment after the last item stays out of the way", () => {
    expect(addToList(wrap("{\n  use: [\n    a(), // first\n  ],\n}"), "use", "b()", false)).toBe(
      wrap("{\n  use: [\n    a(),\n    b(), // first\n  ],\n}"),
    )
  })

  test.each([
    ["a config held in a variable", "const config = defineConfig({ use: [] });\nexport default config;\n"],
    ["a call that is not defineConfig", "export default other({ use: [] });\n"],
    ["a spread", wrap("{ ...base, use: [] }")],
    ["a non-literal argument", call("base")],
    ["a function with a statement before its return", call("() => {\n  const x = 1\n  return { use: [] }\n}")],
    ["a use value that is not an array literal", wrap("{ use: base }")],
  ])("%s is refused with a clear error", (_label, source) => {
    expect(() => addToList(source, "use", "a()", false)).toThrow(CliError)
    expect(() => addToList(source, "use", "a()", false)).toThrow("add a() to use in hamur.config.ts yourself")
  })
})

describe("addModule", () => {
  test("imports the module after the last import and calls it in use", () => {
    expect(addModule(wrap('{ framework: "react" }'), "@hamur/og-image", false)).toBe(
      'import { defineConfig } from "hamur";\nimport ogImage from "@hamur/og-image";\n\nexport default defineConfig(() => ({ use: [ogImage()], framework: "react" }));\n',
    )
    expect(
      addModule(
        'import { defineConfig } from "hamur";\nimport db from "@hamur/db";\n\nexport default defineConfig(() => ({\n  use: [\n    db(),\n  ],\n}));\n',
        "./modules/audit.ts",
        false,
      ),
    ).toBe(
      'import { defineConfig } from "hamur";\nimport db from "@hamur/db";\nimport audit from "./modules/audit.ts";\n\nexport default defineConfig(() => ({\n  use: [\n    db(),\n    audit(),\n  ],\n}));\n',
    )
  })

  test("calls the module with the options given", () => {
    expect(addModule(wrap("{ use: [] }"), "@hamur/i18n", false, undefined, '{ locales: ["en"] }')).toContain(
      'use: [i18n({ locales: ["en"] })]',
    )
  })

  test("a config without imports gets the import first", () => {
    expect(addModule("export default defineConfig(() => ({ framework: 'html' }));\n", "@hamur/i18n", false)).toBe(
      "import i18n from \"@hamur/i18n\";\n\nexport default defineConfig(() => ({ use: [i18n()], framework: 'html' }));\n",
    )
  })

  test("a module already imported keeps its name; one imported and called, with or without options, leaves the source alone", () => {
    const imported = wrap("{ use: [] }").replace("\n\n", '\nimport content from "@hamur/content";\n\n')
    expect(addModule(imported, "@hamur/content", false)).toBe(imported.replace("use: []", "use: [content()]"))
    const listed = imported.replace("use: []", "use: [content({ search: true })]")
    expect(addModule(listed, "@hamur/content", false)).toBe(listed)
  })

  test("a given name is the import name of a local file", () => {
    expect(addModule(wrap("{ use: [] }"), "./layers/shared/hamur.config.ts", false, "shared")).toBe(
      'import { defineConfig } from "hamur";\nimport shared from "./layers/shared/hamur.config.ts";\n\nexport default defineConfig(() => ({ use: [shared()] }));\n',
    )
  })

  test("a name the config already declares gets a number", () => {
    const source =
      'import { defineConfig } from "hamur";\n\nconst seo = { title: "x" };\n\nexport default defineConfig(() => ({ app: { head: seo } }));\n'
    expect(addModule(source, "@hamur/seo", false)).toBe(
      'import { defineConfig } from "hamur";\nimport seo2 from "@hamur/seo";\n\nconst seo = { title: "x" };\n\nexport default defineConfig(() => ({ use: [seo2()], app: { head: seo } }));\n',
    )
  })

  test("a shorthand use is refused: a second use key would be overridden by it", () => {
    const source = wrap("{ framework: 'html', use }")
    expect(() => addModule(source, "./modules/audit.ts", false, "audit")).toThrow("use is not an array literal")
  })

  test("an import inside a comment binds no name", () => {
    const source = `/*\nimport audit from "./modules/audit.ts"\n*/\n${wrap("{ use: [] }")}`
    expect(addModule(source, "./modules/audit.ts", false, "audit")).toContain(
      'from "hamur";\nimport audit from "./modules/audit.ts";\n',
    )
  })

  test("the new import goes after the attributes of the last one", () => {
    const source = `import data from "./data.json" with { type: "json" };\n\nexport default defineConfig(() => ({ use: [] }))\n`
    expect(addModule(source, "./modules/audit.ts", false, "audit")).toContain(
      'with { type: "json" };\nimport audit from "./modules/audit.ts";\n',
    )
  })

  test("a config it cannot edit names the call and the import to write", () => {
    expect(() => addModule(call("base"), "@hamur/db", false)).toThrow(
      'add db() (import db from "@hamur/db") to use in hamur.config.ts yourself',
    )
  })
})
