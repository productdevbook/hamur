import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import {
  camelCase,
  classMap,
  cssEscape,
  cssModulesPlugin,
  moduleSource,
  scopeCss,
  scopedName,
  sheetPath,
  sheetSource,
} from "./css-modules.ts"

const hash = (input: string) => new Bun.CryptoHasher("sha256").update(input).digest("hex").slice(0, 8)
const scope = (css: string) =>
  scopeCss(css, {
    file: "app/a.module.css",
    name: (local, from) => (from ? `${from.replace(/\W/g, "")}_${local}` : `a_${local}`),
  })

test("a one-file Bun.build of a CSS module against the client build of the same root", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-css-modules-"))
  try {
    await writeFile(join(root, "a.module.css"), ".box { color: red }\n")
    await writeFile(join(root, "b.module.css"), ".box { color: tan }\n")
    await writeFile(join(root, "global.css"), "body { margin: 0 }\n")
    await writeFile(
      join(root, "entry.ts"),
      'import "./global.css";\nimport a from "./a.module.css";\nimport b from "./b.module.css";\nconsole.log(a.box, b.box);\n',
    )
    const classOf = async (entrypoints: string[]) => {
      const result = await Bun.build({
        entrypoints: entrypoints.map((file) => join(root, file)),
        root,
        target: "browser",
        minify: true,
        throw: false,
      })
      const css = (
        await Promise.all(
          result.outputs.filter((output) => output.path.endsWith(".css")).map((output) => output.text()),
        )
      ).join("\n")
      return [...css.matchAll(/\.(box[\w-]*)\{color:(red|tan)/g)]
        .map((match) => `${match[2]}=${match[1]}`)
        .sort()
        .join(" ")
    }
    const client = await classOf(["entry.ts"])
    const again = await classOf(["entry.ts"])
    const alone = await classOf(["a.module.css"])
    console.log(
      `Bun ${Bun.version} client build: ${client}; same build again: ${again}; one-file build of a.module.css: ${alone}; same name as the client build: ${client.split(" ").includes(alone)}`,
    )
    expect(client).toContain("red=")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)

test("scopedName is <stem>_<class>_<8 hex of the SHA-256 of root-relative path:class>, the same for every build", () => {
  expect(scopedName("[name]_[local]_[hash]", "/r", "/r/app/pages/box.module.css", "box")).toBe(
    `box_box_${hash("app/pages/box.module.css:box")}`,
  )
  expect(scopedName("[name]_[local]_[hash]", "/r", "/r/app/card.module.scss", "title")).toBe(
    `card_title_${hash("app/card.module.scss:title")}`,
  )
  expect(scopedName("[local]-[hash]", "/r", "/r/app/a.module.css", "x")).toBe(`x-${hash("app/a.module.css:x")}`)
  expect(scopedName("[name]_[local]", "/r", "/r/app/my card.module.css", "x")).toBe("my_card_x")
  expect(scopedName("[name]_[local]", "/r", "/r/app/1a.module.css", "x")).toBe("_1a_x")
})

test("the scoped sheet of x.module.<ext> ends -module.css and maps back", () => {
  expect(sheetPath("/r/app/box.module.css")).toBe("/r/app/box.css-module.css")
  expect(sheetPath("/r/app/box.module.scss")).toBe("/r/app/box.scss-module.css")
  expect(sheetSource("/r/app/box.scss-module.css")).toBe("/r/app/box.module.scss")
  expect(sheetSource("/r/app/box.css-module.css")).toBe("/r/app/box.module.css")
})

test("scopeCss renames class selectors and leaves declarations, strings, urls, attributes and at-rule preludes alone", () => {
  const { css, locals } = scope(`/* .no */ .a, .b > .c:hover { background: url(x.png) .5em; content: ".no"; }
@media (min-width: 1px) { .d .a { color: red } }
[data-x=".no"] .e::before { margin: 0.5px }
.f { .g & { color: red } &.h { color: blue } }
@keyframes spin { from { opacity: 0 } 50.5% { opacity: .5 } }
.-i, .--j, .k\\:l { color: red }`)
  expect(css).toBe(`/* .no */ .a_a, .a_b > .a_c:hover { background: url(x.png) .5em; content: ".no"; }
@media (min-width: 1px) { .a_d .a_a { color: red } }
[data-x=".no"] .a_e::before { margin: 0.5px }
.a_f { .a_g & { color: red } &.a_h { color: blue } }
@keyframes spin { from { opacity: 0 } 50.5% { opacity: .5 } }
.a_-i, .a_--j, .a_k\\:l { color: red }`)
  expect([...locals.keys()]).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "-i", "--j", "k:l"])
})

test("scopeCss unwraps :global(…) without naming its classes and names those of :local(…)", () => {
  const { css, locals } = scope(":global(.page) .a { color: red }\n:global(.x .y), :local(.z) { color: blue }\n")
  expect(css).toBe(".page .a_a { color: red }\n.x .y, .a_z { color: blue }\n")
  expect([...locals.keys()]).toEqual(["a", "z"])
})

