import { afterAll, describe, expect, test } from "bun:test"
import { Glob } from "bun"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { foldEsmEnv } from "../packages/adapter-svelte/src/plugin.ts"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { addDevtoolsApp, addDevtoolsTab, defineModule, extendDevtoolsRpc } from "../packages/hamur/src/kit/index.ts"
import { CLIENT_ENTRY_INPUT } from "../packages/hamur/src/build/manifest.ts"
import { linkPackages, serveOutput } from "./utils/app.ts"
import { posix } from "./utils/paths.ts"
import devtools from "../packages/devtools/src/index.ts"
import { readRows } from "../scripts/check-diagnostics.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const FIXTURES = join(import.meta.dir, "fixtures")
const STORE = join(import.meta.dir, "../node_modules/.bun")

const ENV_READ = "globalThis.process?.env?.NODE_ENV"
const CAUSES = readRows(join(import.meta.dir, "..")).rows.flatMap(({ code, cause }) => (cause ? [{ code, cause }] : []))
const MARKERS: Record<string, Array<{ marker: string; glob: string }>> = {
  react: [
    { marker: 'unique "key" prop', glob: "react-dom@*/node_modules/react-dom/cjs/react-dom-client.development.js" },
  ],
  vue: [
    {
      marker: "[Vue warn]: ",
      glob: "@vue+runtime-core@*/node_modules/@vue/runtime-core/dist/runtime-core.esm-bundler.js",
    },
  ],
  preact: [
    {
      marker: "Undefined component passed to createElement()",
      glob: "preact@*/node_modules/preact/debug/src/debug.js",
    },
  ],
  svelte: [
    { marker: "%c[svelte]", glob: "svelte@*/node_modules/svelte/src/internal/client/warnings.js" },
    { marker: ENV_READ, glob: "esm-env@*/node_modules/esm-env/dev-fallback.js" },
  ],
  solid: [
    {
      marker: "createComponent: expected a component function",
      glob: "solid-js@*/node_modules/solid-js/dist/solid.dev.js",
    },
  ],
  html: [{ marker: ENV_READ, glob: "esm-env@*/node_modules/esm-env/dev-fallback.js" }],
}

describe("a production client holds no development code", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  for (const [library, markers] of Object.entries(MARKERS)) {
    test(
      library,
      async () => {
        for (const { marker, glob } of markers) {
          const [file] = [...new Glob(glob).scanSync({ cwd: STORE, absolute: true })]
          expect(file, glob).toBeDefined()
          expect(await Bun.file(file!).text(), `${marker} in ${file}`).toContain(marker)
        }

        const root = await mkdtemp(join(tmpdir(), `hamur-markers-${library}-`))
        roots.push(root)
        await cp(join(FIXTURES, `conformance-${library}`), root, {
          recursive: true,
          filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
        })
        await writeFile(
          join(root, "app/plugins/dev-channel.client.ts"),
          `import { definePlugin, onDevEvent, sendDevEvent } from "hamur/app";\nexport default definePlugin(() => {\n  onDevEvent("probe:ping", () => sendDevEvent("probe:pong", 1));\n});\n`,
        )
        await linkPackages(root)
        const hamur = await createContext({ rootDir: root, dev: false })
        await build(hamur)
        await hamur.hooks.callHook("close")

        const dir = join(root, ".output/public/_hamur")
        const files = (await readdir(dir)).filter((file) => file.endsWith(".js"))
        expect(files.length).toBeGreaterThan(0)
        const entryFile = (
          JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as { entry: string }
        ).entry
          .split("/")
          .at(-1)!
        let entrySize = 0
        for (const file of files) {
          const text = await readFile(join(dir, file), "utf8")
          if (file === entryFile) entrySize = Buffer.byteLength(text)
          for (const { marker } of markers) expect(text.includes(marker), `${marker} in ${file}`).toBe(false)
          expect(text.includes("import.meta.hot"), `import.meta.hot in ${file}`).toBe(false)
          expect(text.includes("process.env.NODE_ENV"), `process.env.NODE_ENV in ${file}`).toBe(false)
          for (const hook of ["__VUE_DEVTOOLS_GLOBAL_HOOK__", "preact/debug"])
            expect(text.includes(hook), `${hook} in ${file}`).toBe(false)
          for (const dev of ["hamur-request-id", "/_hamur/logs", "__hamurDevChannel"])
            expect(text.includes(dev), `${dev} in ${file}`).toBe(false)
        }
        console.log(`${library} entry ${entrySize} B raw`)
      },
      120_000,
    )
  }
})

test("K21 · a production angular client holds none of Angular's HMR initializer", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-markers-angular-"))
  try {
    await cp(join(FIXTURES, "angular-hmr"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false })
    await build(hamur)
    await hamur.hooks.callHook("close")
    const dir = join(root, ".output/public/_hamur")
    const files = (await readdir(dir)).filter((file) => file.endsWith(".js"))
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = await readFile(join(dir, file), "utf8")
      for (const marker of ["angular:component-update", "_HmrLoad", "ɵhamurNgOn", "import.meta.hot"])
        expect(text.includes(marker), `${marker} in ${file}`).toBe(false)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 180_000)

test("build:client:config sees the production conditions and can change them", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-markers-conditions-"))
  try {
    await mkdir(join(root, "app/pages"), { recursive: true })
    await writeFile(
      join(root, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", hooks: { "build:client:config": (c: any) => { (globalThis as any).__seenConditions = c.conditions; c.conditions = ["browser"]; } } }));\n`,
    )
    await writeFile(join(root, "app/pages/index.ts"), `export default () => "x";\n`)
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false })
    await build(hamur)
    await hamur.hooks.callHook("close")
    expect((globalThis as any).__seenConditions).toEqual(["browser", "production"])
  } finally {
    delete (globalThis as any).__seenConditions
    await rm(root, { recursive: true, force: true })
  }
}, 120_000)

