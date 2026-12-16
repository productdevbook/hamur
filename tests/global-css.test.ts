import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, writeDoorFiles, type ServedOutput, type FakeApp } from "./utils/app.ts"
import { freePort } from "./utils/ports.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"
import { posix } from "./utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const GLOBAL = ".global-mark{color:red}"
const PAGE = ".page-mark{color:blue}"
const DOC = `import { useGlobalCss } from "hamur/server";

export default (event) => {
  const links = useGlobalCss(event).map((href) => \`<link rel="stylesheet" href="\${href}">\`).join("");
  return new Response(\`<!DOCTYPE html><html><head>\${links}</head><body>doc</body></html>\`, { headers: { "content-type": "text/html" } });
};
`

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const linksOf = (html: string) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]!)

function files(): Record<string, string> {
  return {
    "app/global.css": GLOBAL,
    "app/plugins/styles.ts": `import "../global.css";\nexport default () => {};\n`,
    "app/pages/index.css": PAGE,
    "app/pages/index.ts": `import "./index.css";\nexport default () => "home";\n`,
    "GET /doc": DOC,
  }
}

const config = (preset: string, extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", app: { baseURL: "/base/", buildAssetsDir: "/_a/" }, ${extra} }));`

async function built(preset: string, extra?: string): Promise<FakeApp> {
  const app = await createApp(files(), config(preset, extra))
  cleanups.push(app.cleanup)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

test("bun preset: GET /base/doc links exactly manifest.css, each a text/css file with the global rule and not the page rule", async () => {
  const app = await built("bun")
  const manifest = JSON.parse(await Bun.file(join(app.root, ".output/server/manifest.json")).text()) as {
    css: string[]
  }
  expect(manifest.css.length).toBeGreaterThan(0)
  const served: ServedOutput = await serveOutput(app.root, "bun")
  cleanups.push(served.stop)
  const html = await (await fetch(`${served.origin}/base/doc`)).text()
  const links = linksOf(html)
  expect(links).toEqual(manifest.css)
  let css = ""
  for (const href of links) {
    expect(href.startsWith("/base/_a/")).toBe(true)
    const response = await fetch(new URL(href, served.origin))
    expect([response.status, response.headers.get("content-type")?.split(";")[0]]).toEqual([200, "text/css"])
    css += await response.text()
  }
  expect(css).toContain("global-mark")
  expect(css).not.toContain("page-mark")
}, 60_000)

test("static preset: the prerendered document links the same URLs and each is a file under .output/public", async () => {
  const app = await built("static", `routeRules: { "/doc": { prerender: true } },`)
  const manifest = JSON.parse(
    await Bun.file(join(app.root, ".output/server/manifest.json"))
      .text()
      .catch(() => "null"),
  ) as { css: string[] } | null
  const publicDir = join(app.root, ".output/public")
  const prerendered = (await readdir(publicDir, { recursive: true })).filter((file) =>
    /(^|\/)doc(\/index)?\.html$/.test(posix(file)),
  )
  expect(prerendered).toHaveLength(1)
  const links = linksOf(await Bun.file(join(publicDir, prerendered[0]!)).text())
  expect(links.length).toBeGreaterThan(0)
  if (manifest) expect(links).toEqual(manifest.css)
  for (const href of links) {
    expect(href.startsWith("/base/_a/")).toBe(true)
    const file = Bun.file(join(publicDir, href.slice("/base/".length)))
    expect(await file.exists()).toBe(true)
    expect(await file.text()).toContain("global-mark")
  }
}, 60_000)

test("hamur dev: GET /base/doc links the shell's stylesheets and follows a new rule without a restart", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-global-css-"))
  cleanups.push(() => rm(root, { recursive: true, force: true }))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { baseURL: "/base/" } }));\n`,
  )
  await writeDoorFiles(root, {
    ...files(),
    "app/pages/index.ts": `import "./index.css";\nexport default (): string => "home";\n`,
  })
  await linkPackages(root)
  const port = await freePort()
  const base = `http://localhost:${port}`
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr])
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  cleanups.push(async () => {
    await stopProcess(proc)
  })
  const until = async <T>(
    read: () => Promise<T>,
    done: (value: T) => boolean,
    what: string,
    ms = 30_000,
  ): Promise<T> => {
    const end = Date.now() + ms
    let last: T | undefined
    while (Date.now() < end) {
      try {
        last = await read()
        if (done(last)) return last
      } catch {}
      await Bun.sleep(100)
    }
    throw new Error(`Timed out waiting for ${what}; last ${JSON.stringify(last)}\n${output}`)
  }
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
  )

  const shellLinks = async () =>
    [
      ...(await (await fetch(`${base}/_hamur/shell`)).text()).matchAll(
        /<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"|<link[^>]*href="([^"]+)"[^>]*rel="stylesheet"/g,
      ),
    ].map((match) => (match[1] ?? match[2])!)
  const docLinks = async () => linksOf(await (await fetch(`${base}/base/doc`)).text())
  const sheets = async (links: string[]) =>
    (
      await Promise.all(
        links.map(async (href) => {
          const response = await fetch(new URL(href, base))
          expect([response.status, response.headers.get("content-type")?.split(";")[0]]).toEqual([200, "text/css"])
          return response.text()
        }),
      )
    ).join("\n")

  const links = await until(docLinks, (found) => found.length > 0, "the document's stylesheet links")
  expect(links).toEqual(await shellLinks())
  expect(await sheets(links)).toContain("global-mark")

  await writeFile(join(root, "app/global.css"), `${GLOBAL}\n.later-mark{color:green}`)
  const css = await until(
    async () => sheets(await docLinks()),
    (text) => text.includes("later-mark"),
    "the new rule",
    15_000,
  )
  expect(css).toContain("global-mark")
}, 90_000)
