import { describe, expect, test } from "bun:test"
import type { OnLoadArgs, OnLoadResult, PluginBuilder } from "bun"
import { readFileSync } from "node:fs"
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { SourceMap } from "node:module"
import { devComponents, ServerComponents } from "hamur/adapter/internal"
import { styleMark } from "hamur/adapter"
import { linkPackages } from "../../../tests/utils/app.ts"
import adapter from "./adapter.ts"
import {
  appModuleId,
  compileSvelte,
  compileSvelteModule,
  dropDevOnlyMarkup,
  foldEsmEnv,
  hotTail,
  hotTransform,
  locateRootElement,
  preprocessStyles,
  styleGuard,
  sveltePlugin,
  titleToHead,
} from "./plugin.ts"
import { cliEnv } from "../../../tests/utils/cli-env.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const ROOT = "/app"
const FILE = "/app/app/pages/index.svelte"
const transform = (source: string) => hotTransform(source, FILE, ROOT, "/hmr.ts")

const PAGE = `<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte";
  import { label } from "../label.ts";
  import type { Item } from "../types.ts";
  import { onMount } from "svelte";
  import "../page.css";

  let count = $state<number>(0);
  let items = $state.raw([]);
  let empty = $state();
  let [first] = $state([1]);
  let { title } = $props();
  const twice = $derived(count * 2);
  class Box {
    value = $state(0);
  }
  function inner() {
    let local = $state(0);
    return local;
  }
  const route = useRoute()
</script>

<h1>{title} {label}</h1>
<button onclick={() => count++}>Count {count}</button>
`

test("appModuleId writes a Windows app file with / and names no package, build file or file on another drive", () => {
  const root = "C:\\Temp\\hamur-app-x"
  const id = appModuleId(root, `${root}\\.hamur`)
  expect(id(`${root}\\app\\pages\\blog\\[slug].svelte`)).toBe("app/pages/blog/[slug].svelte")
  expect(id(`${root}\\node_modules\\svelte\\index.svelte`)).toBeUndefined()
  expect(id(`${root}\\.hamur\\dev\\virtual\\x.svelte`)).toBeUndefined()
  expect(id("D:\\a\\hamur\\packages\\adapter-svelte\\src\\index.ts")).toBeUndefined()
})

test("hotTransform keys a Windows file by its path from the root, written with /", () => {
  const out = hotTransform(
    "<script>\n  let count = $state(0);\n</script>\n",
    "C:\\app\\app\\pages\\index.svelte",
    "C:\\app",
  )
  expect(out).toContain(`undefined, "app/pages/index.svelte", "count=$state(0)"`)
})

describe("hotTransform", () => {
  const out = transform(PAGE)

  test("numbers the recorded states and wraps their arguments, generics kept", () => {
    expect(out).toContain("let count = $state<number>(__hamurHotI.take(0, (0)));")
    expect(out).toContain("let items = $state.raw(__hamurHotI.take(1, ([])));")
    expect(out).toContain("let empty = $state(__hamurHotI.take(2, undefined));")
    expect(out).toContain(";__hamurHotI.read(() => [count, items, empty]);")
    expect(out).toMatch(/<script lang="ts">const __hamurHotI = __hamurHotM\.enter\(\);/)
  })

  test("leaves destructuring, class fields, nested functions and other runes alone", () => {
    expect(out).toContain("let [first] = $state([1]);")
    expect(out).toContain("value = $state(0);")
    expect(out).toContain("let local = $state(0);")
    expect(out).toContain("const twice = $derived(count * 2);")
  })

  test("bakes the refresh signature and the dependency namespaces into a new module script", () => {
    expect(out.startsWith(`<script module lang="ts">import { hotModule as __hamurHot } from "/hmr.ts";`)).toBe(true)
    expect(out).toContain(
      `import * as __hamurHotDep0 from "@hamur/adapter-svelte"; import * as __hamurHotDep1 from "../label.ts";`,
    )
    expect(out).not.toContain(`from "svelte"; `)
    expect(out).not.toContain("__hamurHotDep2")
    expect(out).toContain(
      `const __hamurHotM = __hamurHot(import.meta.hot ? import.meta.hot.data.hamur : undefined, "app/pages/index.svelte", "count=$state(0);items=$state.raw([]);empty=$state()", "${Bun.hash(PAGE)}", [__hamurHotDep0, __hamurHotDep1]);`,
    )
    expect(out).toContain('if (import.meta.hot) import.meta.hot.data.hamur = __hamurHotM;</script><script lang="ts">')
  })

  test("keeps every line where it was", () => {
    expect(out.split("\n")).toHaveLength(PAGE.split("\n").length)
    expect(out.split("\n").indexOf("<h1>{title} {label}</h1>")).toBe(
      PAGE.split("\n").indexOf("<h1>{title} {label}</h1>"),
    )
  })

  test("extends an existing module script", () => {
    const source = `<script module>\n  export const meta = 1;\n</script>\n<script>\n  let count = $state(0);\n</script>\n<p>{count}</p>\n`
    const result = transform(source)
    expect(
      result.startsWith(
        `<script module>import { hotModule as __hamurHot } from "/hmr.ts"; const __hamurHotM = __hamurHot(`,
      ),
    ).toBe(true)
    expect(result).toContain("\n  export const meta = 1;\n</script>\n<script>const __hamurHotI = __hamurHotM.enter();")
    expect(result.match(/<script module/g)).toHaveLength(1)
  })

  test("a component without an instance script gets the module script only", () => {
    const result = transform("<p>Static</p>\n")
    expect(result).toMatch(/^<script module>import .*<\/script><p>Static<\/p>\n$/)
    expect(result).not.toContain("enter()")
  })

  test("a source that does not parse is returned as is", () => {
    expect(transform("<script>let count = $state(0)</script>\n{#if}")).toBe(
      "<script>let count = $state(0)</script>\n{#if}",
    )
  })

  test('a <style lang="scss"> block, which Svelte\'s parser cannot read as CSS, does not stop the transform', () => {
    const source = `<script lang="ts">\n  let count = $state(0);\n</script>\n\n<p class="mark">{count}</p>\n\n<style lang="scss">\n  $c: red;\n  .mark { color: $c; }\n</style>\n`
    const result = transform(source)
    expect(result).toContain("let count = $state(__hamurHotI.take(0, (0)));")
    expect(result).toContain(";__hamurHotI.read(() => [count]);")
    expect(result).toContain(`<style lang="scss">\n  $c: red;\n  .mark { color: $c; }\n</style>`)
  })

  test("the transformed source compiles for the client", () => {
    const { code } = compileSvelte(FILE, out, "client", true)
    expect(code).toContain("__hamurHotI.take(0, 0)")
    const name = code.match(/^export default (\w+);$/m)![1]
    expect(hotTail(code).endsWith(`\n__hamurHotM.component(${name});`)).toBe(true)
  })
})