describe("svelte folds esm-env", () => {
  const ENTRY = `import { mount, hydrate, getContext, onDestroy, onMount, untrack } from "svelte";
import { createSubscriber } from "svelte/reactivity";

export { mount, hydrate, getContext, onDestroy, onMount, untrack, createSubscriber };
export * as internal from "svelte/internal/client";
`
  const SVELTE_SOURCE = /[\\/]node_modules[\\/]svelte[\\/]src[\\/].*\.js$/

  async function bundle(root: string, options: Pick<Bun.BuildConfig, "conditions" | "plugins">): Promise<number> {
    const result = await Bun.build({
      entrypoints: [join(root, "entry.js")],
      root,
      target: "browser",
      format: "esm",
      minify: true,
      ...options,
    })
    expect(result.success, result.logs.join("\n")).toBe(true)
    return (await result.outputs[0]!.text()).length
  }

  test("folding esm-env makes svelte's client runtime at least 8,000 B smaller than the development condition without the fold", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-markers-svelte-fold-"))
    try {
      await writeFile(join(root, "entry.js"), ENTRY)
      await symlink(join(import.meta.dir, "../packages/adapter-svelte/node_modules"), join(root, "node_modules"))
      const fold: Bun.BunPlugin = {
        name: "fold-esm-env",
        setup: (build) => {
          build.onLoad({ filter: SVELTE_SOURCE, namespace: "file" }, async ({ path }) => ({
            contents: foldEsmEnv(await Bun.file(path).text()),
            loader: "js",
          }))
        },
      }
      const folded = await bundle(root, { conditions: ["browser", "production"], plugins: [fold] })
      const unfolded = await bundle(root, { conditions: ["browser", "development"] })
      console.log(`svelte client runtime ${folded} B raw folded, ${unfolded} B raw unfolded (development condition)`)
      expect(unfolded - folded).toBeGreaterThanOrEqual(8_000)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 120_000)
})

const LIBRARIES = ["react", "preact", "solid", "vue", "svelte", "html"]
const DEV_ONLY_FILES = [
  "adapter/dev.ts",
  "adapter/devtools-hook.ts",
  "adapter/timing.ts",
  "adapter/hydration.ts",
  "adapter/indicator.ts",
  "runtime/overlay.ts",
  "adapter/dev-warnings.ts",
  "shared/dev-warnings.ts",
  "runtime/dev-console.ts",
  "shared/sourcemap.ts",
]
const DEV_ONLY_MARKERS = [
  "hamur-box",
  "__hamur_overlay",
  "__hamurOverlayHook",
  "The page hook has no app yet",
  "app:ssrLogs",
  "log lines for",
  "__hamur_hydration",
  "hydration mismatch in",
  "hamur-indicator",
  "is still running after",
  "rendered no Outlet",
  "__hamur_notice",
  "server.hamur.dev",
  "More than one adapter is installed",
]
/** Each adapter's dev hydration module, which only the dev transform imports. */
const ADAPTER_DEV_FILES = ["src/runtime/hydration-dev.ts"]
/** Nothing of the devtools is in a production client or server file, with `@hamur/devtools` in `modules`. */
const DEVTOOLS_MARKERS = [
  "__hamur_devtools",
  "hamur-devtools",
  "hamur:devtools",
  "devtools:authz",
  "hamur-dev-token",
  "data-hamur-src",
  "hamur:plugin:",
  "hamur:hook:",
  "hamur:middleware:",
  "hamur:read:",
  "hamur:navigation",
]
const DEVTOOLS_PATHS = [
  "/_hamur/devtools/",
  "/_hamur/devtools/api/tabs",
  "/_hamur/devtools/api/storage/mounts",
  "/_hamur/devtools/api/storage/item?mount=data&key=a",
  "/_hamur/devtools/api/assets",
  "/_hamur/devtools/api/spans?trace=0af7651916cd43dd8448eb211c80319c",
  "/_hamur/devtools/api/hooks",
  "/_hamur/devtools/api/tasks/runs",
  "/_hamur/devtools/api/authz/policies",
  "/_hamur/devtools/api/authz/decisions",
  "/_hamur/devtools/api/rpc/c855:ping",
  "/_hamur/routes",
  "/_hamur/inspect",
  "/_hamur/inspect?file=app/pages/index.ts&target=client",
]
/** The dev MCP endpoint's path and a tool name. */
const DEV_MCP_MARKERS = ["/_hamur/dev/mcp", "get_errors"]
/** A module's tab view, app entry and RPC function, each holding a marker a build must not carry. */
const VIEW_MARKER = "c855-devtools-view-marker"
const VIEW_SOURCE = `import { defineDevtoolsApp } from "hamur/app";\nexport default defineDevtoolsApp({ init(canvas) { canvas.textContent = "${VIEW_MARKER}"; } });\n`
const devtoolsUser = defineModule({
  meta: { name: "c855" },
  setup() {
    addDevtoolsTab({ name: "c855", title: "Probe", icon: "C", view: { type: "module", entry: "./devtools/view.ts" } })
    addDevtoolsApp({ name: "c855", title: "Probe", icon: "C", entry: "./devtools/view.ts" })
    extendDevtoolsRpc("c855:ping", () => VIEW_MARKER)
  },
})

const causesIn = (text: string, file: string) =>
  CAUSES.filter(({ cause }) => text.includes(cause)).map(({ code }) => `the cause of ${code} in ${file}`)

describe("dev-only code and the devtools are absent from production clients and servers", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  for (const library of LIBRARIES) {
    test(
      library,
      async () => {
        const root = await mkdtemp(join(tmpdir(), `hamur-markers-${library}-`))
        roots.push(root)
        await cp(join(FIXTURES, `conformance-${library}`), root, {
          recursive: true,
          filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
        })
        await linkPackages(root)
        await mkdir(join(root, "devtools"), { recursive: true })
        await writeFile(join(root, "devtools/view.ts"), VIEW_SOURCE)

        const hamur = await createContext({
          rootDir: root,
          dev: false,
          overrides: { use: [devtools(), devtoolsUser()] },
        })
        const outputs = await build(hamur)
        await hamur.hooks.callHook("close")

        const inputs = Object.keys(outputs.client.metafile!.inputs)
        expect(inputs.filter((input) => input.includes("devtools/src/") || input.endsWith("devtools/view.ts"))).toEqual(
          [],
        )
        expect(inputs.length).toBeGreaterThan(0)
        for (const file of DEV_ONLY_FILES) {
          const reached = inputs.filter((input) => input.endsWith(`hamur/src/${file}`))
          expect({ file, reached }).toEqual({ file, reached: [] })
        }
        for (const file of ADAPTER_DEV_FILES) {
          const reached = inputs.filter((input) => input.endsWith(`adapter-${library}/${file}`))
          expect({ file, reached }).toEqual({ file, reached: [] })
        }

        const dir = join(root, ".output/public/_hamur")
        const scripts = (await readdir(dir)).filter((name) => name.endsWith(".js"))
        expect(scripts.length).toBeGreaterThan(0)
        for (const name of scripts) {
          const text = await readFile(join(dir, name), "utf8")
          for (const marker of [...DEV_ONLY_MARKERS, ...DEVTOOLS_MARKERS, ...DEV_MCP_MARKERS, VIEW_MARKER])
            expect({ name, marker, found: text.includes(marker) }).toEqual({ name, marker, found: false })
          expect(causesIn(text, name)).toEqual([])
        }
        const serverFiles = [
          ...new Glob("**/*.{js,mjs,cjs}").scanSync({ cwd: join(root, ".output"), absolute: true }),
        ].filter((file) => !posix(file).includes("/public/"))
        expect(serverFiles.length).toBeGreaterThan(0)
        for (const file of serverFiles) {
          const text = await readFile(file, "utf8")
          for (const marker of [...DEVTOOLS_MARKERS, ...DEV_MCP_MARKERS, VIEW_MARKER])
            expect({ file, marker, found: text.includes(marker) }).toEqual({ file, marker, found: false })
          expect(causesIn(text, file)).toEqual([])
        }
        const server = await serveOutput(root, "bun")
        try {
          for (const path of DEVTOOLS_PATHS) {
            const response = await fetch(`${server.origin}${path}`)
            await response.body?.cancel()
            expect({ path, status: response.status }).toEqual({ path, status: 404 })
          }
          const mcp = await fetch(`${server.origin}/_hamur/dev/mcp`, {
            method: "POST",
            headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
          })
          await mcp.body?.cancel()
          expect(mcp.status).toBe(404)
          const editor = await fetch(`${server.origin}/_hamur/open-in-editor`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ file: "package.json", line: 1 }),
          })
          await editor.body?.cancel()
          expect(editor.status).toBe(404)
          const explain = await fetch(`${server.origin}/_hamur/devtools/api/authz/explain`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ principal: 'User::"7"', action: "view", resource: 'Document::"42"' }),
          })
          await explain.body?.cancel()
          expect(explain.status).toBe(404)
          const form = new FormData()
          form.append("file", new File(["x"], "c865.txt"))
          const upload = await fetch(`${server.origin}/_hamur/devtools/api/assets`, { method: "POST", body: form })
          await upload.body?.cancel()
          expect(upload.status).toBe(404)
          const written = await fetch(`${server.origin}/c865.txt`)
          await written.body?.cancel()
          expect(written.status).toBe(404)
        } finally {
          await server.stop()
        }
      },
      180_000,
    )
  }
})

