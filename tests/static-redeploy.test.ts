import { afterAll, expect, test } from "bun:test"
import { join } from "node:path"
import { parse } from "../packages/hamur/src/shared/serialize.ts"
import { createApp, freePort, type FakeApp } from "./utils/app.ts"
import { track } from "./utils/processes.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const REPO = join(import.meta.dir, "..")
const BIN = join(REPO, "packages/hamur/bin/hamur.ts")
const apps: FakeApp[] = []
afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
})

async function generate(root: string, value: string): Promise<void> {
  const child = Bun.spawn([process.execPath, BIN, "generate", root], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, C201_VALUE: value },
  })
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  if (code !== 0) throw new Error(`hamur generate exited with ${code}:\n${out}\n${err}`)
}

const inlineBuildId = async (root: string) => {
  const html = await Bun.file(join(root, ".output/public/news/index.html")).text()
  const payload = parse(
    html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!,
  ) as { buildId: string }
  return payload.buildId
}

/** The paths of the `_headers` blocks that set `Cache-Control`; the security headers block of `/*` sets none. */
const cachingPaths = (text: string) =>
  text
    .split(/\n(?=\S)/)
    .filter((block) => !block.startsWith("#") && /^\s+cache-control:/im.test(block))
    .map((block) => block.split("\n")[0]!.trim())
const globMatches = (glob: string, path: string) =>
  new RegExp(
    `^${glob
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}$`,
  ).test(path)

test("a redeploy with new data keeps the payload URL, serves the new data and revalidates it", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/news">news</a>';`,
      "app/pages/news.ts": `import { loadNews } from "#server";\nimport { read } from "hamur/app";\nexport const reads = { latest: read(loadNews) };\nexport default () => "<h1>news</h1>";`,
      "server/index.ts": `export { loadNews } from "./news.ts";`,
      "server/news.ts": `import { defineHandler } from "hamur/server";\nexport const loadNews = defineHandler({ method: "GET", handler: () => ({ value: process.env.C201_VALUE }) });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  apps.push(app)
  const file = Bun.file(join(app.root, ".output/public/news/_payload.json"))

  await generate(app.root, "first")
  const firstId = await inlineBuildId(app.root)
  expect(firstId).toMatch(/^[0-9a-f]{16}$/)
  expect((parse(await file.text()) as { reads: { news: { latest: { value: string } } } }).reads.news.latest.value).toBe(
    "first",
  )

  await generate(app.root, "second")
  const secondId = await inlineBuildId(app.root)
  expect(secondId).toBe(firstId)
  const body = parse(await Bun.file(join(app.root, ".output/public/news/_payload.json")).text()) as {
    reads: { news: { latest: { value: string } } }
    buildId: string
  }
  expect(body.reads.news.latest.value).toBe("second")
  expect(body.buildId).toBe(secondId)

  const headers = await Bun.file(join(app.root, ".output/public/_headers")).text()
  for (const path of ["/news/_payload.json", "/_payload.json"])
    expect(cachingPaths(headers).filter((glob) => globMatches(glob, path))).toEqual([])

  const port = freePort()
  const preview = track(
    Bun.spawn([process.execPath, BIN, "preview", app.root, "--port", String(port), "--host", "127.0.0.1"], {
      cwd: app.root,
      stdout: "ignore",
      stderr: "ignore",
      env: { ...process.env, NODE_ENV: "production" },
    }),
  )
  try {
    const url = `http://127.0.0.1:${port}/news/_payload.json?_b=${secondId}`
    let response: Response | undefined
    for (let i = 0; i < 200 && !response; i++) {
      response = await fetch(url).catch(() => undefined)
      if (!response) await Bun.sleep(25)
    }
    expect(response!.status).toBe(200)
    expect(response!.headers.get("cache-control")).toBe("max-age=0, must-revalidate")
    expect(response!.headers.get("cache-control")).not.toContain("immutable")
    const etag = response!.headers.get("etag")
    expect(etag).toBeTruthy()
    expect(
      (parse(await response!.text()) as { reads: { news: { latest: { value: string } } } }).reads.news.latest.value,
    ).toBe("second")
    const again = await fetch(url, { headers: { "if-none-match": etag! } })
    expect(again.status).toBe(304)
  } finally {
    await stopProcess(preview)
  }
}, 120_000)
