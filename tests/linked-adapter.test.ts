import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, lstat, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, sep } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { realPath } from "../packages/hamur/src/build/paths.ts"
import { resolvePeer } from "../packages/hamur/src/build/peers.ts"
import { slashPath } from "../packages/hamur/src/shared/slash-path.ts"
import { freePort } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { track } from "./utils/processes.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const REPO = join(import.meta.dir, "..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")

/**
 * An app outside the repo, as `bun add @hamur/adapter-<framework>@link:…` leaves it: the adapter is a symlink into the repo, whose
 * own `node_modules` resolves the UI library to the repo's copy, while the app has a copy of its own (`copied`).
 */
async function linkedApp(
  framework: string,
  copied: string[],
  linked: string[],
  files: Record<string, string>,
  throughSymlink = false,
): Promise<string> {
  const real = await mkdtemp(join(tmpdir(), `hamur-linked-${framework}-`))
  const root = throughSymlink ? `${real}-link` : real
  if (throughSymlink) await symlink(real, root)
  const adapter = join(REPO, "packages", `adapter-${framework}`)
  const write = async (file: string, content: string) => {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await write("package.json", JSON.stringify({ name: "linked", type: "module" }))
  await write(
    "hamur.config.ts",
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: ${JSON.stringify(framework)} }));\n`,
  )
  for (const [file, content] of Object.entries(files)) await write(file, content)
  await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(REPO, "packages/hamur"), join(root, "node_modules/hamur"))
  await symlink(adapter, join(root, "node_modules/@hamur", `adapter-${framework}`))
  for (const name of copied)
    await cp(realPath(join(adapter, "node_modules", name)), join(root, "node_modules", name), { recursive: true })
  for (const name of linked)
    await symlink(realPath(join(adapter, "node_modules", name)), join(root, "node_modules", name))
  return root
}

/** The real directories of `package` that the build's inputs come from. */
function copiesOf(output: Bun.BuildOutput, name: string): string[] {
  const pattern = new RegExp(`^(.*/node_modules/${name.replace("/", "\\/")})/`)
  const dirs = Object.keys(output.metafile!.inputs).flatMap(
    (file) => pattern.exec(slashPath(realPath(join(process.cwd(), file))))?.[1] ?? [],
  )
  return [...new Set(dirs.map((dir) => join(dir)))]
}

async function buildAndServe(root: string): Promise<{ client: Bun.BuildOutput; html: string; status: number }> {
  const hamur = await createContext({ rootDir: root })
  const outputs = await build(hamur)
  const mod = await import(join(root, ".output/server/index.mjs"))
  const response: Response = await mod.default.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
  )
  return { client: outputs.client, html: await response.text(), status: response.status }
}

const REACT_PAGE = `import { useState } from "react";

export default function Home() {
  const [count] = useState(41);
  return <main><h1>Count {count + 1}</h1></main>;
}
`

describe("an adapter linked from another tree loads the app's copy of its UI library", () => {
  const roots: string[] = []
  afterAll(async () => {
    for (const root of roots) await rm(root, { recursive: true, force: true })
  })

  test("react: the client bundle holds one React, the app's, and the built server renders a hook", async () => {
    const root = await linkedApp("react", ["react"], ["react-dom"], { "app/pages/index.jsx": REACT_PAGE })
    roots.push(root)
    const { client, html, status } = await buildAndServe(root)
    expect(status).toBe(200)
    expect(html).toContain("Count <!-- -->42")
    expect(copiesOf(client, "react")).toEqual([realPath(join(root, "node_modules/react"))])
  }, 60_000)

  test("react: an app root behind a symlink (/var for /private/var on macOS) still gets one React in the client and the built server", async () => {
    const root = await linkedApp("react", ["react"], ["react-dom"], { "app/pages/index.jsx": REACT_PAGE }, true)
    roots.push(root, realPath(root))
    expect(realPath(root)).not.toBe(root)
    const { client, html, status } = await buildAndServe(root)
    expect(status).toBe(200)
    expect(html).toContain("Count <!-- -->42")
    expect(copiesOf(client, "react")).toEqual([realPath(join(root, "node_modules/react"))])
  }, 60_000)

  test("react: the app's React is the file the resolver gives from a linked adapter", async () => {
    const root = await linkedApp("react", ["react"], ["react-dom"], {})
    roots.push(root)
    const link = join(root, "node_modules/@hamur/adapter-react")
    const resolved = await resolvePeer(root, "react", { target: "bun" })
    if (process.platform === "win32")
      console.log(
        `linked adapter: isSymbolicLink ${(await lstat(link)).isSymbolicLink()}, realpath ${realPath(link)}, ` +
          `react from it ${Bun.resolveSync("react", realPath(link))}, react of the app ${resolved}`,
      )
    expect(resolved).toStartWith(realPath(join(root, "node_modules/react")) + sep)
  }, 60_000)

  test("preact: the client bundle holds one Preact, the app's, and the built server renders a hook", async () => {
    const root = await linkedApp("preact", ["preact"], ["preact-render-to-string"], {
      "app/pages/index.jsx": `import { useState } from "preact/hooks";\n\nexport default function Home() {\n  const [count] = useState(41);\n  return <main><h1>Count {count + 1}</h1></main>;\n}\n`,
    })
    roots.push(root)
    const { client, html, status } = await buildAndServe(root)
    expect(status).toBe(200)
    expect(html).toContain("Count 42")
    expect(copiesOf(client, "preact")).toEqual([realPath(join(root, "node_modules/preact"))])
  }, 60_000)
})

describe("hamur dev with a linked react adapter", () => {
  let root: string
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
  let base: string
  let output = ""

  beforeAll(async () => {
    root = await linkedApp("react", ["react"], ["react-dom"], { "app/pages/index.jsx": REACT_PAGE })
    const port = freePort()
    base = `http://localhost:${port}`
    proc = track(
      Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
        env: cliEnv(),
        cwd: root,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    const decoder = new TextDecoder()
    for (const stream of [proc.stdout, proc.stderr])
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    for (let i = 0; i < 300 && !output.includes("Local:"); i++) await Bun.sleep(100)
    expect(output).toContain("Local:")
  }, 40_000)

  afterAll(async () => {
    if (proc) await stopProcess(proc)
    await rm(root, { recursive: true, force: true })
  })

  test("SSR renders a hook and the client bundle holds only the app's React", async () => {
    const response = await fetch(base, { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("Count <!-- -->42")
    const { source } = await clientBundle(base, "react.development.js")
    const copies = new Set([...source.matchAll(/"([^"]*)\/cjs\/react\.development\.js"/g)].map((match) => match[1]))
    expect([...copies]).toEqual(["node_modules/react"])
  }, 30_000)
})