const FETCH_COOKIE_PAGES: Record<string, { file: string; source: string }> = {
  react: {
    file: "app/pages/browser-fetch.tsx",
    source: `import { $fetch } from "hamur/app";\nimport { useCookie } from "@hamur/adapter-react";\n\nexport default function BrowserFetch() {\n  const [theme, setTheme] = useCookie("theme", { default: () => "light" });\n  return <button type="button" onClick={async () => setTheme(String(await $fetch("/api/count")))}>{theme}</button>;\n}\n`,
  },
  preact: {
    file: "app/pages/browser-fetch.tsx",
    source: `import { $fetch } from "hamur/app";\nimport { useCookie } from "@hamur/adapter-preact";\n\nexport default function BrowserFetch() {\n  const [theme, setTheme] = useCookie("theme", { default: () => "light" });\n  return <button type="button" onClick={async () => setTheme(String(await $fetch("/api/count")))}>{theme}</button>;\n}\n`,
  },
  solid: {
    file: "app/pages/browser-fetch.tsx",
    source: `import { $fetch } from "hamur/app";\nimport { useCookie } from "@hamur/adapter-solid";\n\nexport default function BrowserFetch() {\n  const [theme, setTheme] = useCookie("theme", { default: () => "light" });\n  return <button type="button" onClick={async () => setTheme(String(await $fetch("/api/count")))}>{theme()}</button>;\n}\n`,
  },
  vue: {
    file: "app/pages/browser-fetch.vue",
    source: `<script setup lang="ts">\nimport { $fetch } from "hamur/app";\nimport { useCookie } from "@hamur/adapter-vue";\n\nconst theme = useCookie("theme", { default: () => "light" });\nconst load = async () => {\n  theme.value = String(await $fetch("/api/count"));\n};\n</script>\n\n<template>\n  <button type="button" @click="load">{{ theme }}</button>\n</template>\n`,
  },
  svelte: {
    file: "app/pages/browser-fetch.svelte",
    source: `<script lang="ts">\n  import { $fetch as fetchJson } from "hamur/app";\n  import { useCookie } from "@hamur/adapter-svelte";\n\n  const theme = useCookie("theme", { default: () => "light" });\n  const load = async () => {\n    theme.value = String(await fetchJson("/api/count"));\n  };\n</script>\n\n<button type="button" onclick={load}>{theme.value}</button>\n`,
  },
  html: {
    file: "app/pages/browser-fetch.ts",
    source: `import { $fetch } from "hamur/app";\nimport { useCookie } from "@hamur/adapter-html";\n\nexport default function BrowserFetch(): string {\n  const theme = useCookie("theme", { default: () => "light" });\n  if (typeof window !== "undefined") void $fetch("/api/count").then((calls) => (theme.value = String(calls)));\n  return \`<p>\${theme.value}</p>\`;\n}\n`,
  },
}

describe("a production client holds no src/server module", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  for (const library of LIBRARIES) {
    test(`${library}, with a page that calls $fetch and useCookie`, async () => {
      const root = await mkdtemp(join(tmpdir(), `hamur-no-server-${library}-`))
      roots.push(root)
      await cp(join(FIXTURES, `conformance-${library}`), root, {
        recursive: true,
        filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
      })
      const page = FETCH_COOKIE_PAGES[library]!
      await writeFile(join(root, page.file), page.source)
      await linkPackages(root)

      const hamur = await createContext({ rootDir: root, dev: false })
      const outputs = await build(hamur)
      await hamur.hooks.callHook("close")

      const metafile = outputs.client.metafile!
      const inputs = Object.keys(metafile.inputs)
      expect(inputs.some((input) => input.includes("hamur/src/shared/fetch.ts"))).toBe(true)
      expect({ library, server: inputs.filter((input) => input.includes("hamur/src/server/")) }).toEqual({
        library,
        server: [],
      })
    }, 180_000)
  }
})

