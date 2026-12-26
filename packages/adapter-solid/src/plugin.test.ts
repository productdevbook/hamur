import { describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  appModuleId,
  compileSolid,
  refreshTransform,
  serverPortal,
  solidDevBuild,
  solidDevFiles,
  solidPlugin,
  solidShim,
} from "./plugin.ts"

const PAGE = `import { createSignal, createStore } from "solid-js";

export const meta = { title: "Home" };

export default function Home() {
  const [count, setCount] = createSignal<number>(0);
  const [todos] = createStore({ items: [] as string[] });
  return <button onClick={() => setCount(count() + 1)}>{count()} {todos.items.length}</button>;
}
`

describe("refreshTransform", () => {
  test("a comma between type arguments keeps the component hot", () => {
    const source = 'export const List: Component<Pick<P, "a">> = () => <ul/>;'
    const result = refreshTransform(source, { id: "list.tsx", route: false })
    expect(result.accepted).toBe(true)
    expect(result.code).toContain('List = __hamurMod.component("List", List)')
  })

  test("a declaration of two icons keeps both exports", () => {
    const source = "export const Add = () => <svg/>, Remove = () => <svg/>;"
    expect(refreshTransform(source, { id: "icons.tsx", route: false }).code).toBe(source)
  })
  test("a page with meta wraps its default export, bakes the signal signature and accepts", () => {
    const result = refreshTransform(PAGE, { id: "app/pages/index.tsx", route: true, runtime: "/hmr.ts" })
    expect(result.signature).toBe("[count, setCount]=createSignal(0);[todos]=createStore({ items: [] as string[] })")
    expect(result.accepted).toBe(true)
    expect(result.code).toContain(
      `__hamurHot(import.meta.hot ? import.meta.hot.data.hamur : undefined, "app/pages/index.tsx", ${JSON.stringify(result.signature)}, `,
    )
    expect(result.code).toContain(`Home = __hamurMod.component("default", Home);`)
    expect(result.code).toContain("if (import.meta.hot) import.meta.hot.accept();")
  })

  test("swapping two signals changes the signature", () => {
    const a = `export function P() { const [a] = createSignal(0); const [b] = createSignal(0); return <p />; }`
    const b = `export function P() { const [b] = createSignal(0); const [a] = createSignal(0); return <p />; }`
    const opts = { id: "x", route: false }
    expect(refreshTransform(a, opts).signature).not.toBe(refreshTransform(b, opts).signature)
  })

  test("a module that also exports a helper function does not accept", () => {
    const source = `export const Card = () => <p />;\nexport const label = (n: number) => String(n);\n`
    const result = refreshTransform(source, { id: "app/components/card.tsx", route: false })
    expect(result.accepted).toBe(false)
    expect(result.code).not.toContain("import.meta.hot.accept()")
  })

  test("a capitalised object or arrow helper is not wrapped", () => {
    for (const source of [
      `const Theme = { color: "red" };\nexport default Theme;\n`,
      `export const Total = (items: () => number[]) => items().length;\n`,
    ]) {
      expect(refreshTransform(source, { id: "x.tsx", route: false }).code).toBe(source)
    }
  })
})

test("appModuleId writes a Windows app file with / and names no package, build file or file on another drive", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const id = appModuleId(root, `${root}\\.hamur`)
  expect(id(`${root}\\app\\pages\\blog\\[slug].tsx`)).toBe("app/pages/blog/[slug].tsx")
  expect(id(`${root}\\node_modules\\solid\\index.tsx`)).toBeUndefined()
  expect(id(`${root}\\.hamur\\dev\\virtual\\x.tsx`)).toBeUndefined()
  expect(id("D:\\a\\hamur\\packages\\adapter-solid\\src\\index.ts")).toBeUndefined()
})

