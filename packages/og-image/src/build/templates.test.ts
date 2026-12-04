import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { resolveOptions } from "../options.ts"
import {
  adapterModule,
  checkDefaultTemplate,
  DEFAULT_TEMPLATE,
  routeImageFiles,
  scanTemplates,
  templatesModule,
  templateTypes,
  templateVersion,
} from "./templates.ts"

const TEMPLATE = `import { defineOgTemplate } from "@hamur/og-image/template";\nexport default defineOgTemplate((props: { title: string }) => \`<h1>\${props.title}</h1>\`);\n`
const options = resolveOptions(undefined)
const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "og-image-"))
  roots.push(root)
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

test("the scan finds app/og/<Name>.ts and adds the package's Default, sorted by name", () => {
  const root = tree({
    "app/og/Post.ts": TEMPLATE,
    "app/og/Card.ts": TEMPLATE,
    "app/og/notes.md": "x",
    "app/og/Post.test.ts": "x",
    "app/og/types.d.ts": "x",
  })
  const found = scanTemplates(root, [join(root, "app")], options)
  expect(found.map((template) => template.name)).toEqual(["Card", "Default", "Post"])
  expect(found.find((template) => template.name === "Default")!.file).toBe(DEFAULT_TEMPLATE)
  expect(found.find((template) => template.name === "Post")!.version).toMatch(/^[0-9a-f]{8}$/)
})

test("the app's template wins by name, then the layers in order, then the package's Default", () => {
  const root = tree({
    "app/og/Post.ts": TEMPLATE,
    "layer1/app/og/Post.ts": TEMPLATE,
    "layer1/app/og/Card.ts": TEMPLATE,
    "layer2/app/og/Card.ts": TEMPLATE,
    "layer2/app/og/Default.ts": TEMPLATE,
  })
  const found = scanTemplates(root, [join(root, "app"), join(root, "layer1/app"), join(root, "layer2/app")], options)
  expect(Object.fromEntries(found.map((template) => [template.name, template.file]))).toEqual({
    Card: join(root, "layer1/app/og/Card.ts"),
    Default: join(root, "layer2/app/og/Default.ts"),
    Post: join(root, "app/og/Post.ts"),
  })
})

test("a lower-case name and a file without a default export fail the build", () => {
  const lower = tree({ "app/og/post.ts": TEMPLATE })
  expect(() => scanTemplates(lower, [join(lower, "app")], options)).toThrow(
    "og-image: app/og/post.ts: a template name starts with an upper-case letter",
  )
  const named = tree({ "app/og/Post.ts": "export const template = () => '';\n" })
  expect(() => scanTemplates(named, [join(named, "app")], options)).toThrow(
    "og-image: app/og/Post.ts must export default defineOgTemplate(…)",
  )
})

test("the template version changes with the file's bytes, ogImage.fonts and ogImage.emoji", () => {
  const bytes = new TextEncoder().encode(TEMPLATE)
  const version = templateVersion(bytes, options)
  expect(templateVersion(new TextEncoder().encode(TEMPLATE), options)).toBe(version)
  expect(templateVersion(new TextEncoder().encode(`${TEMPLATE} `), options)).not.toBe(version)
  expect(templateVersion(bytes, { ...options, fonts: ["Inter:700"] })).not.toBe(version)
  expect(templateVersion(bytes, { ...options, emoji: false })).not.toBe(version)
})

test("an ogImage.template that no folder has fails after the scan", () => {
  const root = tree({})
  const found = scanTemplates(root, [join(root, "app")], options)
  expect(() => checkDefaultTemplate(resolveOptions({ template: "Post" }), found)).toThrow(
    'ogImage.template "Post" is not a template in app/og/ (have: Default)',
  )
  expect(() => checkDefaultTemplate(options, found)).not.toThrow()
})

test("#hamur/og-image/templates imports each template lazily", () => {
  const text = templatesModule([{ name: "Post", file: "/app/og/Post.ts", version: "00000000", kind: "html" }])
  expect(text).toBe('export default {\n  "Post": () => import("/app/og/Post.ts"),\n};\n')
})

test("the types give OgTemplates each template's props, leaving Default as the package declares it", () => {
  const text = templateTypes(
    [
      { name: "Default", file: DEFAULT_TEMPLATE, version: "0", kind: "html" },
      { name: "Post", file: "/root/app/og/Post.ts", version: "0", kind: "html" },
    ],
    "/root/.hamur/types",
  )
  expect(text).toBe(
    [
      'import type { OgTemplateProps } from "@hamur/og-image/template";',
      "",
      'declare module "@hamur/og-image/template" {',
      "  interface OgTemplates {",
      '    Post: OgTemplateProps<typeof import("../../app/og/Post.ts").default>;',
      "  }",
      "}",
      "",
    ].join("\n"),
  )
})