describe("client reports cost no client bytes while off", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  // The budget is measured on these fixed apps: gzip context from a growing fixture moves it with no change in the reports code.
  async function clientFiles(
    library: string,
    clientReports: boolean | "traces",
  ): Promise<{ root: string; files: Record<string, string>; gzip: number; vitals: number }> {
    const root = await mkdtemp(
      join(
        tmpdir(),
        `hamur-reports-${library}-${clientReports === "traces" ? "traces" : clientReports ? "on" : "off"}-`,
      ),
    )
    roots.push(root)
    await cp(join(FIXTURES, `reports-${library}`), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({
      rootDir: root,
      dev: false,
      overrides:
        clientReports === "traces"
          ? { server: { tracing: true, clientReports: { traces: true } } }
          : clientReports
            ? { server: { clientReports: true } }
            : undefined,
    })
    await build(hamur)
    await hamur.hooks.callHook("close")
    const dir = join(root, ".output/public/_hamur")
    const files: Record<string, string> = {}
    let gzip = 0
    let vitals = 0
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js"))) {
      const text = await readFile(join(dir, file), "utf8")
      files[file] = text
      const size = Bun.gzipSync(text).length
      // The vitals collector is its own chunk, loaded after the page; the 1600 B budget is the reports code the page loads.
      if (text.includes("largest-contentful-paint") && !text.includes("_hamur/reports")) vitals += size
      else gzip += size
    }
    return { root, files, gzip, vitals }
  }

  for (const library of ["react", "html"]) {
    test(
      library,
      async () => {
        const off = await clientFiles(library, false)
        for (const [file, text] of Object.entries(off.files)) {
          for (const marker of ["_hamur/reports", "largest-contentful-paint"])
            expect(text.includes(marker), `${marker} in ${file}`).toBe(false)
        }
        const server = await serveOutput(off.root, "bun")
        try {
          const response = await fetch(`${server.origin}/_hamur/reports`, {
            method: "POST",
            headers: { "content-type": "text/plain" },
            body: JSON.stringify({ reports: [] }),
          })
          expect(response.status).toBe(404)
        } finally {
          await server.stop()
        }

        const on = await clientFiles(library, true)
        expect(Object.values(on.files).some((text) => text.includes("_hamur/reports"))).toBe(true)
        expect(
          Object.values(on.files).some(
            (text) => text.includes("largest-contentful-paint") && !text.includes("_hamur/reports"),
          ),
        ).toBe(true)
        for (const [file, text] of Object.entries(on.files))
          expect(/path:\s*location\.pathname,\s*chunks:/.test(text), `chunk reporting in ${file} with chunks off`).toBe(
            false,
          )
        console.log(
          `${library} client gzip off ${off.gzip} B, on ${on.gzip} B, added ${on.gzip - off.gzip} B, vitals chunk ${on.vitals} B`,
        )
        expect(on.gzip - off.gzip).toBeLessThanOrEqual(1600)
        const traced = await clientFiles(library, "traces")
        const TRACE_MARKER = "-([0-9a-f]{16})-"
        for (const [file, text] of Object.entries(on.files))
          expect(text.includes(TRACE_MARKER), `navigation traces in ${file} with traces off`).toBe(false)
        expect(Object.values(traced.files).some((text) => text.includes(TRACE_MARKER))).toBe(true)
      },
      360_000,
    )
  }
})

describe("WebMCP tools cost no client bytes while experimental.webmcp is off", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  async function built(
    webmcp: boolean,
  ): Promise<{ client: Record<string, string>; server: string; imported: Set<string>; entryFile: string }> {
    const root = await mkdtemp(join(tmpdir(), `hamur-webmcp-${webmcp ? "on" : "off"}-`))
    roots.push(root)
    await cp(join(FIXTURES, "webmcp-react"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false, overrides: { experimental: { webmcp } } })
    await build(hamur)
    await hamur.hooks.callHook("close")
    const dir = join(root, ".output/public/_hamur")
    const client: Record<string, string> = {}
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      client[file] = await readFile(join(dir, file), "utf8")
    const entryFile = (
      JSON.parse(await readFile(join(root, ".output/server/manifest.json"), "utf8")) as { entry: string }
    ).entry
      .split("/")
      .at(-1)!
    const entry = client[entryFile]!
    const imported = new Set(
      [
        ...entry.matchAll(
          /(?:^|[;}\n])\s*(?:import|export)\b[^"'`()]*?from\s*["']\.\/([^"']+)["']|(?:^|[;}\n])\s*import\s*["']\.\/([^"']+)["']/g,
        ),
      ].map((match) => match[1] ?? match[2]!),
    )
    const server = (
      await Promise.all(
        [...new Glob("**/*.{js,mjs}").scanSync({ cwd: join(root, ".output"), absolute: true })]
          .filter((file) => !posix(file).includes("/public/"))
          .map((file) => readFile(file, "utf8")),
      )
    ).join("\n")
    return { client, server, imported, entryFile }
  }

  test("react", async () => {
    const markers = [
      "Searches the posts of the site by a text query",
      "Calls the echo endpoint of the site and returns its answer",
    ]
    const off = await built(false)
    for (const [file, text] of Object.entries(off.client)) {
      for (const marker of ["modelContext", ...markers])
        expect(text.includes(marker), `${marker} in ${file}`).toBe(false)
    }
    expect(off.server.length).toBeGreaterThan(1000)
    for (const marker of markers) expect(off.server.includes(marker), `${marker} in the server bundle`).toBe(false)

    const on = await built(true)
    const chunks = Object.entries(on.client)
    for (const marker of ["modelContext", ...markers])
      expect(
        chunks.some(([, text]) => text.includes(marker)),
        marker,
      ).toBe(true)
    for (const marker of markers) {
      const [file] = chunks.find(([, text]) => text.includes(marker))!
      expect(file === on.entryFile, `${marker} in the entry chunk`).toBe(false)
      expect(on.imported.has(file), `${file} imported by the entry chunk`).toBe(false)
    }
    const added = Bun.gzipSync(on.client[on.entryFile]!).length - Bun.gzipSync(off.client[off.entryFile]!).length
    console.log(`webmcp installer in the entry chunk: ${added} B gzip`)
    expect(added).toBeGreaterThan(0)
    expect(added).toBeLessThanOrEqual(1024)
    for (const marker of markers) expect(on.server.includes(marker), `${marker} in the server bundle`).toBe(false)
  }, 240_000)
})

describe("a server without an mcp key holds no MCP code", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  async function serverText(mode: "off" | "unused" | "on"): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), `hamur-mcp-${mode}-`))
    roots.push(root)
    await cp(join(FIXTURES, "mcp"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    if (mode !== "on") {
      await writeFile(join(root, "server/index.ts"), `export { listPosts } from "./tools.ts";\n`)
      await rm(join(root, "server/mcp.ts"))
    }
    if (mode === "off")
      await writeFile(
        join(root, "hamur.config.ts"),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
      )
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false })
    await build(hamur)
    await hamur.hooks.callHook("close")
    return (
      await Promise.all(
        [...new Glob("**/*.{js,mjs}").scanSync({ cwd: join(root, ".output"), absolute: true })]
          .filter((file) => !posix(file).includes("/public/"))
          .map((file) => readFile(file, "utf8")),
      )
    ).join("\n")
  }

  test("html", async () => {
    const markers = ["Unsupported protocol version", "io.modelcontextprotocol/serverInfo", "MCP has no batches"]
    for (const mode of ["off", "unused"] as const) {
      const text = await serverText(mode)
      expect(text.length).toBeGreaterThan(1000)
      for (const marker of markers)
        expect(
          text.includes(marker),
          `${marker} in the server bundle without an mcp key (experimental.mcp ${mode === "off" ? "off" : "on"})`,
        ).toBe(false)
    }
    const on = await serverText("on")
    for (const marker of markers)
      expect(on.includes(marker), `${marker} in the server bundle with an mcp key`).toBe(true)
  }, 240_000)
})