test("solidShim resolves solid-js to the dev shim for the modules refreshTransform wraps, and for no other", () => {
  const rootDir = import.meta.dir
  const solid = solidDevFiles(rootDir)["solid-js"]!
  const shim = join(rootDir, "runtime/hmr-solid.ts")
  let filter = /(?!)/
  let resolveImport: Bun.OnResolveCallback = () => undefined
  const build = {
    onResolve(constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) {
      filter = constraints.filter
      resolveImport = callback
    },
  } as unknown as Bun.PluginBuilder
  void solidShim({ rootDir, buildDir: join(rootDir, ".hamur") }).setup(build)
  expect(filter.test(solid)).toBe(true)
  for (const path of ["solid-js", `${solid}.map`, solidDevFiles(rootDir)["@solidjs/web"]!])
    expect(filter.test(path)).toBe(false)
  const from = (importer: string) =>
    (resolveImport({ path: solid, importer } as Bun.OnResolveArgs) as Bun.OnResolveResult | undefined)?.path
  expect(from(join(rootDir, "app/pages/index.tsx"))).toBe(shim)
  expect(from(join(rootDir, "app/components/card.jsx"))).toBe(shim)
  expect(from(join(rootDir, "../layer/app/pages/docs.tsx"))).toBe(shim)
  for (const path of [
    "app/label.ts",
    "node_modules/kit/pages/a.tsx",
    ".hamur/dev/virtual/a.tsx",
    "runtime/hmr-solid.ts",
  ])
    expect(from(join(rootDir, path))).toBeUndefined()
})

function setup(rootDir: string, hmr = true) {
  const entry = solidPlugin({ target: "client", dev: true, hmr, rootDir, buildDir: join(rootDir, ".hamur") })
  const contents = async (path: string) => {
    const result = await entry.transform(await Bun.file(path).text(), {
      id: path,
      loader: "tsx",
      target: "client",
      dev: true,
    })
    return (result as { code: string }).code
  }
  return { entry, contents }
}

