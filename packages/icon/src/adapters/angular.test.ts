import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { h } from "vue"
import type { AdapterBuildContext } from "hamur/adapter"
import { render as renderVue } from "../../../adapter-vue/src/runtime/server.ts"
import { compileStep, linkStep } from "../../../adapter-angular/src/compile.ts"
import { expectHome, installMdi, registerVirtualModules, renderContext } from "./test/support.ts"

const ADAPTER = resolve(import.meta.dir, "../../../adapter-angular")
const PACKAGE = resolve(import.meta.dir, "../..")

const TEMPLATES = {
  Svg: `<hamur-icon name="mdi:home" mode="svg" />`,
  Css: `<hamur-icon name="mdi:home" mode="css" />`,
  Sized: `<hamur-icon name="mdi:home" mode="svg" [size]="32" />`,
  Titled: `<hamur-icon name="mdi:home" mode="svg" title="Home" />`,
  Labelled: `<hamur-icon name="mdi:home" mode="svg" aria-label="Home" />`,
  Missing: `<hamur-icon name="mdi:nope" mode="svg" /><hamur-icon name="mdi:nope" mode="css" />`,
}

const root = await mkdtemp(join(tmpdir(), "hamur-icon-angular-"))
afterAll(() => rm(root, { recursive: true, force: true }))
await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
for (const entry of await readdir(join(ADAPTER, "node_modules")))
  if (!entry.startsWith(".")) await symlink(join(ADAPTER, "node_modules", entry), join(root, "node_modules", entry))
await symlink(PACKAGE, join(root, "node_modules/@hamur/icon"))
await mkdir(join(root, "app"))
await writeFile(
  join(root, "app/hosts.ts"),
  `import { Component } from "@angular/core"\nimport { Icon } from ${JSON.stringify("@hamur/icon/angular")}\n\n${Object.entries(
    TEMPLATES,
  )
    .map(
      ([name, template]) =>
        `@Component({ imports: [Icon], template: ${JSON.stringify(`<div id="case">${template}</div>`)} })\nexport class ${name} {}\n`,
    )
    .join("\n")}`,
)

const build: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: root,
  buildDir: join(root, ".hamur"),
}
const compile = compileStep(build)
const link = linkStep(build)
const OWN =
  /[\\/]adapter-angular[\\/]src[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$|[\\/]icon[\\/]src[\\/]adapters[\\/]angular[^\\/]*\.ts$|[\\/]hamur-icon-angular-[^\\/]+[\\/]app[\\/].+\.ts$/
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

registerVirtualModules()
Bun.plugin({
  name: "hamur-icon-angular-test",
  setup(builder) {
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { render } = await import("../../../adapter-angular/src/runtime/server.ts")
const hosts = (await import(join(root, "app/hosts.ts"))) as Record<keyof typeof TEMPLATES, unknown>
const { Icon: VueIcon } = await import("./vue.ts")
installMdi()

const ROUTE = {
  name: "index",
  path: "/",
  fullPath: "/",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}

async function angular(component: unknown): Promise<string> {
  const context = { ...renderContext(component), route: ROUTE }
  const body = String((await render(context)).body)
  const inner = /<div id="case"[^>]*>([\s\S]*)<\/div>/.exec(body)?.[1]
  if (inner === undefined) throw new Error(`the host did not render: ${body}`)
  return inner
}

const vue = async (props: Record<string, unknown>[]): Promise<string> =>
  String((await renderVue(renderContext({ setup: () => () => props.map((entry) => h(VueIcon, entry)) }))).body)

/** Angular's `ngh`, `_ngcontent` and `_nghost` attributes, the `<hamur-icon>` host and the order of the attributes are the only differences from the Vue entry's markup. */
function normal(html: string): string {
  return html
    .replace(/<!--.*?-->/g, "")
    .replace(/<\/?hamur-icon\b[^>]*>/g, "")
    .replace(/ (?:ngh|_ng(?:host|content)-[\w-]+)(?:="[^"]*")?/g, "")
    .replace(/<(\w+)((?: [\w:-]+(?:="[^"]*")?)*)>/g, (_, tag: string, attributes: string) => {
      const sorted = [...attributes.matchAll(/ ([\w:-]+(?:="[^"]*")?)/g)].map(([, attribute]) => attribute!).sort()
      return `<${tag}${sorted.map((attribute) => ` ${attribute}`).join("")}>`
    })
    .replace(/>\s+</g, "><")
}

test("an SVG-mode Icon draws mdi:home from the collections loadIconCollections read, with fetch stubbed to throw", async () => {
  const markup = await angular(hosts.Svg)
  expectHome(markup)
  expect(normal(markup)).toBe(normal(await vue([{ name: "mdi:home", mode: "svg" }])))
}, 60_000)

test("a CSS-mode Icon renders the span of the vue entry", async () => {
  expect(normal(await angular(hosts.Css))).toBe(normal(await vue([{ name: "mdi:home", mode: "css" }])))
}, 60_000)

test("size, title and an aria-label give the vue entry's attributes", async () => {
  expect(normal(await angular(hosts.Sized))).toBe(normal(await vue([{ name: "mdi:home", mode: "svg", size: 32 }])))
  expect(normal(await angular(hosts.Titled))).toBe(
    normal(await vue([{ name: "mdi:home", mode: "svg", title: "Home" }])),
  )
  expect(normal(await angular(hosts.Labelled))).toBe(
    normal(await vue([{ name: "mdi:home", mode: "svg", "aria-label": "Home" }])),
  )
}, 60_000)

test("an unknown name renders an empty <svg> and an empty <span> of the icon's size", async () => {
  expect(normal(await angular(hosts.Missing))).toBe(
    normal(
      await vue([
        { name: "mdi:nope", mode: "svg" },
        { name: "mdi:nope", mode: "css" },
      ]),
    ),
  )
}, 60_000)

test("the props are not attributes of the host", async () => {
  const markup = await angular(hosts.Titled)
  expect(markup).not.toMatch(/<hamur-icon[^>]*\b(?:name|mode|title)=/)
}, 60_000)