/** The outputs the client entry reaches through `import` statements: what a page loads before any `import()`. */
function staticClosure(metafile: Bun.BuildMetafile, from?: string[]): Set<string> {
  const { outputs } = metafile
  const entry = Object.keys(outputs).find((path) => outputs[path]!.entryPoint === CLIENT_ENTRY_INPUT)
  expect(entry).toBeDefined()
  const seen = new Set<string>()
  const queue = from ?? [entry!]
  while (queue.length) {
    const path = queue.pop()!
    if (seen.has(path)) continue
    seen.add(path)
    for (const dependency of outputs[path]?.imports ?? [])
      if (dependency.kind === "import-statement") queue.push(dependency.path)
  }
  return seen
}

/** The outputs that hold bytes of the app's `<file>`. */
const holdersOfApp = (metafile: Bun.BuildMetafile, file: string): string[] =>
  Object.entries(metafile.outputs).flatMap(([path, output]) =>
    Object.entries(output.inputs).some(([input, { bytesInOutput }]) => input.endsWith(file) && bytesInOutput > 0)
      ? [path]
      : [],
  )

/** The outputs that hold bytes of `hamur/src/<file>`. */
const holders = (metafile: Bun.BuildMetafile, file: string): string[] =>
  Object.entries(metafile.outputs).flatMap(([path, output]) =>
    Object.entries(output.inputs).some(
      ([input, { bytesInOutput }]) => input.endsWith(`hamur/src/${file}`) && bytesInOutput > 0,
    )
      ? [path]
      : [],
  )