describe("solidPlugin", () => {
  test("sees no .ts or .js file, so the chain leaves the app's .ts modules to other steps", () => {
    const { entry } = setup("/app")
    for (const path of ["/app/app/use-label.ts", "/app/app/util.js", "/app/server/api/x.ts"])
      expect(entry.filter.id.test(path)).toBe(false)
  })

  test("hmr false emits no refresh runtime or hot module", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-solid-nohmr-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/index.tsx")
      await writeFile(
        page,
        `import { createSignal } from "solid-js";\nexport default function Home() { const [n] = createSignal(0); return <h1>{n()}</h1>; }\n`,
      )
      const contents = (hmr: boolean) => setup(dir, hmr).contents(page)
      const on = await contents(true)
      expect(on).toContain("__hamurMod")
      const off = await contents(false)
      for (const marker of ["__hamurMod", "__hamurHot", "import.meta.hot"]) expect(off).not.toContain(marker)
      expect(off).toContain("solid-js")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("a layer's page outside rootDir is still wrapped and accepts itself", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-solid-layer-"))
    try {
      await mkdir(join(dir, "layer/app/pages"), { recursive: true })
      await mkdir(join(dir, "app"), { recursive: true })
      const page = join(dir, "layer/app/pages/docs.tsx")
      await writeFile(page, `export default function Docs() { return <h1>Docs</h1>; }\n`)
      const code = await setup(join(dir, "app")).contents(page)
      expect(code).toContain(`__hamurMod.component("default", Docs)`)
      expect(code).toContain("accept()")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("solidDevBuild", () => {
  const rootDir = import.meta.dir
  const context = { id: "/app/page.js", loader: "js", target: "client", dev: true } as const
  const step = solidDevBuild({ target: "client", dev: true, hmr: true, rootDir, buildDir: join(rootDir, ".hamur") })

  test("each Solid specifier has its development file; solid-js/internal has one build", () => {
    const files = solidDevFiles(rootDir)
    expect(Object.keys(files)).toEqual(["solid-js", "solid-js/internal", "@solidjs/web", "@solidjs/signals"])
    expect(files["solid-js"]).toMatch(/[\\/]solid\.dev\.js$/)
    expect(files["solid-js/internal"]).toMatch(/[\\/]internal\.js$/)
    expect(files["@solidjs/web"]).toMatch(/[\\/]web\.dev\.js$/)
    expect(files["@solidjs/signals"]).toMatch(/[\\/]dev\.js$/)
    expect(Object.values(files).join()).not.toContain("\\")
  })

  test("imports, re-exports and dynamic imports of solid-js name the development files", async () => {
    const files = solidDevFiles(rootDir)
    const code = (await step.transform(
      `import { createSignal } from "solid-js";\nexport * from '@solidjs/signals';\nimport { render } from "@solidjs/web";\nimport { sharedConfig } from "solid-js/internal";\nconst more = import("solid-js");\nconst text = "solid-js";\n`,
      context,
    )) as string
    expect(code).toContain(`from "${files["solid-js"]}"`)
    expect(code).toContain(`from '${files["@solidjs/signals"]}'`)
    expect(code).toContain(`from "${files["@solidjs/web"]}"`)
    expect(code).toContain(`from "${files["solid-js/internal"]}"`)
    expect(code).toContain(`import("${files["solid-js"]}")`)
    expect(code).toContain(`const text = "solid-js";`)
  })

  test("a literal import example stays as written beside a real import", async () => {
    const example = `const sample = 'import { createSignal } from "solid-js"';`
    const code = await step.transform(example + '\nimport "solid-js";', context)
    expect(code).toContain(example)
  })

  test("a module without a solid-js import is left alone", async () => {
    expect(await step.transform(`import { x } from "./solid-js-helper.ts";\n`, context)).toBeUndefined()
  })
})

describe("compileSolid", () => {
  test("output imports @solidjs/web, and serverPortal moves its Portal to the adapter", async () => {
    const server = await compileSolid(
      "/app/pages/p.tsx",
      `import { Portal } from "@solidjs/web";\nexport default function P() { return <Portal><b>x</b></Portal>; }\n`,
      "server",
    )
    expect(server).toContain(`from "@solidjs/web"`)
    expect(server).toMatch(/import \{ Portal \} from ".*runtime\/portal\.ts";/)
    expect(serverPortal(`import { Portal } from "solid-js/web";`)).toBe(`import { Portal } from "solid-js/web";`)
  })

  test("an .mdx file calls each of MDX's elements through Dynamic, so a string tag renders and a component is called", async () => {
    const source = `export default function MDXContent(props) {\n  const _components = { p: "p", ...props.components };\n  return <_components.p class="x">hi <Box /></_components.p>;\n}\n`
    const server = await compileSolid("/app/pages/p.mdx", source, "server")
    expect(server).toContain(`Dynamic`)
    expect(server).toMatch(/import \{[^}]*\bDynamic\b[^}]*\} from/)
    expect(server).toContain(`from "@solidjs/web"`)
    expect(server).toContain("_components.p")
    const plain = await compileSolid("/app/pages/p.tsx", `export default () => <b>x</b>;\n`, "server")
    expect(plain).not.toContain("Dynamic")
  })

  test("an .mdx file that already has a HamurDynamic binding gets another name for the import", async () => {
    const source = `export const HamurDynamic = 1;\nexport default function MDXContent(props) {\n  const _components = { p: "p", ...props.components };\n  return <_components.p>hi</_components.p>;\n}\n`
    const server = await compileSolid("/app/pages/p.mdx", source, "server")
    expect(server).toContain("HamurDynamic2")
  })

  test("on:click on a native element fails with the Babel message naming onClick, the file and the line", async () => {
    const source = `export default function P() {\n  return <button on:click={() => {}}>x</button>;\n}\n`
    const error = (await compileSolid("/app/pages/p.tsx", source, "client").then(
      () => undefined,
      (thrown: unknown) => thrown,
    )) as Error | undefined
    expect(error?.message).toContain(resolve("/app/pages/p.tsx"))
    expect(error?.message).toContain("onClick")
    expect(error?.message).toContain("> 2 |")
  })
})