test("each route gets the nearest opengraph-image of its page's folders, else app/'s", () => {
  const root = tree({
    "app/opengraph-image.png": "",
    "app/pages/blog/opengraph-image.jpg": "",
    "app/pages/blog/a/opengraph-image.png": "",
    "app/pages/docs/opengraph-image.alt.txt": "",
  })
  const pages = join(root, "app/pages")
  const route = (name: string, file: string, children: Array<{ name: string; file: string }> = []) => ({
    name,
    file: join(root, file),
    children: children.map((child) => ({ ...child, file: join(root, child.file) })),
  })
  const files = routeImageFiles(
    root,
    join(root, "app"),
    [pages],
    [
      route("blog", "app/pages/blog.tsx", [
        { name: "blog-a", file: "app/pages/blog/a.tsx" },
        { name: "blog-b", file: "app/pages/blog/b/index.tsx" },
      ]),
      route("docs", "app/pages/docs/index.tsx"),
      route("index", "app/pages/index.tsx"),
      route("module", "node_modules/m/page.tsx"),
    ],
  )
  expect(files).toEqual({
    blog: "app/pages/blog/opengraph-image.jpg",
    "blog-a": "app/pages/blog/a/opengraph-image.png",
    "blog-b": "app/pages/blog/opengraph-image.jpg",
    docs: "app/opengraph-image.png",
    index: "app/opengraph-image.png",
    module: "app/opengraph-image.png",
  })
})

const COMPONENT_EXTS = [".tsx", ".jsx"]
const CARD = "export default function Card(props: { title: string }) { return <h1>{props.title}</h1>; }\n"

test("a component of the adapter's library is a template next to the .ts ones, and the other libraries' files are not", () => {
  const root = tree({
    "app/og/Post.ts": TEMPLATE,
    "app/og/Card.tsx": CARD,
    "app/og/Card.test.tsx": "x",
    "app/og/Other.vue": "x",
  })
  const found = scanTemplates(root, [join(root, "app")], options, COMPONENT_EXTS)
  expect(found.map((template) => [template.name, template.kind])).toEqual([
    ["Card", "component"],
    ["Default", "html"],
    ["Post", "html"],
  ])
})

test("a .ts template and a component with the same name in one folder fail naming both files; a layer's file of that name does not", () => {
  const root = tree({ "app/og/Post.ts": TEMPLATE, "app/og/Post.tsx": CARD })
  expect(() => scanTemplates(root, [join(root, "app")], options, COMPONENT_EXTS)).toThrow(
    'og-image: two templates named "Post": app/og/Post.ts, app/og/Post.tsx',
  )
  const layered = tree({ "app/og/Card.tsx": CARD, "layer/app/og/Card.ts": TEMPLATE })
  const found = scanTemplates(layered, [join(layered, "app"), join(layered, "layer/app")], options, COMPONENT_EXTS)
  expect(found.find((template) => template.name === "Card")!.kind).toBe("component")
})

test("a component file without a default export fails the build", () => {
  const root = tree({ "app/og/Card.tsx": "export const Card = () => <b />;\n" })
  expect(() => scanTemplates(root, [join(root, "app")], options, COMPONENT_EXTS)).toThrow(
    "og-image: app/og/Card.tsx must export a default component",
  )
})

test("a component's version changes with its file and with the files it imports", () => {
  const files = {
    "app/og/Card.tsx": `import { Badge } from "./parts/Badge.tsx";\n${CARD}`,
    "app/og/parts/Badge.tsx": "export const Badge = () => <i />;\n",
  }
  const root = tree(files)
  const version = () =>
    scanTemplates(root, [join(root, "app")], options, COMPONENT_EXTS).find((template) => template.name === "Card")!
      .version
  const first = version()
  expect(version()).toBe(first)
  writeFileSync(join(root, "app/og/parts/Badge.tsx"), "export const Badge = () => <b />;\n")
  const second = version()
  expect(second).not.toBe(first)
  writeFileSync(join(root, "app/og/Card.tsx"), `import { Badge } from "./parts/Badge.tsx";\n${CARD}// edited\n`)
  expect(version()).not.toBe(second)
})

test("the types read a component's props with OgComponentProps, and import only what they use", () => {
  const text = templateTypes(
    [{ name: "Card", file: "/root/app/og/Card.tsx", version: "0", kind: "component" }],
    "/root/.hamur/types",
  )
  expect(text).toContain('import type { OgComponentProps } from "@hamur/og-image/template";')
  expect(text).toContain('Card: OgComponentProps<typeof import("../../app/og/Card.tsx").default>;')
})

test("the adapter module imports renderComponent only for an app with a component", () => {
  expect(adapterModule(undefined)).toBe("export default undefined;\n")
  expect(adapterModule("/n/adapter-react/src/runtime/server.ts")).toBe(
    'import { renderComponent } from "/n/adapter-react/src/runtime/server.ts";\nexport default renderComponent;\n',
  )
})