describe("client features reach the client only when asked for", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  const RUN_TIME = [
    { file: "app/transition.ts", marker: "out-in" },
    { file: "app/view-transition.ts", marker: "hamurDirection" },
    { file: "app/keepalive.ts", marker: undefined },
    { file: "app/navigator/refresh.ts", marker: undefined },
    { file: "app/navigator/shallow.ts", marker: undefined },
    { file: "app/page-scripts.ts", marker: undefined },
  ]
  const BUILD_ONLY = ["app/navigator/intercept.ts", "app/navigator/pending.ts"]
  const SERVER_HTML = "app/server-component.ts"
  const ENGINE = "app/navigator/engine.ts"
  /** The navigation engine's chunk: the parts of the navigator only a navigation, a page prefetch or a repaint runs, and the modules only they import. */
  const ENGINE_MODULES = [
    "app/focus.ts",
    "app/navigator/attempt-steps.ts",
    "app/navigator/boundary.ts",
    "app/navigator/data-request.ts",
    ENGINE,
    "app/navigator/navigate.ts",
    "app/navigator/page-prefetch.ts",
    "app/navigator/preloads.ts",
    "app/navigator/repaint.ts",
    "app/navigator/swap-steps.ts",
    "shared/diagnostics/server/HAMUR_E2109.ts",
    "shared/render-keys.ts",
  ]
  const RULES_MARKER = "the method is upper case"

  async function built(
    label: string,
    config: string,
    files: Record<string, string> = {},
  ): Promise<{ metafile: Bun.BuildMetafile; closure: Set<string>; texts: Map<string, string> }> {
    const root = await mkdtemp(join(tmpdir(), `hamur-features-${label}-`))
    roots.push(root)
    await mkdir(join(root, "app/pages"), { recursive: true })
    await writeFile(
      join(root, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", ${config} }));\n`,
    )
    await writeFile(join(root, "app/pages/index.ts"), `export default () => "home";\n`)
    await writeFile(join(root, "app/pages/legal.ts"), `export default () => "legal";\n`)
    await writeFile(
      join(root, "app/pages/asks.ts"),
      `export const meta = { pageTransition: { name: "fade" }, viewTransition: true, keepalive: true };\nexport default () => "asks";\n`,
    )
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(root, file, ".."), { recursive: true })
      await writeFile(join(root, file), text)
    }
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false })
    const outputs = await build(hamur)
    await hamur.hooks.callHook("close")
    const metafile = outputs.client.metafile!
    const dir = join(root, ".output/public/_hamur")
    const texts = new Map<string, string>()
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      texts.set(`./${file}`, await readFile(join(dir, file), "utf8"))
    return { metafile, closure: staticClosure(metafile), texts }
  }

  test("with the config off and meta.pageTransition, meta.viewTransition and meta.keepalive on a page, each module, the navigator's refresh and its shallow navigation are chunks the entry's closure does not import; offline retry, the route-rule app options, intercepting routes and pending components are not in the client", async () => {
    const { metafile, closure, texts } = await built("off", "")
    for (const { file, marker } of RUN_TIME) {
      const held = holders(metafile, file)
      expect({ file, lazy: held.length > 0 }).toEqual({ file, lazy: true })
      expect({ file, static: held.filter((path) => closure.has(path)) }).toEqual({ file, static: [] })
      if (marker)
        for (const path of closure)
          expect({ file, marker, path, found: texts.get(path)?.includes(marker) ?? false }).toEqual({
            file,
            marker,
            path,
            found: false,
          })
    }
    for (const file of ["app/offline-retry.ts", ...BUILD_ONLY])
      expect({
        file,
        inputs: Object.keys(metafile.inputs).filter((input) => input.endsWith(`hamur/src/${file}`)),
      }).toEqual({ file, inputs: [] })
    for (const [path, text] of texts)
      expect({ path, found: text.includes(RULES_MARKER) }).toEqual({ path, found: false })
  }, 180_000)

  test("an app with no server-only component and no server-only page has no code that shows server HTML, and the page that brings one back puts it in the entry's closure", async () => {
    const plain = await built("no-server-only", "")
    expect(holders(plain.metafile, SERVER_HTML)).toEqual([])

    const page = await built("server-only", "", {
      "app/pages/terms.ts": `export const meta = { serverOnly: true };\nexport default () => "terms";\n`,
    })
    expect(holders(page.metafile, SERVER_HTML).some((path) => page.closure.has(path))).toBe(true)
  }, 240_000)

  test("a server-only component brings the shared code into the client, and the adapter's wrapper with the page that imports it, not with the entry", async () => {
    const { metafile, closure } = await built("server-component", "", {
      "app/components/Card.server.ts": `export default () => "card";\n`,
      "app/pages/about.ts": `import Card from "../components/Card.server.ts";\nexport default () => Card({});\n`,
    })
    expect(holders(metafile, SERVER_HTML).length).toBeGreaterThan(0)
    const held = holdersOfApp(metafile, "adapter-html/src/runtime/component-client.ts")
    expect({ lazy: held.length > 0, static: held.filter((path) => closure.has(path)) }).toEqual({
      lazy: true,
      static: [],
    })
    const about = staticClosure(metafile, holdersOfApp(metafile, "app/pages/about.ts"))
    expect(held.some((path) => about.has(path))).toBe(true)
  }, 180_000)

  test("each run-time feature chunk holds its own module alone and imports no other chunk, so loading it leaves the base chunks as they are", async () => {
    const { metafile } = await built("alone", "")
    const own = { [ENGINE]: ENGINE_MODULES }
    for (const file of [...RUN_TIME.map(({ file }) => file), ENGINE]) {
      const held = holders(metafile, file)
      expect({ file, lazy: held.length > 0 }).toEqual({ file, lazy: true })
      for (const path of held) {
        const output = metafile.outputs[path]!
        const core = Object.entries(output.inputs)
          .filter(([input, { bytesInOutput }]) => input.includes("hamur/src/") && bytesInOutput > 0)
          .map(([input]) => input.slice(input.indexOf("hamur/src/") + "hamur/src/".length))
          .sort()
        expect({ file, core }).toEqual({ file, core: own[file] ?? [file] })
        expect({
          file,
          imports: output.imports
            .filter((dependency) => dependency.kind === "import-statement")
            .map((dependency) => dependency.path),
        }).toEqual({ file, imports: [] })
      }
    }
  }, 180_000)

  test("the navigator's navigations, repaints and page prefetches are a chunk the entry's closure does not import", async () => {
    const { metafile, closure } = await built("navigate", "")
    for (const file of [
      "app/focus.ts",
      "app/navigator/navigate.ts",
      "app/navigator/repaint.ts",
      "app/navigator/page-prefetch.ts",
    ]) {
      const held = holders(metafile, file)
      expect({ file, lazy: held.length > 0, static: held.filter((path) => closure.has(path)) }).toEqual({
        file,
        lazy: true,
        static: [],
      })
    }
  }, 180_000)

  test("a server function's call code is a chunk of the page that imports its file, and an app with no server function has none of it", async () => {
    const call = "app/server-function-call.ts"
    const plain = await built("no-function", "")
    expect({
      inputs: Object.keys(plain.metafile.inputs).filter((input) => input.endsWith(`hamur/src/${call}`)),
    }).toEqual({ inputs: [] })

    const { metafile, closure } = await built("function", "", {
      "server/index.ts": `export { greet } from "./functions/greet.ts";\n`,
      "server/functions/greet.ts": `import { defineHandler } from "hamur/server";\nexport const greet = defineHandler({ method: "GET", handler: () => "hello" });\n`,
      "app/pages/about.ts": `import { greet } from "#server";\nexport default () => {\n  (globalThis as { greet?: unknown }).greet = greet;\n  return "about";\n};\n`,
    })
    const held = holders(metafile, call)
    expect({ lazy: held.length > 0, static: held.filter((path) => closure.has(path)) }).toEqual({
      lazy: true,
      static: [],
    })
    const about = staticClosure(metafile, holdersOfApp(metafile, "app/pages/about.ts"))
    expect(held.some((path) => about.has(path))).toBe(true)
  }, 180_000)

  test("with no stream call, the event stream reader and its parser are one chunk, and a server function's stream reader another, that the entry's closure does not import", async () => {
    const lazy = (built: { metafile: Bun.BuildMetafile; closure: Set<string> }, file: string) => {
      const held = holders(built.metafile, file)
      return { file, lazy: held.length > 0, static: held.filter((path) => built.closure.has(path)) }
    }
    const plain = await built("no-fetch", "")
    for (const file of ["shared/sse.ts", "shared/fetch-stream.ts"]) expect(holders(plain.metafile, file)).toEqual([])
    const fetching = await built("no-stream", "", {
      "app/pages/about.ts": `import { $fetch } from "hamur/app";\nexport default () => {\n  (globalThis as { get?: unknown }).get = () => $fetch("/api/hello");\n  return "about";\n};\n`,
    })
    for (const file of ["shared/sse.ts", "shared/fetch-stream.ts"])
      expect(lazy(fetching, file)).toEqual({ file, lazy: true, static: [] })
    const withFunction = await built("function-stream", "", {
      "server/index.ts": `export { greet } from "./functions/greet.ts";\n`,
      "server/functions/greet.ts": `import { defineHandler } from "hamur/server";\nexport const greet = defineHandler({ method: "GET", handler: () => "hello" });\n`,
      "app/pages/about.ts": `import { greet } from "#server";\nexport default () => {\n  (globalThis as { greet?: unknown }).greet = greet;\n  return "about";\n};\n`,
    })
    const reader = "app/function-stream.ts"
    expect(lazy(withFunction, reader)).toEqual({ file: reader, lazy: true, static: [] })
  }, 180_000)

  test("a live query's connection is a chunk of the page that imports its live function, and the entry's closure does not import it", async () => {
    const { metafile, closure } = await built("live", "", {
      "server/index.ts": `export { ticks } from "./functions/ticks.ts";\n`,
      "server/functions/ticks.ts": `import { defineHandler } from "hamur/server";\nexport const ticks = defineHandler({\n  live: true,\n  async *handler() {\n    yield 1;\n  },\n});\n`,
      "app/pages/live.ts": `import { ticks } from "#server";\nexport default () => {\n  (globalThis as { ticks?: unknown }).ticks = ticks;\n  return "live";\n};\n`,
    })
    const live = staticClosure(metafile, holdersOfApp(metafile, "app/pages/live.ts"))
    for (const file of ["app/live-connection.ts", "app/server-function-live.ts", "app/function-stream.ts"]) {
      const held = holders(metafile, file)
      expect({
        file,
        static: held.filter((path) => closure.has(path)),
        page: held.some((path) => live.has(path)),
      }).toEqual({
        file,
        static: [],
        page: true,
      })
    }
  }, 180_000)

  test("with app.pageTransition, app.viewTransition, app.keepalive, app.data.refreshOnFocus, app.offlineRetry and a rule that sets scripts on, the entry's closure holds every feature but shallow navigation, which only a run-time switch asks for, and page scripts, which only a page that names one asks for", async () => {
    const { metafile, closure, texts } = await built(
      "on",
      `app: { pageTransition: { name: "page" }, viewTransition: true, keepalive: true, data: { refreshOnFocus: 1000 }, offlineRetry: true }, routeRules: { "/legal": { scripts: false } }`,
    )
    const asked = ["app/navigator/shallow.ts", "app/page-scripts.ts"]
    for (const file of asked) {
      const held = holders(metafile, file)
      expect({ file, lazy: held.length > 0, static: held.filter((path) => closure.has(path)) }).toEqual({
        file,
        lazy: true,
        static: [],
      })
    }
    for (const file of [
      ...RUN_TIME.map(({ file }) => file).filter((file) => !asked.includes(file)),
      "app/offline-retry.ts",
    ]) {
      expect({ file, static: holders(metafile, file).some((path) => closure.has(path)) }).toEqual({
        file,
        static: true,
      })
    }
    for (const { file, marker } of RUN_TIME)
      if (marker)
        expect({ file, marker, found: [...closure].some((path) => texts.get(path)?.includes(marker)) }).toEqual({
          file,
          marker,
          found: true,
        })
    expect([...closure].some((path) => texts.get(path)?.includes(RULES_MARKER))).toBe(true)
  }, 180_000)

  test("with an intercepting route and a pending component in the route tree, the entry's closure holds the navigator's parts for them", async () => {
    const { metafile, closure } = await built("routes", "", {
      "app/pages/feed.ts": `export default () => "feed";\n`,
      "app/pages/feed/@modal/default.ts": `export default () => "";\n`,
      "app/pages/feed/@modal/(..)photo/[id].ts": `export default () => "modal";\n`,
      "app/pages/photo/[id].ts": `export default () => "photo";\n`,
      "app/pages/slow.ts": `export default () => "slow";\n`,
      "app/pages/slow.pending.ts": `export default () => "loading";\n`,
    })
    for (const file of BUILD_ONLY)
      expect({ file, static: holders(metafile, file).some((path) => closure.has(path)) }).toEqual({
        file,
        static: true,
      })
  }, 180_000)
})