/** Runs the plugin's `.svelte` `onLoad` for `path` the way Bun's bundler would. */
async function load(
  ctx: { target: "client" | "server"; dev: boolean; hmr?: boolean; rootDir: string; svelteAsync?: boolean },
  path: string,
): Promise<string> {
  const loads: Array<{ filter: RegExp; callback: (args: OnLoadArgs) => OnLoadResult | Promise<OnLoadResult> }> = []
  const build = {
    onLoad: (options: { filter: RegExp }, callback: never) => void loads.push({ filter: options.filter, callback }),
    onResolve: () => build,
  } as unknown as PluginBuilder
  sveltePlugin({ ...ctx, hmr: ctx.hmr ?? ctx.dev, buildDir: join(ctx.rootDir, ".hamur") }).setup(build)
  const entry = loads.find(({ filter }) => filter.test(path))!
  return (
    (await entry.callback({
      path,
      namespace: "file",
      loader: "js",
      defer: async () => {},
    } as unknown as OnLoadArgs)) as { contents: string }
  ).contents
}

describe("sveltePlugin", () => {
  test("dev server components match a fresh compile across edits and compiler options", async () => {
    const dir = await mkdtemp(join(await realpath(tmpdir()), "hamur-svelte-reuse-"))
    try {
      const file = join(dir, "page.svelte")
      const cache = new ServerComponents()
      for (const [text, color, svelteAsync] of [
        ["one", "red", false],
        ["two", "red", false],
        ["two", "blue", false],
        ["two", "blue", true],
      ] as const) {
        const ctx = { target: "server" as const, dev: true, rootDir: dir, svelteAsync }
        await writeFile(file, `<p>${text}</p><style>p{color:${color}}</style>`)
        const fresh = await load(ctx, file)
        const shared = { ...ctx, [devComponents]: cache }
        expect(await load(shared, file)).toEqual(fresh)
        expect(await load(shared, file)).toEqual(fresh)
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("hmr false emits neither the hot module calls nor Svelte's hmr wrapper", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-nohmr-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/index.svelte")
      await writeFile(page, `<script>\n  let count = $state(0);\n</script>\n<button>{count}</button>\n`)
      const on = await load({ target: "client", dev: true, hmr: true, rootDir: dir }, page)
      expect(on).toContain("__hamurHot")
      expect(on).toContain("import.meta.hot")
      const off = await load({ target: "client", dev: true, hmr: false, rootDir: dir }, page)
      for (const marker of ["__hamurHot", "import.meta.hot", "hmr.ts"]) expect(off).not.toContain(marker)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("transforms app components only in the dev client build", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-hot-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      await mkdir(join(dir, "node_modules/lib"), { recursive: true })
      const source = `<script>\n  let count = $state(0);\n</script>\n<button>{count}</button>\n`
      await writeFile(join(dir, "app/pages/index.svelte"), source)
      await writeFile(join(dir, "node_modules/lib/Lib.svelte"), source)
      const page = join(dir, "app/pages/index.svelte")
      const dev = await load({ target: "client", dev: true, rootDir: dir }, page)
      expect(dev).toContain(`"app/pages/index.svelte", "count=$state(0)"`)
      expect(dev).toMatch(/\n__hamurHotM\.component\(\w+\);\n\/\/# sourceMappingURL=data:/)
      for (const [ctx, path] of [
        [{ target: "client", dev: false, rootDir: dir }, page],
        [{ target: "server", dev: true, rootDir: dir }, page],
        [{ target: "client", dev: true, rootDir: dir }, join(dir, "node_modules/lib/Lib.svelte")],
      ] as const)
        expect(await load(ctx, path)).not.toContain("__hamurHot")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("esm-env folding", () => {
  const fold = (clause: string, quote = "'") =>
    foldEsmEnv(`import ${clause} from ${quote}esm-env${quote};\nif (DEV) x();`)

  test("rewrites DEV, BROWSER and NODE imports to constants, keeping aliases", () => {
    expect(fold("{ DEV }")).toStartWith("const DEV = false;\n")
    expect(fold("{ BROWSER }")).toStartWith("const BROWSER = true;\n")
    expect(fold("{ BROWSER, DEV }")).toStartWith("const BROWSER = true, DEV = false;\n")
    expect(fold("{ DEV as dev }")).toStartWith("const dev = false;\n")
    expect(fold("{ DEV }", '"')).toStartWith("const DEV = false;\n")
  })

  test("leaves other forms alone", () => {
    for (const clause of ["* as env", "{ DEV, OTHER }", "env"]) {
      const source = `import ${clause} from 'esm-env';`
      expect(foldEsmEnv(source)).toBe(source)
    }
  })

  test("only svelte's own sources are rewritten, in a production client build", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-env-"))
    try {
      const inside = join(dir, "node_modules/svelte/src/internal/client/dev.js")
      const outside = join(dir, "node_modules/other/src/dev.js")
      await mkdir(dirname(inside), { recursive: true })
      await mkdir(dirname(outside), { recursive: true })
      const source = `import { DEV } from 'esm-env';\nexport const d = DEV;\n`
      await writeFile(inside, source)
      await writeFile(outside, source)
      const context = (target: "client" | "server", dev: boolean) => ({
        target,
        dev,
        hmr: dev,
        rootDir: "/app",
        buildDir: "/app/.hamur",
      })
      const run = async (target: "client" | "server", dev: boolean, path: string) => {
        const [entry] = adapter.transforms?.(context(target, dev)) ?? []
        if (!entry || !entry.filter.id.test(path)) return undefined
        return entry.transform(await Bun.file(path).text(), { id: path, loader: "js", target, dev })
      }
      expect(await run("client", false, inside)).toBe(`const DEV = false;\nexport const d = DEV;\n`)
      expect(await run("client", false, outside)).toBeUndefined()
      expect(await run("client", true, inside)).toBeUndefined()
      expect(await run("server", false, inside)).toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("inline source map", () => {
  const SOURCE = `<script>\n  import { onMount } from "svelte";\n  let count = $state(0);\n  onMount(() => {\n    throw new Error("client boom");\n  });\n</script>\n<button>{count}</button>\n`
  const origin = (contents: string, needle: string) => {
    const payload = JSON.parse(
      Buffer.from(
        contents.match(/\/\/# sourceMappingURL=data:application\/json;base64,(\S+)$/)![1]!,
        "base64",
      ).toString(),
    )
    expect(payload.sources).toEqual(["index.svelte"])
    expect(payload.sourcesContent).toEqual([SOURCE])
    const lines = contents.split("\n")
    const line = lines.findIndex((text) => text.includes(needle))
    const entry = new SourceMap(payload).findEntry(line, lines[line]!.indexOf(needle)) as {
      originalSource: string
      originalLine: number
    }
    return `${entry.originalSource}:${entry.originalLine + 1}`
  }

  for (const [target, dev] of [
    ["client", true],
    ["server", true],
    ["client", false],
  ] as const)
    test(`the ${target} ${dev ? "dev " : ""}output maps a throw back to its line in the .svelte file`, async () => {
      const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-map-"))
      try {
        await mkdir(join(dir, "app/pages"), { recursive: true })
        await writeFile(join(dir, "app/pages/index.svelte"), SOURCE)
        const contents = await load({ target, dev, rootDir: dir }, join(dir, "app/pages/index.svelte"))
        expect(origin(contents, 'throw new Error("client boom")')).toBe("index.svelte:5")
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    })

  test("a component with a style keeps the map in line with the import the plugin puts above it", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-map-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const source = `${SOURCE}<style>button { color: red; }</style>\n`
      await writeFile(join(dir, "app/pages/index.svelte"), source)
      const contents = await load({ target: "client", dev: false, rootDir: dir }, join(dir, "app/pages/index.svelte"))
      expect(contents.startsWith("import ")).toBe(true)
      const payload = JSON.parse(Buffer.from(contents.match(/base64,(\S+)$/)![1]!, "base64").toString())
      const lines = contents.split("\n")
      const line = lines.findIndex((text) => text.includes('throw new Error("client boom")'))
      expect(
        (new SourceMap(payload).findEntry(line, lines[line]!.indexOf("throw")) as { originalLine: number })
          .originalLine + 1,
      ).toBe(5)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("hotTail", () => {
  test("appends the record only for a single `export default <Name>;` line", () => {
    expect(hotTail("function A() {}\nexport default A;\n$.delegate([]);")).toBe(
      "function A() {}\nexport default A;\n$.delegate([]);\n__hamurHotM.component(A);",
    )
    expect(hotTail("export { A as default };")).toBe("export { A as default };")
    expect(hotTail("export default A;\nexport default B;")).toBe("export default A;\nexport default B;")
  })
})

const changed = (behaviour: string) => `Svelte HMR output changed: ${behaviour}; state handover falls back`
const flat = (code: string) => code.replace(/\s+/g, " ")
/** The installed runtime the compiled client output imports: `svelte/internal/client` and `svelte`'s browser entry. */
const SVELTE_DIR = dirname(Bun.resolveSync("svelte/package.json", import.meta.dir))
const runtimeSource = (path: string) => flat(readFileSync(join(SVELTE_DIR, path), "utf8"))
const COUNTER = `<script>\n  import { onDestroy } from "svelte";\n  let count = $state(0);\n  onDestroy(() => {});\n</script>\n<button>{count}</button>\n`

describe(`Svelte HMR output canaries, svelte ${JSON.parse(readFileSync(join(SVELTE_DIR, "package.json"), "utf8")).version}`, () => {
  const { code } = compileSvelte("/app/app/components/Counter.svelte", transform(COUNTER), "client", true)
  const name = code.match(/^export default (\w+);$/m)?.[1] ?? ""

  test("the hmr wrapper destroys the old instance right before it creates the new one", () => {
    const behaviour = changed("the hmr wrapper no longer destroys the old instance right before it creates the new one")
    expect(flat(code), behaviour).toContain(`${name} = $.hmr(${name});`)
    expect(readFileSync(join(SVELTE_DIR, "src/internal/client/index.js"), "utf8"), behaviour).toContain(
      `export { hmr } from './dev/hmr.js';`,
    )
    expect(runtimeSource("src/internal/client/dev/hmr.js"), behaviour).toMatch(
      /block\(\(\) => \{ if \(component === \(component = get\(current\)\)\) \{ return; \} if \(effect\) \{ (?:\/\/[^\n]*?)?[^{}]*destroy_effect\(effect\); \} effect = branch\(\(\) => \{/,
    )
  })

  test("after an update the first version's wrapper renders the newest function", () => {
    const behaviour = changed("the first version's wrapper no longer renders the newest function after update")
    expect(flat(code), behaviour).toContain(
      `import.meta.hot.accept((module) => { ${name}[$.HMR].update(module.default); });`,
    )
    const hmr = runtimeSource("src/internal/client/dev/hmr.js")
    expect(hmr, behaviour).toContain("const current = source(fn);")
    expect(hmr, behaviour).toContain("set(wrapper[HMR].current, incoming[HMR].fn);")
    expect(hmr, behaviour).toContain("incoming[HMR].current = wrapper[HMR].current;")
  })

  test("a compiled client component ends with one `export default <Name>;` line", () => {
    for (const source of [
      PAGE,
      COUNTER,
      "<p>Static</p>",
      `<script module>export const x = 1;</script><script>let n = $state(0);</script><p>{n}</p>`,
    ]) {
      const compiled = compileSvelte(FILE, transform(source), "client", true).code
      expect(
        compiled.match(/^export default (\w+);$/gm)?.length ?? 0,
        changed("a client component no longer ends with one `export default <Name>;` line"),
      ).toBe(1)
    }
  })

  test("onDestroy is an onMount teardown", () => {
    const behaviour = changed("onDestroy is no longer an onMount teardown")
    expect(code, behaviour).toContain(`import { onDestroy } from "svelte";`)
    const browser = JSON.parse(readFileSync(join(SVELTE_DIR, "package.json"), "utf8")).exports["."].browser as string
    expect(runtimeSource(browser), behaviour).toMatch(
      /export function onDestroy\(fn\) \{ if \(component_context === null\) \{ e\.lifecycle_outside_component\('onDestroy'\); \} onMount\(\(\) => \(\) => untrack\(fn\)\); \}/,
    )
  })
})

describe("compile errors", () => {
  const LOGIN = `<script lang="ts">import { $fetch } from "hamur/app";</script>`
  const thrown = (run: () => unknown) => {
    try {
      run()
    } catch (error) {
      return error as Error & { code?: string }
    }
    throw new Error("expected a throw")
  }
  const expectLocated = (error: Error & { code?: string }) => {
    const [, column] = error.message.match(/^app\/pages\/login\.svelte:1:(\d+): /) ?? []
    expect(Number(column)).toBeGreaterThan(0)
    expect(error.message).toContain("The $ prefix is reserved")
    expect(error.message).toContain(`  1 | ${LOGIN}\n    | ${" ".repeat(Number(column) - 1)}^`)
    expect(error.code).toBe("dollar_prefix_invalid")
  }

  test("a component error names the file relative to the root, its line and column, the source line and a caret", () => {
    const error = thrown(() => compileSvelte("/app/app/pages/login.svelte", LOGIN, "client", false, "/app"))
    expectLocated(error)
    expect(error.message).toStartWith("app/pages/login.svelte:1:28: ")
  })

  test("importing $fetch under another name compiles", () => {
    expect(
      compileSvelte(
        "/app/app/pages/login.svelte",
        `<script lang="ts">import { $fetch as api } from "hamur/app";</script>`,
        "client",
        false,
        "/app",
      ).code,
    ).toContain("api")
  })

  test("the dev client build locates the error in the file as written, before the hot transform", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-error-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      await writeFile(join(dir, "app/pages/login.svelte"), LOGIN)
      for (const ctx of [
        { target: "client", dev: true, rootDir: dir },
        { target: "server", dev: false, rootDir: dir },
      ] as const)
        expectLocated(
          await load(ctx, join(dir, "app/pages/login.svelte")).then(
            () => {
              throw new Error("expected a throw")
            },
            (error: Error) => error,
          ),
        )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("hamur build prints the location in its client build failure", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-build-error-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      await writeFile(
        join(dir, "hamur.config.ts"),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "svelte" }));\n`,
      )
      await writeFile(join(dir, "app/pages/index.svelte"), `<h1>Home</h1>\n`)
      await writeFile(
        join(dir, "app/pages/login.svelte"),
        `<script lang="ts">\n  import { $fetch } from "hamur/app";\n</script>\n\n<h1>Login</h1>\n`,
      )
      await linkPackages(dir)
      const cli = join(import.meta.dir, "../../hamur/bin/hamur.ts")
      const run = Bun.spawnSync([process.execPath, cli, "build", dir], {
        env: cliEnv(),
        cwd: dir,
        stdout: "pipe",
        stderr: "pipe",
      })
      const output = `${run.stdout.toString()}${run.stderr.toString()}`
      expect(run.exitCode).not.toBe(0)
      const block = output.slice(output.indexOf("The client build failed:"))
      expect(output).toContain("The client build failed:")
      expect(block).toContain(`app/pages/login.svelte:2:12: The $ prefix is reserved`)
      expect(block).toContain(`  2 |   import { $fetch } from "hamur/app";\n    |            ^`)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }, 60_000)
})

describe("experimental.svelteAsync", () => {
  const ASYNC = `<script>const getN = async () => 1;</script>\n<p>{await getN()}</p>\n`
  const PAGE_FILE = "/app/app/pages/async.svelte"
  const message = (run: () => unknown) => {
    try {
      run()
    } catch (error) {
      return (error as Error).message
    }
    throw new Error("expected a throw")
  }

  test("a component using await fails without the key, with Svelte's error followed by the hint", () => {
    for (const target of ["client", "server"] as const) {
      const text = message(() => compileSvelte(PAGE_FILE, ASYNC, target, false, "/app"))
      expect(text).toContain("Cannot use `await`")
      expect(text.endsWith("\nSvelte async SSR is experimental: set experimental.svelteAsync: true")).toBe(true)
    }
  })

  test("another compile error carries no hint", () => {
    expect(
      message(() => compileSvelte(PAGE_FILE, `<script>let $x = 1;</script>`, "client", false, "/app")),
    ).not.toContain("svelteAsync")
  })

  test("the key compiles both targets, and a .svelte.ts module", () => {
    for (const target of ["client", "server"] as const)
      expect(compileSvelte(PAGE_FILE, ASYNC, target, false, "/app", true).code).toContain("getN")
    expect(
      compileSvelteModule(
        "/app/app/state.svelte.ts",
        "const n = $derived(await Promise.resolve(1));\nexport const read = () => n;",
        "server",
        "/app",
        true,
      ),
    ).toContain("await")
    expect(
      message(() =>
        compileSvelteModule(
          "/app/app/state.svelte.ts",
          "const n = $derived(await Promise.resolve(1));\nexport const read = () => n;",
          "server",
          "/app",
        ),
      ),
    ).toContain("experimental.svelteAsync")
  })

  test("the plugin compiles Await.svelte from AwaitAsync.svelte only under the key", async () => {
    const dir = join(import.meta.dir)
    const awaitFile = join(dir, "Await.svelte")
    const plain = await load({ target: "server", dev: false, rootDir: dir }, awaitFile)
    const keyed = await load({ target: "server", dev: false, rootDir: dir, svelteAsync: true }, awaitFile)
    expect(plain).not.toContain("boundary")
    expect(keyed).toContain("boundary")
  })
})

describe("dropDevOnlyMarkup", () => {
  const page = (inner: string) =>
    `<script lang="ts">\n  import { DevOnly as Dev } from "@hamur/adapter-svelte";\n</script>\n\n<Dev>\n${inner}\n</Dev>\n`

  test("keeps the fallback snippet and removes every other child, with the line count unchanged", () => {
    const source = page(
      `  {#snippet fallback()}<p>dev-fallback</p>{/snippet}\n  <p>DEVONLY_MARKER_C610</p>\n  {#if x}<b>more</b>{/if}`,
    )
    const out = dropDevOnlyMarkup(source)
    expect(out).toContain("dev-fallback")
    expect(out).not.toContain("DEVONLY_MARKER_C610")
    expect(out).not.toContain("more")
    expect(out.split("\n")).toHaveLength(source.split("\n").length)
    expect(() => compileSvelte("/app/page.svelte", out, "server")).not.toThrow()
  })

  test("leaves a component of the same name that this adapter did not export, and a file without the import", () => {
    const other = `<script>\n  import DevOnly from "./DevOnly.svelte";\n</script>\n<DevOnly><p>x</p></DevOnly>\n`
    expect(dropDevOnlyMarkup(other)).toBe(other)
    expect(dropDevOnlyMarkup("<p>x</p>")).toBe("<p>x</p>")
  })
})

describe("titleToHead", () => {
  const load = 'import Hamur__Title from "/title.svelte";'

  test("a title in svelte:head becomes HeadTitle, on the lines it was on", () => {
    const page = (title: string, script = "") =>
      `<script lang="ts">${script}\n  let n = 1;\n</script>\n<svelte:head>\n  {#if n}${title}{/if}\n</svelte:head>\n<svg><title>icon</title></svg>\n`
    for (const [title, attribute] of [
      ['<title>A &amp; "b"\n {n}</title>', 'title="A &amp; &quot;b&quot;\n {n}"'],
      ['<title>{n ? "a" : "b"}</title>', 'title={n ? "a" : "b"}'],
      ["<title>{n} of {n}</title>", 'title="{n} of {n}"'],
    ] as const) {
      const out = titleToHead(page(title), "/title.svelte")
      expect(out).toBe(page(`<Hamur__Title ${attribute} />`, load))
      for (const target of ["client", "server"] as const)
        expect(() => compileSvelte("/app/page.svelte", out, target)).not.toThrow()
    }
  })

  test("a file with no script gets one, and a file with no such title stays as it is", () => {
    expect(titleToHead("<svelte:head><title>A</title></svelte:head>", "/title.svelte")).toBe(
      `<script>${load}</script><svelte:head><Hamur__Title title="A" /></svelte:head>`,
    )
    const icon = '<svelte:head><meta name="a" /></svelte:head><svg><title>icon</title></svg>'
    expect(titleToHead(icon)).toBe(icon)
  })
})

describe("<style lang>", () => {
  const FILE = "/app/app/pages/styles.svelte"
  const expand = async ({ code }: { lang: string; code: string; file: string }) => ({
    code: code.replace("$c", "teal").replace(/\{ /g, "{\n  ").replace(/; \}/g, ";\n}"),
    dependencies: [],
  })
  const STYLED = `<style lang="scss">\n  .a { color: $c; }\n  .b { color: $c; }\n</style>\n\n<script lang="ts">\n  import { $fetch } from "hamur/app";\n</script>\n\n<p class="a b">x</p>\n`

  test("the block goes through preprocessStyle and Svelte scopes the rule it returns", async () => {
    const seen: string[] = []
    const pre = await preprocessStyles(
      `<style lang="scss">\n  .a { color: $c; }\n</style>\n<p class="a">x</p>\n`,
      FILE,
      async (input) => (seen.push(`${input.lang} ${input.file}`), expand(input)),
    )
    expect(seen).toEqual([`scss ${FILE}`])
    const css = compileSvelte(FILE, pre!.code, "client", false, "/app", false, pre).css
    expect(css).toMatch(/\.a\.svelte-\w+ \{\s*color: teal;/)
  })

  test("a component without a preprocessed lang is left alone", async () => {
    expect(
      await preprocessStyles(`<style lang="postcss">.a { color: red }</style>\n<style>.b {}</style>\n`, FILE, expand),
    ).toBeUndefined()
  })

  test("a script error after the block names the line of the file as written", async () => {
    const pre = await preprocessStyles(STYLED, FILE, expand)
    expect(pre!.code.split("\n").length).toBeGreaterThan(STYLED.split("\n").length)
    let message = ""
    try {
      compileSvelte(FILE, pre!.code, "client", false, "/app", false, pre)
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toStartWith("app/pages/styles.svelte:7:12: ")
    expect(message).toContain(`  7 |   import { $fetch } from "hamur/app";`)
  })

  test("without preprocessStyle the error names the compiler and the module to add", async () => {
    await expect(preprocessStyles(STYLED, FILE, undefined)).rejects.toThrow(
      '<style lang="scss"> needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts',
    )
  })

  test("with styleMarks the server module imports the block by its style id, which loads a mark; alone, the id compiles the block", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-marks-"))
    try {
      const page = join(dir, "styles.svelte")
      const bare = join(dir, "bare.svelte")
      await writeFile(page, `<p class="a">x</p>\n<style>\n  .a { color: teal; }\n</style>\n`)
      await writeFile(bare, `<p>x</p>\n`)
      const plugin = (context: { target: "client" | "server"; styleMarks?: true }) => {
        const loads: Array<{
          namespace?: string
          filter: RegExp
          callback: (args: OnLoadArgs) => OnLoadResult | Promise<OnLoadResult>
        }> = []
        const build = {
          onLoad: (options: { filter: RegExp; namespace?: string }, callback: never) =>
            void loads.push({ ...options, callback }),
          onResolve: () => build,
        } as unknown as PluginBuilder
        sveltePlugin({ ...context, dev: false, hmr: false, rootDir: dir, buildDir: join(dir, ".hamur") }).setup(build)
        return async (path: string, namespace: string) => {
          const load = loads.find((entry) => entry.namespace === namespace && entry.filter.test(path))!
          return ((await load.callback({ path, namespace } as OnLoadArgs)) as { contents: string }).contents
        }
      }
      const id = `hamur-svelte-style:${page}.css`
      const marks = plugin({ target: "server", styleMarks: true })
      expect(await marks(page, "file")).toStartWith(`import ${JSON.stringify(id)};`)
      expect(await marks(bare, "file")).not.toContain("hamur-svelte-style:")
      expect(await marks(`${page}.css`, "hamur-svelte-style")).toBe(styleMark(id))
      expect(await plugin({ target: "server" })(page, "file")).not.toContain("hamur-svelte-style:")
      expect(await plugin({ target: "client" })(`${page}.css`, "hamur-svelte-style")).toContain("color: teal")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("in dev every load of the style module compiles the block again, so a changed partial shows", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-style-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/styles.svelte")
      await writeFile(page, `<style lang="scss">\n  .a { color: $c; }\n</style>\n<p class="a">x</p>\n`)
      let color = "teal"
      const loads: Array<{
        namespace?: string
        filter: RegExp
        callback: (args: OnLoadArgs) => OnLoadResult | Promise<OnLoadResult>
      }> = []
      const build = {
        onLoad: (options: { filter: RegExp; namespace?: string }, callback: never) =>
          void loads.push({ ...options, callback }),
        onResolve: () => build,
      } as unknown as PluginBuilder
      sveltePlugin({
        target: "client",
        dev: true,
        hmr: true,
        rootDir: dir,
        buildDir: join(dir, ".hamur"),
        preprocessStyle: async ({ code }) => ({ code: code.replace("$c", color), dependencies: [] }),
      }).setup(build)
      const component = loads.find(({ filter, namespace }) => namespace === "file" && filter.test(page))!
      const contents = (
        (await component.callback({ path: page, namespace: "file" } as OnLoadArgs)) as { contents: string }
      ).contents
      const style = `${page}.css`
      expect(contents).toContain(JSON.stringify(`hamur-svelte-style:${style}`))
      const sheet = loads.find(({ namespace }) => namespace === "hamur-svelte-style")!
      const read = async () =>
        ((await sheet.callback({ path: style, namespace: "hamur-svelte-style" } as OnLoadArgs)) as { contents: string })
          .contents
      expect(await read()).toContain("color: teal")
      color = "navy"
      expect(await read()).toContain("color: navy")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  describe("the component's own <style> block in dev", () => {
    async function dev(): Promise<{
      page: string
      load: () => Promise<string>
      sheet: () => Promise<string>
      done: () => Promise<void>
    }> {
      const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-own-"))
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/own.svelte")
      const loads: Array<{
        namespace?: string
        filter: RegExp
        callback: (args: OnLoadArgs) => OnLoadResult | Promise<OnLoadResult>
      }> = []
      const build = {
        onLoad: (options: { filter: RegExp; namespace?: string }, callback: never) =>
          void loads.push({ ...options, callback }),
        onResolve: () => build,
      } as unknown as PluginBuilder
      sveltePlugin({ target: "client", dev: true, hmr: true, rootDir: dir, buildDir: join(dir, ".hamur") }).setup(build)
      const component = loads.find(({ filter, namespace }) => namespace === "file" && filter.test(page))!
      const sheet = loads.find(({ namespace }) => namespace === "hamur-svelte-style")!
      return {
        page,
        load: async () =>
          ((await component.callback({ path: page, namespace: "file" } as OnLoadArgs)) as { contents: string })
            .contents,
        sheet: async () =>
          (
            (await sheet.callback({ path: `${page}.css`, namespace: "hamur-svelte-style" } as OnLoadArgs)) as {
              contents: string
            }
          ).contents,
        done: () => rm(dir, { recursive: true, force: true }),
      }
    }

    test("an edit of a rule in the block shows on the next load of the style module, scoped or :global()", async () => {
      const own = await dev()
      try {
        const source = (scoped: string, global: string) =>
          `<script>let n = $state(0);</script>\n<p class="a">{n}</p>\n<style>\n  .a { color: ${scoped}; }\n  :global(.g) { color: ${global}; }\n</style>\n`
        await writeFile(own.page, source("red", "red"))
        await own.load()
        expect(await own.sheet()).toContain("color: red")
        await writeFile(own.page, source("blue", "red"))
        const scoped = await own.sheet()
        expect(scoped).toMatch(/\.a[^{]*\{\s*color: blue/)
        expect(scoped).toMatch(/\.g\s*\{\s*color: red/)
        await writeFile(own.page, source("blue", "green"))
        expect(await own.sheet()).toMatch(/\.g\s*\{\s*color: green/)
      } finally {
        await own.done()
      }
    })

    test("the module bakes whether it imports a style, so the document loads again when that changes", async () => {
      const own = await dev()
      try {
        await writeFile(own.page, `<p class="a">x</p>\n`)
        const bare = await own.load()
        expect(bare).toContain(styleGuard(false))
        expect(bare).not.toContain("hamur-svelte-style:")
        await writeFile(own.page, `<p class="a">x</p>\n<style>.a { color: red; }</style>\n`)
        const styled = await own.load()
        expect(styled).toContain(styleGuard(true))
        expect(styled).toStartWith(`import ${JSON.stringify(`hamur-svelte-style:${own.page}.css`)};`)
        expect(styled.split("\n")[0]).toContain(styleGuard(true))
      } finally {
        await own.done()
      }
    })

    test("styleGuard reloads once the flag changes and not on the first run or on a rerun", () => {
      const run = (guard: string, data: Record<string, unknown>) => {
        let reloads = 0
        new Function("import_meta_hot", "location", guard.replaceAll("import.meta.hot", "import_meta_hot"))(
          { data },
          { reload: () => reloads++ },
        )
        return reloads
      }
      const data: Record<string, unknown> = {}
      expect(run(styleGuard(false), data)).toBe(0)
      expect(run(styleGuard(false), data)).toBe(0)
      expect(run(styleGuard(true), data)).toBe(1)
      expect(run(styleGuard(true), data)).toBe(0)
    })
  })
})

describe("locateRootElement (the source locator)", () => {
  const FILE_NAME = "app/pages/index.svelte"

  test("the single root element gets its file, line and column; the insertion stays on its line", () => {
    const source = `<script lang="ts">\n  let a = 1;\n</script>\n\n<main>\n  <h1>{a}</h1>\n</main>\n`
    expect(locateRootElement(source, FILE_NAME)).toBe(
      source.replace("<main>", `<main data-hamur-src="${FILE_NAME}:5:1">`),
    )
  })

  test("a scss style block does not stop the markup being located", () => {
    const source = `<p>hi</p>\n<style lang="scss">\n  $c: red;\n  p { color: $c; }\n</style>\n`
    expect(locateRootElement(source, FILE_NAME)).toContain(`<p data-hamur-src="${FILE_NAME}:1:1">`)
  })

  test("two roots, a component root and a source that does not parse are left alone", () => {
    for (const source of [
      `<h1>a</h1>\n<p>b</p>\n`,
      `<script>\n  import Child from "./Child.svelte";\n</script>\n<Child />\n`,
      `<main>\n`,
    ])
      expect(locateRootElement(source, FILE_NAME)).toBe(source)
  })

  test("the plugin locates it in dev on the server and the client, and a build does not", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-svelte-locator-"))
    try {
      await mkdir(join(dir, "app/pages"), { recursive: true })
      const page = join(dir, "app/pages/index.svelte")
      await writeFile(page, `<script>\n  let count = $state(0);\n</script>\n<button>{count}</button>\n`)
      for (const target of ["client", "server"] as const) {
        const dev = await load({ target, dev: true, rootDir: dir }, page)
        expect(dev).toContain("data-hamur-src")
        expect(dev).toContain(`${FILE_NAME}:4:1`)
        expect(await load({ target, dev: false, rootDir: dir }, page)).not.toContain("data-hamur-src")
      }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe("dev: true", () => {
  const SOURCE = `<script>let n = $state(0);</script>\n<button onclick={() => n++}>{n}</button>\n`
  const FILE = "/app/app/components/Counter.svelte"

  test("a dev compile carries the development checks and a build does not", () => {
    for (const target of ["client", "server"] as const) {
      expect(compileSvelte(FILE, SOURCE, target, false, "/app", false, undefined, true).code).toContain("FILENAME")
      expect(compileSvelte(FILE, SOURCE, target).code).not.toContain("FILENAME")
    }
  })

  test("a module compiled in dev tags its state", () => {
    const module = `let count = $state({ n: 0 });\nexport const inc = () => count.n++;\n`
    expect(compileSvelteModule("/app/app/state.svelte.js", module, "client", "/app", false, true)).toContain(
      "tag_proxy",
    )
    expect(compileSvelteModule("/app/app/state.svelte.js", module, "client", "/app")).not.toContain("tag_proxy")
  })
})
