import { afterAll, afterEach, expect, spyOn, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { fromVite } from "../packages/vite-compat/src/index.ts"
import type { VitePluginOption } from "../packages/vite-compat/src/types.ts"
import { clientBundle } from "./utils/dev.ts"
import { freePort, linkPackages } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function buildApp(framework: string, files: Record<string, string>, plugin: VitePluginOption): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-vite-compat-"))
  roots.push(root)
  for (const [file, content] of Object.entries({
    "package.json": JSON.stringify({ name: "vite-compat", type: "module" }),
    "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
    ...files,
  })) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await linkPackages(root)
  await build(await createContext({ rootDir: root, overrides: { framework, use: [fromVite(plugin)] } }))
  return root
}

async function outputText(dir: string): Promise<string> {
  const files = (await readdir(dir, { recursive: true })).filter((file) => /\.m?js$/.test(file))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

const virtualX = {
  name: "x",
  resolveId: (id: string) => (id === "virtual:x" ? "\0x" : null),
  load: (id: string) => (id === "\0x" ? "export default 1" : null),
}

test("a page imports virtual:x from resolveId and load in a build, and a transformIndexHtml plugin only logs its warning", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const root = await buildApp(
      "html",
      {
        "app/pages/index.ts": `import x from "virtual:x";\nexport default (): string => "<main>virtual-x-" + x + "</main>";\n`,
      },
      [virtualX, { name: "html-only", transformIndexHtml: (html: string) => html }],
    )
    expect(await outputText(join(root, ".output/server"))).toContain("<main>virtual-x-")
    const lines = warn.mock.calls
      .map((call) => call.map(String).join(" "))
      .filter((line) => line.includes("vite plugin"))
    expect(lines).toEqual([
      expect.stringContaining(
        "[hamur] " +
          diagnostic(
            {
              code: "HAMUR_W6605",
              message: 'vite plugin "html-only": transformIndexHtml is not run by @hamur/vite-compat',
            },
            {},
          ),
      ),
    ])
  } finally {
    warn.mockRestore()
  }
}, 120_000)

const markdown = {
  name: "markdown",
  transform: {
    filter: { id: /\.md$/ },
    handler: (code: string) => `export default ${JSON.stringify(`md-module:${code.trim()}`)};`,
  },
}

const PAGES: Record<string, [string, string]> = {
  html: ["index.ts", `import notes from "../notes.md";\nexport default (): string => \`<main>\${notes}</main>\`;\n`],
  preact: [
    "index.tsx",
    `import notes from "../notes.md";\nexport default function Page() {\n  return <main>{notes}</main>;\n}\n`,
  ],
  react: [
    "index.tsx",
    `import notes from "../notes.md";\nexport default function Page() {\n  return <main>{notes}</main>;\n}\n`,
  ],
  solid: [
    "index.tsx",
    `import notes from "../notes.md";\nexport default function Page() {\n  return <main>{notes}</main>;\n}\n`,
  ],
  svelte: [
    "index.svelte",
    `<script lang="ts">\n  import notes from "../notes.md";\n</script>\n\n<main>{notes}</main>\n`,
  ],
  vue: [
    "index.vue",
    `<script setup lang="ts">\nimport notes from "../notes.md";\n</script>\n\n<template>\n  <main>{{ notes }}</main>\n</template>\n`,
  ],
}

test.each(Object.keys(PAGES))(
  "with %s, a transform with filter { id: /\\.md$/ } turns Markdown into a module in the build",
  async (framework) => {
    const [page, source] = PAGES[framework]!
    const root = await buildApp(
      framework,
      { "app/notes.md": "Hello from markdown\n", [`app/pages/${page}`]: source },
      markdown,
    )
    expect(await outputText(join(root, ".output/server"))).toContain("md-module:Hello from markdown")
    expect(await outputText(join(root, ".output/public"))).toContain("md-module:Hello from markdown")
  },
  120_000,
)