test("scopeCss reads composes of this file, of another file and of global, and removes the declaration", () => {
  const { css, locals, composed } = scope(
    '.base { color: red }\n.a { composes: base; margin: 0 }\n.b {\n  composes: x y from "./other.module.css";\n  composes: plain from global;\n}\n',
  )
  expect(css).toBe(".a_base { color: red }\n.a_a { margin: 0 }\n.a_b {\n}\n")
  expect(locals.get("a")).toEqual(["a_a", "a_base"])
  expect(locals.get("b")).toEqual(["a_b", "othermodulecss_x", "othermodulecss_y", "plain"])
  expect(composed).toEqual(["./other.module.css"])
})

test("composed classes follow forward references once in declaration order and stop at cycles", () => {
  const { locals } = scope(".primary { composes: button button } .button { composes: base } .base { composes: button }")
  expect(locals.get("primary")).toEqual(["a_primary", "a_button", "a_base"])
  expect(locals.get("button")).toEqual(["a_button", "a_base"])
  expect(locals.get("base")).toEqual(["a_base", "a_button"])
})

test("comments around a composition stay in the CSS and a comment opener in a string stays text", () => {
  const { css, locals } = scope('/* owner */ .a /* name */ { /* note */ composes: b; content: "/*"; }')
  expect(locals.get("a")).toEqual(["a_a", "a_b"])
  expect(css).toBe('/* owner */ .a_a /* name */ {/* note */ content: "/*"; }')
})

test("composes outside a rule of one class is an error", () => {
  expect(() => scope(".a .b { composes: c }")).toThrow(
    "app/a.module.css: HAMUR_E1429 composes is allowed only in a rule whose selector is one class, such as .a { composes: b }",
  )
})

test("cssEscape escapes what a class selector cannot hold", () => {
  expect(cssEscape("a:b")).toBe("a\\:b")
  expect(cssEscape("box_x-1")).toBe("box_x-1")
})

test("localsConvention: asIs keeps the classes, camelCase adds the converted names, camelCaseOnly keeps only those; a class wins over a converted name", () => {
  const locals = new Map([
    ["my-class", ["s1"]],
    ["box", ["s2"]],
    ["myClass", ["s3"]],
    ["other-one", ["s4", "s2"]],
  ])
  expect(classMap(locals, "asIs")).toEqual([
    ["my-class", "s1"],
    ["box", "s2"],
    ["myClass", "s3"],
    ["other-one", "s4 s2"],
  ])
  expect(classMap(locals, "camelCase")).toEqual([
    ["my-class", "s1"],
    ["box", "s2"],
    ["myClass", "s3"],
    ["other-one", "s4 s2"],
    ["otherOne", "s4 s2"],
  ])
  expect(
    classMap(
      new Map([
        ["my-class", ["s1"]],
        ["box", ["s2"]],
      ]),
      "camelCaseOnly",
    ),
  ).toEqual([
    ["myClass", "s1"],
    ["box", "s2"],
  ])
  expect(camelCase("a--b-c-")).toBe("aBC")
})

test("moduleSource exports the map by default and each identifier key by name", () => {
  const source = moduleSource(
    [
      ["box", "b1"],
      ["my-class", "m1"],
      ["myClass", "m1"],
      ["default", "d1"],
      ["class", "c1"],
    ],
    ["./a.css-module.css"],
  )
  expect(source).toBe(
    `import "./a.css-module.css";\nexport const box = "b1";\nexport const myClass = "m1";\nexport default {"box": "b1", "my-class": "m1", "myClass": "m1", "default": "d1", "class": "c1"};\n`,
  )
})

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("both builds export the full chain through a second CSS module", async () => {
  const app = await createApp({
    "app/entry.ts": 'export {default} from "./a.module.css"',
    "app/a.module.css": '.primary { composes: button from "./b.module.css" }',
    "app/b.module.css": ".button { composes: base } .base { color: red }",
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const name = (file: string, local: string) =>
    scopedName(
      hamur.options.build.cssModules.generateScopedName,
      app.root,
      join(app.root, "app", file + ".module.css"),
      local,
    )
  const expected = [name("a", "primary"), name("b", "button"), name("b", "base")].join(" ")
  for (const target of ["client", "server"] as const) {
    const result = await Bun.build({
      entrypoints: [join(app.root, "app/entry.ts")],
      plugins: [cssModulesPlugin(hamur, target)],
      target: target === "client" ? "browser" : "bun",
    })
    expect(await result.outputs.find((output) => output.kind === "entry-point")!.text()).toContain(expected)
  }
})

test("composes from a package path fails the client build with a code", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import styles from "../a.module.css";\nexport default () => styles.a;`,
    "app/a.module.css": `.a { composes: b from "pkg/other.module.css"; }\n`,
  })
  apps.push(app)
  await expect(buildClient(await createContext({ rootDir: app.root }))).rejects.toThrow(
    'HAMUR_E1430 composes b from "pkg/other.module.css" needs a relative path',
  )
}, 120_000)
