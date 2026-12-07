import { afterAll, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { run } from "./index.ts"

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const LONG = "A description that is comfortably between fifty and one hundred sixty characters long."

function page(
  parts: {
    title?: string
    description?: string
    lang?: boolean
    canonical?: boolean
    body?: string
    head?: string
  } = {},
): string {
  const { title = "T", description = LONG, lang = true, canonical = true, body = "<h1>Hi</h1>", head = "" } = parts
  return `<!doctype html><html${lang ? ' lang="en"' : ""}><head>${title === "" ? "" : `<title>${title}</title>`}${description === "" ? "" : `<meta name="description" content="${description}">`}${canonical ? '<link rel="canonical" href="https://x.test/">' : ""}${head}</head><body>${body}</body></html>`
}

async function site(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-seo-audit-"))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    const file = join(root, ".output/public", name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  return root
}

async function audit(root: string, ...flags: string[]) {
  const out: string[] = []
  const err: string[] = []
  const fetchSpy = spyOn(globalThis, "fetch")
  const writers = { log: console.log, info: console.info, debug: console.debug }
  const code = await run(["seo", "audit", root, ...flags], {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  })
  Object.assign(console, writers)
  const fetched = fetchSpy.mock.calls.length
  fetchSpy.mockRestore()
  return { code, out: out.join("\n"), err: err.join("\n"), fetched }
}

test("no prerendered HTML exits 1 with the message", async () => {
  const r = await audit(await site({ "404.html": page(), "200.html": page() }))
  expect(r.code).toBe(1)
  expect(r.err).toContain("No prerendered HTML in .output/public; run hamur generate first")
})

test("a clean site prints the count and exits 0, even with --strict", async () => {
  const root = await site({
    "index.html": page({ title: "Home", description: `${LONG} home` }),
    "a/index.html": page({ title: "A", description: `${LONG} a` }),
    "b.html": page({ title: "B", description: `${LONG} b` }),
  })
  const r = await audit(root, "--strict")
  expect(r.out).toBe("hamur seo audit: 3 pages, 0 findings")
  expect(r.code).toBe(0)
})

test("duplicate titles are one finding at the first page; exit 0, --strict exits 1, --format json has the report as its result, no fetch", async () => {
  const root = await site({
    "a.html": page({ title: "X", description: `${LONG} a` }),
    "b/index.html": page({ title: "X", description: `${LONG} b` }),
  })
  const plain = await audit(root)
  expect(plain.out).toBe('hamur seo audit: 2 pages, 1 finding\nduplicate title "X" on /a, /b')
  expect(plain.code).toBe(0)
  expect((await audit(root, "--strict")).code).toBe(1)
  const json = await audit(root, "--format", "json")
  const document = JSON.parse(json.out)
  expect(document.result).toEqual({ pages: 2 })
  expect(document.diagnostics).toMatchObject([
    { severity: "warning", code: "HAMUR_W0242", message: 'duplicate title "X" on /a, /b' },
  ])
  expect(json.fetched).toBe(0)
})

test("every other rule reports its message", async () => {
  const root = await site({
    "index.html": page({
      title: "",
      description: "",
      lang: false,
      canonical: false,
      body: '<img src="/x.png"><img src="/d.png" alt=""><h1>a</h1><h1>b</h1>',
    }),
    "short.html": page({ title: "S", description: "too short" }),
    "dupe-a.html": page({ title: "D1", description: LONG }),
    "dupe-b.html": page({ title: "D2", description: LONG }),
  })
  const r = await audit(root, "--format", "json")
  const found = new Map<string, string>(
    (JSON.parse(r.out).diagnostics as Array<{ code: string; message: string }>).map((d) => [d.code, d.message]),
  )
  expect(found.get("HAMUR_W0240")).toBe("/ has no <title>")
  expect(found.get("HAMUR_W0241")).toBe("/ has no meta description")
  expect(found.get("HAMUR_W0245")).toBe("/ has no <html lang>")
  expect(found.get("HAMUR_W0246")).toBe("/ has no canonical link")
  expect(found.get("HAMUR_W0247")).toBe('/: <img src="/x.png"> has no alt')
  expect(found.get("HAMUR_W0248")).toBe("/ has 2 <h1> elements; a page has one")
  expect(found.get("HAMUR_W0244")).toBe("/short description is 9 characters; keep it between 50 and 160")
  expect(found.get("HAMUR_W0243")).toBe(`duplicate description "${LONG}" on /dupe-a, /dupe-b`)
})

test("the same image without alt twice is one finding everywhere: the heading, the diagnostics, the counts and --strict", async () => {
  const root = await site({ "index.html": page({ body: '<h1>a</h1><img src="/logo.png"><img src="/logo.png">' }) })
  const json = JSON.parse((await audit(root, "--format", "json")).out)
  expect(json.diagnostics).toHaveLength(1)
  expect(json.counts.warnings).toBe(1)
  const strict = await audit(root, "--strict")
  expect(strict.out).toContain("1 finding")
  expect(strict.code).toBe(1)
})

test("a noindex page listed in sitemap.xml is a finding; redirect pages are skipped", async () => {
  const root = await site({
    "index.html": page({ title: "Home" }),
    "hidden.html": page({
      title: "Hidden",
      description: `${LONG} h`,
      head: '<meta name="robots" content="noindex, follow">',
    }),
    "old.html": '<html><head><meta http-equiv="refresh" content="0;url=/"></head></html>',
    "sitemap.xml": "<urlset><url><loc>https://x.test/</loc></url><url><loc>https://x.test/hidden</loc></url></urlset>",
  })
  const r = await audit(root, "--format", "json")
  const document = JSON.parse(r.out)
  expect(document.result).toEqual({ pages: 2 })
  expect(document.diagnostics).toMatchObject([
    { code: "HAMUR_W0249", message: "/hidden is noindex and listed in sitemap.xml" },
  ])
})

test("a finding names the source file of the page whose pattern matches its path, from .hamur/routes.json", async () => {
  const root = await site({
    "index.html": page({ title: "Home", description: `${LONG} home` }),
    "blog/hello.html": page({ title: "", description: `${LONG} hello` }),
    "about.html": page({ title: "", description: `${LONG} about` }),
  })
  await mkdir(join(root, ".hamur"), { recursive: true })
  await writeFile(
    join(root, ".hamur/routes.json"),
    JSON.stringify({
      version: 1,
      pages: [
        { name: "index", path: "/", file: "app/pages/index.tsx" },
        { name: "blog-slug", path: "/blog/:slug", file: "app/pages/blog/[slug].tsx" },
      ],
      server: [],
    }),
  )
  const document = JSON.parse((await audit(root, "--format", "json")).out)
  expect(
    (document.diagnostics as Array<{ message: string; file?: string }>).map(({ message, file }) => [message, file]),
  ).toEqual([
    ["/about has no <title>", undefined],
    ["/blog/hello has no <title>", "app/pages/blog/[slug].tsx"],
  ])

  await rm(join(root, ".hamur"), { recursive: true })
  const without = JSON.parse((await audit(root, "--format", "json")).out)
  expect((without.diagnostics as Array<{ file?: string }>).every((d) => d.file === undefined)).toBe(true)
})

test("github writes one ::warning per finding with its code, and agent counts them", async () => {
  const root = await site({
    "a.html": page({ title: "X", description: `${LONG} a` }),
    "b.html": page({ title: "X", description: `${LONG} b`, lang: false }),
  })
  const github = await audit(root, "--format", "github")
  expect(github.err.split("\n").filter((line) => line.startsWith("::warning title=HAMUR_W0245"))).toHaveLength(1)
  expect(github.err.split("\n").filter((line) => line.startsWith("::warning"))).toHaveLength(2)
  const agent = await audit(root, "--format", "agent", "--strict")
  expect(agent.code).toBe(1)
  expect(agent.out.split("\n")[0]).toBe("hamur seo audit: failed. 2 warnings. 2 pages.")
})