test("a normal plugin's transform gets JavaScript for a .tsx page and a pre one the TypeScript; config() returning define reaches both bundles", async () => {
  const seen: Record<string, string[]> = { normal: [], pre: [] }
  const record = (name: string) => (code: string, id: string) => {
    if (id.endsWith("/app/pages/index.tsx")) seen[name]!.push(code)
    return null
  }
  const root = await buildApp(
    "react",
    {
      "app/pages/index.tsx": `const label: string = __VITE_LABEL__;\nexport default function Page() {\n  return <main>{label}</main>;\n}\n`,
    },
    [
      { name: "normal", transform: record("normal") },
      { name: "pre", enforce: "pre", transform: record("pre") },
      { name: "define", config: () => ({ define: { __VITE_LABEL__: JSON.stringify("defined-by-vite-config") } }) },
    ],
  )
  expect(seen.pre!.length).toBeGreaterThanOrEqual(2)
  expect(seen.normal!.length).toBeGreaterThanOrEqual(2)
  for (const code of seen.pre!) expect(code).toContain("const label: string")
  for (const code of seen.normal!) {
    expect(code).not.toContain(": string")
    expect(code).not.toContain("<main>")
  }
  expect(await outputText(join(root, ".output/server"))).toContain("defined-by-vite-config")
  expect(await outputText(join(root, ".output/public"))).toContain("defined-by-vite-config")
}, 120_000)

test("an import no Hamur loader takes passes the loader and query guards when a plugin's load or transform takes it, and is refused when none does", async () => {
  const plugin = {
    name: "claims",
    load: (id: string) => (id.endsWith("/logo.bar?mine") ? "export default 'load-claimed';" : null),
    transform: (code: string, id: string) =>
      id.endsWith(".foo") ? `export default ${JSON.stringify(`transform-claimed:${code.trim()}`)};` : null,
  }
  const page = `import foo from "../notes.foo";\nimport bar from "../logo.bar?mine";\nexport default (): string => "<main>" + foo + "|" + bar + "</main>";\n`
  const root = await buildApp(
    "html",
    { "app/notes.foo": "hello\n", "app/logo.bar": "<x/>", "app/pages/index.ts": page },
    plugin,
  )
  const server = await outputText(join(root, ".output/server"))
  expect(server).toContain("transform-claimed:hello")
  expect(server).toContain("load-claimed")

  await expect(
    buildApp(
      "html",
      {
        "app/notes.baz": "x\n",
        "app/pages/index.ts": `import baz from "../notes.baz";\nexport default (): string => "<main>" + baz + "</main>";\n`,
      },
      plugin,
    ),
  ).rejects.toThrow('"../notes.baz" has no loader')
  await expect(
    buildApp(
      "html",
      {
        "app/logo.bar": "<x/>",
        "app/pages/index.ts": `import bar from "../logo.bar?other";\nexport default (): string => "<main>" + bar + "</main>";\n`,
      },
      plugin,
    ),
  ).rejects.toThrow("unknown query ?other")
}, 120_000)

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let devRoot: string | undefined
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  if (devRoot) await rm(devRoot, { recursive: true, force: true })
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

const DEV_MODULE = `import { fromVite } from "@hamur/vite-compat";

export default fromVite({
  name: "x",
  resolveId: (id) => (id === "virtual:x" ? "\\0x" : null),
  load: (id) => (id === "\\0x" ? "export default 1" : null),
});
`

test("under hamur dev a page imports virtual:x on the server and in the client bundle, and the resolveId warning is logged once", async () => {
  devRoot = await mkdtemp(join(tmpdir(), "hamur-vite-compat-dev-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), devRoot, { recursive: true })
  await writeFile(
    join(devRoot, "hamur.config.ts"),
    `import virtual from "./modules/virtual.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [virtual] }));\n`,
  )
  await mkdir(join(devRoot, "modules"), { recursive: true })
  await writeFile(join(devRoot, "modules/virtual.ts"), DEV_MODULE)
  await writeFile(
    join(devRoot, "app/pages/virtual.ts"),
    `import x from "virtual:x";\nexport default (): string => "<main>virtual " + x + " page</main>";\n`,
  )
  await linkPackages(devRoot)
  const port = freePort()
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", devRoot, "--port", String(port)], {
    env: cliEnv(),
    cwd: devRoot,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    40_000,
  )

  const html = async () => (await fetch(`${base}/virtual`, { headers: { accept: "text/html" } })).text()
  expect(await until(html, (text) => text.includes("virtual 1 page"), "the page with virtual:x")).toContain(
    "virtual 1 page",
  )
  await clientBundle(base, " page</main>")
  expect(output.split("\n").filter((line) => line.includes('vite plugin "x" resolves every import'))).toEqual([
    expect.stringContaining(
      "[hamur] " +
        diagnostic(
          {
            code: "HAMUR_W6606",
            message: `vite plugin "x" resolves every import, so each edit reloads the page. A resolveId hook filter avoids it`,
          },
          {},
        ),
    ),
  ])
}, 120_000)
