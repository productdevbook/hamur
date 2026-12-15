import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm, symlink, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"
import { generate } from "../../../packages/hamur/src/cli/commands/build.ts"
import { textOutput } from "../../utils/cli-output.ts"

const REPO = join(import.meta.dir, "../../..")
let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-fixture-static-error-react-"))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(REPO, "packages/hamur"), join(root, "node_modules/hamur"))
  await symlink(join(REPO, "packages/adapter-react"), join(root, "node_modules/@hamur/adapter-react"))
  for (const name of await readdir(join(REPO, "packages/adapter-react/node_modules"))) {
    if (name !== "@hamur" && name !== "hamur" && !name.startsWith("."))
      await symlink(join(REPO, "packages/adapter-react/node_modules", name), join(root, "node_modules", name))
  }
  const warn = console.warn
  console.warn = () => {}
  try {
    await generate.run({ root, values: {}, positionals: [], debug: false, config: {}, out: textOutput() })
  } finally {
    console.warn = warn
  }
})

afterAll(() => rm(root, { recursive: true, force: true }))

const read = (path: string) => Bun.file(join(root, ".output/public", path)).text()
const payload = (html: string) =>
  parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!) as Record<
    string,
    any
  >
const title = (html: string) => html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1]

function expectClean(html: string) {
  expect(html).not.toMatch(/\n\s+at /)
  expect(html).not.toMatch(/\.[cm]?[jt]sx?:\d+/)
  expect(html).not.toContain("__hamur_prerender_404__")
  expect(html).not.toContain("<pre")
  expect(JSON.stringify(payload(html))).not.toMatch(/stack|__hamur_prerender_404__/)
}

test("404.html is a neutral 404 even when a catch-all route and its loader would match", async () => {
  const html = await read("404.html")
  expectClean(html)
  expect(payload(html).error).toEqual({ status: 404, message: "Not Found", url: "/" })
  expect(html).toMatch(/<h1[^>]*>404<\/h1>/)
  expect(html).not.toContain("No page at")
})

test("404.html carries the app head: the title and the configured titleTemplate", async () => {
  expect(title(await read("404.html"))).toBe("404 Not Found | Static errors")
})

test("200.html is the SPA shell without a stack or the placeholder path", async () => {
  const html = await read("200.html")
  expectClean(html)
  expect(title(html)).toBe("Home | Static errors")
  expect(payload(html).serverRendered).toBe(false)
})

test("the crawl wrote the linked pages", async () => {
  expect(await read("about/index.html")).toContain("<h1>About</h1>")
})