/** One string per module that declared `const isDev = import.meta.dev === true`, written only under `import.meta.dev` there. */
const DEV_STRINGS: Array<{ module: string; dev: string | RegExp }> = [
  { module: "app/async-data.ts", dev: "is used inside a never-hydrated component and outside one" },
  { module: "app/client-error.ts", dev: /`\[hamur\] \$\{[\w$]+\.status\} \$\{[\w$]+\.message\}`/ },
  { module: "app/error.ts", dev: "createError received statusCode; write status" },
  { module: "app/head.ts", dev: "useHeadSafe dropped " },
  { module: "app/link.ts", dev: "Link received href; write to" },
  { module: "app/location.ts", dev: "HAMUR_W3003" },
  { module: "app/middleware.ts", dev: '" resolves to ' },
  { module: "app/navigation.ts", dev: "disableScrollHandling() was called outside a navigation" },
  { module: "app/page-layout.ts", dev: "setPageLayout() during the server render changes nothing" },
  { module: "app/redirect.ts", dev: "navigateTo() open is ignored on the server" },
  { module: "app/route-context.ts", dev: " is created twice" },
  { module: "app/routes.ts", dev: /\?\{data:\{issues/ },
  { module: "runtime/client.ts", dev: "securitypolicyviolation" },
  { module: "shared/serialize.ts", dev: /\.statusText,[\w$]+\?[\w$]+\.stack:/ },
]

describe("dev code read in place is absent from the production client of conformance-react", () => {
  const SRC = join(import.meta.dir, "../packages/hamur/src")
  let root: string | undefined
  afterAll(async () => {
    if (root) await rm(root, { recursive: true, force: true })
  })

  test("no module of the list declares the module-level isDev constant", async () => {
    for (const { module } of DEV_STRINGS)
      expect({ module, declares: (await readFile(join(SRC, module), "utf8")).includes("const isDev = ") }).toEqual({
        module,
        declares: false,
      })
  })

  test("none of the strings is in the written client JS, and a browser throw carries its code without the link", async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-dev-strings-react-"))
    await cp(join(FIXTURES, "conformance-react"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false })
    await build(hamur)
    await hamur.hooks.callHook("close")
    const dir = join(root, ".output/public/_hamur")
    const scripts = (await readdir(dir)).filter((name) => name.endsWith(".js"))
    expect(scripts.length).toBeGreaterThan(0)
    const all = (await Promise.all(scripts.map((name) => readFile(join(dir, name), "utf8")))).join("\n")
    expect(all).toContain("HAMUR_E3060")
    expect(all).not.toContain("/errors/HAMUR_E3060")
    for (const name of scripts) {
      const text = await readFile(join(dir, name), "utf8")
      for (const { module, dev } of DEV_STRINGS)
        expect({ module, name, found: typeof dev === "string" ? text.includes(dev) : dev.test(text) }).toEqual({
          module,
          name,
          found: false,
        })
    }
  }, 180_000)
})

describe("an adapter's keep-alive outlet loads with the core's keep-alive feature", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  const ADAPTER_PARTS: Record<string, string[]> = {
    react: ["keepalive.ts"],
    preact: ["keepalive.ts"],
    vue: ["keepalive.ts"],
    solid: ["keepalive.ts"],
    svelte: ["KeptOutlet.svelte", "KeptPage.svelte"],
  }

  async function built(
    library: string,
    overrides: NonNullable<Parameters<typeof createContext>[0]>["overrides"],
  ): Promise<Bun.BuildMetafile> {
    const root = await mkdtemp(join(tmpdir(), `hamur-adapter-keepalive-${library}-`))
    roots.push(root)
    await cp(join(FIXTURES, `conformance-${library}`), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false, overrides })
    const outputs = await build(hamur)
    await hamur.hooks.callHook("close")
    return outputs.client.metafile!
  }

  const inputsOf = (metafile: Bun.BuildMetafile, path: string, pattern: RegExp) =>
    Object.entries(metafile.outputs[path]!.inputs)
      .filter(([input, { bytesInOutput }]) => pattern.test(input) && bytesInOutput > 0)
      .map(([input]) => input.slice(input.lastIndexOf("/") + 1))
  const holding = (metafile: Bun.BuildMetafile, library: string, part: string) =>
    Object.keys(metafile.outputs).filter(
      (path) => inputsOf(metafile, path, new RegExp(`adapter-${library}/src/${part.replace(".", "\\.")}$`)).length > 0,
    )

  for (const [library, parts] of Object.entries(ADAPTER_PARTS)) {
    test(`${library}: with app.keepalive off the outlet is a chunk the entry's closure does not import, holding its own module alone`, async () => {
      const metafile = await built(library, {})
      const closure = staticClosure(metafile)
      const own = new RegExp(`adapter-${library}/src/`)
      const base = /(hamur|adapter-\w+)\/src\//
      for (const part of parts) {
        const held = holding(metafile, library, part)
        expect({ part, chunks: held.length > 0 }).toEqual({ part, chunks: true })
        expect({ part, static: held.filter((path) => closure.has(path)) }).toEqual({ part, static: [] })
        for (const path of held) {
          expect({ part, inputs: inputsOf(metafile, path, own).sort() }).toEqual({ part, inputs: [...parts].sort() })
          const imported = metafile.outputs[path]!.imports.filter(
            (dependency) => dependency.kind === "import-statement",
          ).map((dependency) => dependency.path)
          if (library === "svelte")
            for (const dependency of imported)
              expect({ part, dependency, base: inputsOf(metafile, dependency, base) }).toEqual({
                part,
                dependency,
                base: [],
              })
          else expect({ part, imported }).toEqual({ part, imported: [] })
        }
      }
    }, 240_000)

    test(`${library}: with app.keepalive on the outlet is in the entry's closure, so the first hydration loads nothing`, async () => {
      const metafile = await built(library, { app: { keepalive: true } })
      const closure = staticClosure(metafile)
      for (const part of parts)
        expect({ part, static: holding(metafile, library, part).some((path) => closure.has(path)) }).toEqual({
          part,
          static: true,
        })
    }, 240_000)
  }
})

