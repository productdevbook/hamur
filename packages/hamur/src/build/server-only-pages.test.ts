import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { serverComponentModule } from "../adapter/server-component.ts"
import type { Adapter } from "../adapter/types.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import {
  checkServerOnlyPages,
  checkServerOnlyRules,
  pageComponentFile,
  setPageStyles,
  writeGenerated,
} from "./server-only-pages.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const adapter = (name: string, wrapper: boolean): Adapter => ({
  name,
  contract: ADAPTER_CONTRACT,
  extensions: [".tsx"],
  clientEntry: "",
  serverEntry: "",
  peers: [],
  ...(wrapper
    ? { serverComponent: { module: (component) => serverComponentModule(component, `@hamur/adapter-${name}/runtime`) } }
    : {}),
})
const terms: RouteRecord = {
  name: "terms",
  path: "/terms",
  file: "/app/app/pages/terms.tsx",
  serverOnly: true,
  children: [],
}
const about: RouteRecord = { name: "about", path: "/about", file: "/app/app/pages/about.tsx", children: [] }

test("an adapter without server-only components fails a server-only page; html and wrapper adapters pass", () => {
  expect(() =>
    checkServerOnlyPages(
      [about, { ...terms, file: "/app/app/pages/terms.svelte" }],
      adapter("svelte", false),
      "svelte",
      "/app",
    ),
  ).toThrow(
    "meta.serverOnly in app/pages/terms.svelte needs server-only components, which the svelte adapter does not render yet",
  )
  expect(() =>
    checkServerOnlyPages([{ ...about, children: [terms] }], adapter("solid", false), "solid", "/app"),
  ).toThrow("which the solid adapter does not render yet")
  expect(() => checkServerOnlyPages([about], adapter("solid", false), "solid", "/app")).not.toThrow()
  expect(() => checkServerOnlyPages([terms], adapter("html", false), "html", "/app")).not.toThrow()
  expect(() => checkServerOnlyPages([terms], adapter("react", true), "react", "/app")).not.toThrow()
})

async function appWith(page: string): Promise<{ buildDir: string; rootDir: string; file: string }> {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-server-pages-"))
  dirs.push(rootDir)
  const file = join(rootDir, "app/pages/terms.tsx")
  await Bun.write(file, page)
  return { rootDir, buildDir: join(rootDir, ".hamur"), file }
}

test("the client module of a server-only page holds its literal meta and the stylesheets its render uses, never the page file", async () => {
  const { rootDir, buildDir, file } = await appWith(
    `import { readFileSync } from "node:fs";\nimport "./terms.css";\nimport "../side-effect.ts";\nexport const meta = { serverOnly: true, layout: "wide" } satisfies PageMeta;\nexport default function Terms() { return <p>{readFileSync("x", "utf8")}</p>; }\n`,
  )
  const hamur = { adapter: adapter("react", true), options: { buildDir, rootDir } } as unknown as HamurContext
  const page: RouteRecord = { ...terms, file }
  hamur.routes = [page]
  const styles = new Map([[file, [join(rootDir, "app/components/card.css"), join(rootDir, "app/pages/terms.css")]]])
  expect(setPageStyles(hamur, styles)).toEqual([page])
  expect(setPageStyles(hamur, new Map(styles))).toEqual([])
  const client = pageComponentFile(hamur, page, "client")
  expect(client).toBe(join(buildDir, "server-pages", `terms-${Bun.hash("app/pages/terms.tsx").toString(36)}-client.js`))
  const text = await Bun.file(client).text()
  expect(text).toBe(
    `import { serverComponent } from "@hamur/adapter-react/runtime/client";\nexport default serverComponent("page:terms");\nimport "../../app/components/card.css";\nimport "../../app/pages/terms.css";\nexport const meta = {"serverOnly":true,"layout":"wide"};\n`,
  )
  expect(text).not.toContain("terms.tsx")
  expect(await Bun.file(pageComponentFile(hamur, page, "server")).text()).toBe(
    `import { serverComponent } from "@hamur/adapter-react/runtime/server";\nimport component from "../../app/pages/terms.tsx";\nexport default serverComponent("page:terms", component);\nexport { meta } from "../../app/pages/terms.tsx";\n`,
  )
  const reading = (h?: string): RouteRecord => ({ ...page, reads: { post: h ? { h } : { code: true } } })
  const server = async (h?: string) => Bun.file(pageComponentFile(hamur, reading(h), "server")).text()
  expect(await server("get-post")).toContain("export { meta } from")
  expect(await server()).toContain("export { meta, reads } from")
  expect(pageComponentFile(hamur, about, "client")).toBe(about.file)
  expect(pageComponentFile({ ...hamur, adapter: adapter("html", false) } as HamurContext, page, "client")).toBe(file)
})

test("two routes whose names read alike get their own module files", async () => {
  const { rootDir, buildDir, file } = await appWith(
    "export const meta = { serverOnly: true };\nexport default function P() { return null; }\n",
  )
  const hamur = { adapter: adapter("react", true), options: { buildDir, rootDir } } as unknown as HamurContext
  const other = join(rootDir, "app/pages/a_b.tsx")
  await Bun.write(other, "export const meta = { serverOnly: true };\nexport default function Q() { return null; }\n")
  const one = pageComponentFile(hamur, { ...terms, name: "a.b", file }, "client")
  const two = pageComponentFile(hamur, { ...terms, name: "a_b", file: other }, "client")
  expect(one).not.toBe(two)
})

test("ssr turned off for a server-only page, by the config or a route rule, fails the build", () => {
  const hamur = (ssr: boolean | "data-only", routeRules: Record<string, unknown> = {}) =>
    ({
      routes: [about, { ...terms, file: "/app/app/pages/terms.tsx" }],
      routeRules,
      options: { rootDir: "/app", ssr, app: { caseSensitive: true } },
    }) as unknown as HamurContext
  expect(() => checkServerOnlyRules(hamur(true))).not.toThrow()
  expect(() => checkServerOnlyRules(hamur(true, { "/about": { ssr: false } }))).not.toThrow()
  expect(() => checkServerOnlyRules(hamur(false))).toThrow(
    "app/pages/terms.tsx sets meta.serverOnly, but ssr is false; a server-only page is its server render",
  )
  expect(() => checkServerOnlyRules(hamur(true, { "/terms": { ssr: "data-only" } }))).toThrow(
    'app/pages/terms.tsx sets meta.serverOnly, but a route rule sets ssr: "data-only" on /terms; a server-only page is its server render',
  )
  expect(() => checkServerOnlyRules(hamur(true, { "/**": { ssr: false } }))).toThrow(
    "a route rule sets ssr: false on /terms",
  )
})

test("a written component file has its script imports made relative and its markup and styles as given", async () => {
  const rootDir = await mkdtemp(join(tmpdir(), "hamur-server-pages-"))
  dirs.push(rootDir)
  const markup = `<p>from "/guide"</p>\n<style>a::after { content: "import('/x')"; }</style>\n`
  const path = writeGenerated(
    join(rootDir, ".hamur/server-components/Notice-client.svelte"),
    `<script lang="ts">\nimport Notice from "${posix(rootDir)}/app/components/Notice.svelte";\n</script>\n${markup}`,
  )
  expect(await readFile(path, "utf8")).toBe(
    `<script lang="ts">\nimport Notice from "../../app/components/Notice.svelte";\n</script>\n${markup}`,
  )
  const css = writeGenerated(join(rootDir, ".hamur/x.css"), `a::after { content: 'from "/guide"'; }\n`)
  expect(await readFile(css, "utf8")).toBe(`a::after { content: 'from "/guide"'; }\n`)
})
