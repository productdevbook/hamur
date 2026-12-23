import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { join } from "node:path"

const docsSite = import.meta.dir
const repo = join(docsSite, "../..")
const BANNER = "You are reading the docs for Hamur 1.x; the latest is 2.x"

const NEW_ONLY = "content/17-new-only.md"
const OLD_ONLY = "content/17-old-only.md"
const REMOVED_IN_OLDER = "content/11.65-maintenance-mode.md"

let work = ""
let app = ""
let latestRoot = ""
let merged = ""
let single = ""

/** A copy of the real `content` and `samples` in `root`, with the pages of `remove` taken out and the pages of `add` written. */
async function write(root: string, add: Record<string, string>, remove: string[] = []): Promise<void> {
  await rm(join(root, "content"), { recursive: true, force: true })
  await rm(join(root, "samples"), { recursive: true, force: true })
  await cp(join(docsSite, "content"), join(root, "content"), { recursive: true })
  await cp(join(docsSite, "samples"), join(root, "samples"), { recursive: true })
  for (const name of remove) await rm(join(root, name))
  for (const [name, text] of Object.entries(add)) await Bun.write(join(root, name), text)
}

async function build(args: string[]): Promise<void> {
  const run = Bun.spawn([process.execPath, join(docsSite, "scripts/build.ts"), ...args, "--root", app], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  if (code !== 0) throw new Error(`scripts/build.ts ${args.join(" ")} exited with ${code}\n${stdout}${stderr}`)
}

const page = (path: string) => Bun.file(join(merged, path, "index.html")).text()
const text = (html: string) => html.replace(/<[^>]*>/g, "")
const files = async (dir: string) => (await readdir(dir, { recursive: true })).map((file) => file.split("\\").join("/"))

beforeAll(async () => {
  work = await mkdtemp(join(docsSite, "test/versions-"))
  app = join(work, "app")
  latestRoot = join(work, "latest")
  merged = join(work, "merged")
  single = join(work, "single")
  await mkdir(app)
  await mkdir(latestRoot)
  for (const name of [
    "app",
    "build",
    "data",
    "lib",
    "public",
    "server",
    "hamur.config.ts",
    "tsconfig.json",
    "content.config.ts",
    "package.json",
  ])
    await cp(join(docsSite, name), join(app, name), { recursive: true })
  const latestPages = { [NEW_ONLY]: "# New\n\nOnly in 2.\n" }
  await write(latestRoot, latestPages)

  await write(app, latestPages)
  await build(["--major", "2"])
  await cp(join(app, ".output/public"), single, { recursive: true })
  await cp(join(app, ".output/public"), merged, { recursive: true })

  await write(app, { [OLD_ONLY]: "# Old\n\nOnly in 1.\n" }, [REMOVED_IN_OLDER])
  await build(["--major", "1", "--latest", "2", "--latest-root", latestRoot])
  await cp(join(app, ".output/public/v1"), join(merged, "v1"), { recursive: true })
}, 1_800_000)

afterAll(() => rm(work, { recursive: true, force: true }))

test("two majors write two trees, the latest at the root and the older under /v1/", async () => {
  expect(await Bun.file(join(merged, "new-only/index.html")).exists()).toBe(true)
  expect(await Bun.file(join(merged, "v1/old-only/index.html")).exists()).toBe(true)
  expect(await Bun.file(join(merged, "v1/index.html")).exists()).toBe(true)
  expect(await Bun.file(join(merged, "old-only/index.html")).exists()).toBe(false)
  expect(await Bun.file(join(merged, "maintenance-mode/index.html")).exists()).toBe(true)
  expect(await Bun.file(join(merged, "v1/maintenance-mode/index.html")).exists()).toBe(false)
})

test("the banner is on every page of the older major and on none of the latest", async () => {
  // 200.html is the client shell and roadmap/ a redirect, which carry no page layout.
  for (const file of (await files(merged)).filter((file) => file.endsWith("index.html"))) {
    const html = await Bun.file(join(merged, file)).text()
    if (file === "roadmap/index.html") continue
    expect(`${file}: ${text(html).includes(BANNER)}`).toBe(`${file}: ${file.startsWith("v1/")}`)
  }
})

test("the banner links the same page in the latest major, or its root when the page is gone", async () => {
  expect(await page("v1/routing")).toContain('<a href="/routing">the latest is 2.x</a>')
  expect(await page("v1/old-only")).toContain('<a href="/">the latest is 2.x</a>')
})

test("the sitemap lists the latest major only", async () => {
  const locs = [...(await Bun.file(join(merged, "sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1]!,
  )
  expect(locs.some((loc) => loc.endsWith("/new-only"))).toBe(true)
  expect(locs.some((loc) => loc.includes("/v1") || loc.endsWith("/old-only"))).toBe(false)
  expect(await Bun.file(join(merged, "v1/sitemap.xml")).exists()).toBe(false)
})

test("a build of the only major writes one tree and no banner", async () => {
  const names = await files(single)
  expect(names.some((name) => name.startsWith("v1/") || name.startsWith("v2/"))).toBe(false)
  for (const file of names.filter((name) => name.endsWith(".html")))
    expect(text(await Bun.file(join(single, file)).text())).not.toContain("You are reading the docs")
})