describe("with no link resolver the seam costs the basic-react production client at most 100 bytes gzip", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  const SEAM = /export function resolveLinkTarget[\s\S]*?\n}\n/
  const PASSTHROUGH = "export function resolveLinkTarget(_app, to, props) {\n  return { to, props };\n}\n"

  async function clientGzip(label: string, plugins: Bun.BunPlugin[]): Promise<number> {
    const root = await mkdtemp(join(tmpdir(), `hamur-link-seam-${label}-`))
    roots.push(root)
    await cp(join(FIXTURES, "basic-react"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const hamur = await createContext({ rootDir: root, dev: false, overrides: { build: { plugins } } })
    await build(hamur)
    await hamur.hooks.callHook("close")
    const dir = join(root, ".output/public/_hamur")
    let gzip = 0
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      gzip += Bun.gzipSync(await readFile(join(dir, file), "utf8")).length
    return gzip
  }

  test("react", async () => {
    let replaced = false
    const withoutSeam: Bun.BunPlugin = {
      name: "c968-without-seam",
      setup(builder) {
        builder.onLoad({ filter: /hamur[\\/]src[\\/]app[\\/]link\.ts$/ }, async ({ path }) => {
          const source = await readFile(path, "utf8")
          const contents = source.replace(SEAM, PASSTHROUGH)
          replaced ||= contents !== source
          return { contents, loader: "ts" }
        })
      },
    }
    const seam = await clientGzip("seam", [])
    const baseline = await clientGzip("baseline", [withoutSeam])
    expect(replaced).toBe(true)
    console.log(
      `basic-react client gzip ${seam} B, without the link resolver seam ${baseline} B, added ${seam - baseline} B`,
    )
    expect(seam - baseline).toBeLessThanOrEqual(100)
  }, 240_000)
})

describe("the fake Polar", () => {
  /** A text of its pages, its registry and its addresses. */
  const FAKE_MARKERS = [
    "no card is asked for and no money moves",
    "hamur.polar.fake",
    "/_hamur/polar/fake",
    "releaseWebhooks",
  ]
  /** The registry of the Polar tab and a text of its routes, which only `hamur dev` has. */
  const DEVTOOLS_MARKERS = ["hamur.polar.heard", "devtools data route of @hamur/polar"]
  const KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")

  async function polarApp(testBuild: boolean): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), "hamur-markers-polar-"))
    await mkdir(join(root, "app/pages"), { recursive: true })
    await mkdir(join(root, "server"), { recursive: true })
    const files: Record<string, string> = {
      "hamur.config.ts": `import db from "@hamur/db"
import polar from "@hamur/polar"
import { env } from "hamur"
import { defineConfig } from ${DEFINE_CONFIG}
export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  site: { url: "https://example.com" },
  use: [
    db({ migrate: "start" }),
    polar({
      server: "sandbox",
      accessToken: env("POLAR_ACCESS_TOKEN"),
      webhookSecret: env("POLAR_WEBHOOK_SECRET"),
      customer: "server/customer.ts",
      products: { handbook: { benefits: ["handbook"] } },
    }),
  ],
}))
`,
      "app/env.ts": `import { defineEnv } from "hamur"
const optional = (value) => value ?? ""
export default defineEnv({ POLAR_ACCESS_TOKEN: { schema: optional }, POLAR_WEBHOOK_SECRET: { schema: optional } })
`,
      "server/customer.ts": `export default async () => ({ id: "u1" })\n`,
      "server/index.ts": `export { access, orders } from "./billing.ts"\n`,
      "server/billing.ts": `import { hasAccess, polarRequest } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"
export const access = defineHandler({ route: "/access", method: "GET", raw: true, handler: async (_, { event }) => ({ access: await hasAccess(event, "handbook") }) })
export const orders = defineHandler({ route: "/orders", method: "GET", raw: true, handler: () => polarRequest("GET", "/v1/orders/") })
`,
      "app/pages/index.ts": `export default () => "home"\n`,
      "app/pages/pricing.ts": `export default () => "pricing"\n`,
      "app/pages/account.ts": `export default () => "account"\n`,
    }
    for (const [file, source] of Object.entries(files)) await writeFile(join(root, file), source)
    await linkPackages(root)
    const before = process.env.HAMUR_TEST_BUILD
    if (testBuild) process.env.HAMUR_TEST_BUILD = "1"
    else delete process.env.HAMUR_TEST_BUILD
    try {
      const hamur = await createContext({ rootDir: root, dev: false })
      await build(hamur)
      await hamur.hooks.callHook("close")
    } finally {
      if (before === undefined) delete process.env.HAMUR_TEST_BUILD
      else process.env.HAMUR_TEST_BUILD = before
    }
    return root
  }

  /** The `markers` that some file of the output holds. */
  async function found(root: string, markers = FAKE_MARKERS): Promise<string[]> {
    const output = join(root, ".output")
    const files = [...new Glob("**/*").scanSync({ cwd: output, absolute: true, dot: true })]
    expect(files.length).toBeGreaterThan(0)
    const texts = await Promise.all(files.map((file) => readFile(file, "utf8")))
    return markers.filter((marker) => texts.some((text) => text.includes(marker)))
  }

  test("is whole in a test build, so its markers are the right ones", async () => {
    const root = await polarApp(true)
    try {
      expect(await found(root)).toEqual(FAKE_MARKERS)
      expect(await found(root, DEVTOOLS_MARKERS)).toEqual([])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 120_000)

  test("is absent from a production build, and no variable or header brings it back", async () => {
    const root = await polarApp(false)
    try {
      expect(await found(root)).toEqual([])
      expect(await found(root, DEVTOOLS_MARKERS)).toEqual([])
      const server = await serveOutput(root, "bun", {
        HAMUR_KEY: KEY,
        HAMUR_TEST_BUILD: "1",
        POLAR_SERVER: "fake",
        HAMUR_POLAR_SERVER: "fake",
        POLAR_ACCESS_TOKEN: "",
        POLAR_WEBHOOK_SECRET: "",
      })
      try {
        const headers = { "content-type": "application/json", "x-polar-server": "fake" }
        for (const path of ["control", `checkout/${crypto.randomUUID()}`, "portal/polar_cst_x"])
          for (const init of [
            { headers },
            { method: "POST", headers, body: '{"method":"pay","args":["u1","handbook"]}' },
          ]) {
            const response = await fetch(`${server.origin}/_hamur/polar/fake/${path}`, init)
            await response.body?.cancel()
            expect({ path, status: response.status }).toEqual({ path, status: 404 })
          }
        expect((await fetch(`${server.origin}/_hamur/devtools/api/polar/overview`)).status).toBe(404)
        expect(await (await fetch(`${server.origin}/access`)).json()).toEqual({ access: false })
        const orders = await fetch(`${server.origin}/orders`, { headers })
        await orders.body?.cancel()
        expect(orders.status).toBe(500)
      } finally {
        await server.stop()
      }
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 120_000)
})
