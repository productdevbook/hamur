import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let root: string | undefined
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  if (root) await rm(root, { recursive: true, force: true })
})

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

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

const SCAN_MODULE = `import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineModule, addBunPlugin } from "hamur/kit";

const pages = join(import.meta.dir, "../app/pages");
export default defineModule({
  meta: { name: "scan-css" },
  setup() {
    addBunPlugin({
      name: "scan-css",
      setup(build) {
        build.onLoad({ filter: /scan\\.css$/ }, () => {
          const names = new Set(readdirSync(pages).flatMap((file) => readFileSync(join(pages, file), "utf8").match(/scan-[a-z]+/g) ?? []));
          return { contents: [...names].map((name) => \`.\${name}{--\${name}:1}\`).join("\\n"), loader: "css" };
        });
      },
    }, { server: false });
  },
});
`

const page = (name: string) =>
  `import "../scan.css";\n\nexport default (): string => '<main class="${name}">styled</main>';\n`

test("a class added to a page reaches the CSS a client plugin generates from the sources, without a restart", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-source-css-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import scanCss from "./modules/scan-css.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [scanCss()] }));\n`,
  )
  await Bun.$`mkdir -p ${join(root, "modules")}`
  await writeFile(join(root, "modules/scan-css.ts"), SCAN_MODULE)
  await writeFile(join(root, "app/scan.css"), "")
  await writeFile(join(root, "app/pages/styled.ts"), page("scan-one"))
  await linkPackages(root)
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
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
    30_000,
  )

  const stylesheets = async () => {
    const shell = await (await fetch(`${base}/_hamur/shell`)).text()
    const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
    return (
      await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
    ).join("\n")
  }
  expect((await fetch(`${base}/styled`, { headers: { accept: "text/html" } })).status).toBe(200)
  await until(stylesheets, (css) => css.includes("--scan-one"), "the generated CSS")

  const pid = proc.pid
  await writeFile(join(root, "app/pages/styled.ts"), page("scan-one scan-two"))
  const css = await until(stylesheets, (text) => text.includes("--scan-two"), "the class added to the page", 10_000)
  expect(css).toContain("--scan-one")
  expect(proc.pid).toBe(pid)
  expect(proc.exitCode).toBeNull()
}, 60_000)
