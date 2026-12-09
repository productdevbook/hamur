import { beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { docsEntries } from "./build/docs-loader.ts"
import { withPresetTier } from "./build/preset-tiers.ts"

const docsSite = import.meta.dir
const repo = join(docsSite, "../..")
const origin = "https://server.hamur.dev"

let paths: string[] = []

/** The routes `hamur generate` wrote: each `index.html` below `.output/public` is the route of its folder. */
async function generatedPaths(): Promise<string[]> {
  const generate = Bun.spawn([process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), "generate", docsSite], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(generate.stdout).text(),
    new Response(generate.stderr).text(),
    generate.exited,
  ])
  if (code !== 0) throw new Error(`hamur generate apps/web exited with ${code}\n${stdout}${stderr}`)
  const files = await readdir(join(docsSite, ".output/public"), { recursive: true })
  return files
    .map((file) => file.split("\\").join("/"))
    .filter((file) => file === "index.html" || file.endsWith("/index.html"))
    .map((file) => `/${file.slice(0, -"index.html".length).replace(/\/$/, "")}`)
    .sort()
}

const output = (file: string) => Bun.file(join(docsSite, ".output/public", file)).text()
const pageFile = (path: string) => (path === "/" ? "index.html" : `${path.slice(1)}/index.html`)
const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0

beforeAll(async () => {
  paths = await generatedPaths()
}, 600_000)

test("hamur generate writes the same list of paths as the Markdown renderer it replaced", async () => {
  const expected = (await Bun.file(join(docsSite, "test/paths.txt")).text()).split("\n").filter(Boolean)
  expect(paths).toEqual(expected)
}, 600_000)

test("the sitemap lists every page of the build, each once, and robots.txt points at it", async () => {
  const locs = [...(await output("sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!)
  const listed = locs.map((loc) => new URL(loc).pathname.replace(/(.)\/$/, "$1"))
  expect(new Set(locs).size).toBe(locs.length)
  expect(locs.every((loc) => loc.startsWith(`${origin}/`))).toBe(true)
  expect([...listed].sort()).toEqual(paths)
  expect(await output("robots.txt")).toContain(`Sitemap: ${origin}/sitemap.xml`)
}, 600_000)

test("every page has one canonical link and one of og:title, og:description, og:url and twitter:card", async () => {
  for (const path of paths) {
    const html = await output(pageFile(path))
    const at = `${path}: `
    expect(at + count(html, /<link\b[^>]*\brel="canonical"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:title"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:description"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bproperty="og:url"/g)).toBe(`${at}1`)
    expect(at + count(html, /<meta\b[^>]*\bname="twitter:card"/g)).toBe(`${at}1`)
  }
}, 600_000)

const isErrorCode = (path: string) => /^\/errors\/[^/]+$/.test(path)

async function listedPaths(): Promise<string[]> {
  return [...(await output("llms.txt")).matchAll(/^- \[.*\]\(https:\/\/server\.hamur\.dev(\/[^)]*)\)/gm)].map(
    (match) => match[1]!,
  )
}

test("llms.txt links every page of the build except /errors/<code>, each once", async () => {
  const text = await output("llms.txt")
  expect(text.startsWith("# Hamur\n\n> ")).toBe(true)
  const listed = await listedPaths()
  expect(new Set(listed).size).toBe(listed.length)
  const entries = (await docsEntries(docsSite)).map((entry) => entry.path).filter((path) => !isErrorCode(path))
  expect([...listed].sort()).toEqual([...entries].sort())
  expect(paths.filter((path) => !isErrorCode(path) && !entries.includes(path))).toEqual(["/", "/roadmap"])
  expect(text).toMatch(/^## Guide$/m)
  expect(text).toMatch(/^- \[Getting started\]\(https:\/\/server\.hamur\.dev\/getting-started\): .+\.$/m)
}, 600_000)

test("/getting-started.md is the page with its includes resolved, and every content page has a Markdown copy", async () => {
  const entries = await docsEntries(docsSite)
  const page = entries.find((entry) => entry.path === "/getting-started")!
  expect(page.body).not.toMatch(/^@include /m)
  expect(await output("getting-started.md")).toBe(page.body)
  for (const entry of entries)
    expect(await Bun.file(join(docsSite, ".output/public", `${entry.path.slice(1)}.md`)).exists()).toBe(true)
}, 600_000)

test("llms-full.txt holds each listed page once, in the order of llms.txt", async () => {
  const bodies = new Map(
    (await docsEntries(docsSite)).map((entry) => [entry.path, withPresetTier(entry.body, entry.path).trimEnd()]),
  )
  const listed = await listedPaths()
  expect(await output("llms-full.txt")).toBe(`${listed.map((path) => bodies.get(path)).join("\n\n---\n\n")}\n`)
}, 600_000)

test("an HTML page links its Markdown copy", async () => {
  const links = (await output(pageFile("/getting-started")))
    .match(/<link\b[^>]*>/g)!
    .filter((tag) => /\brel="alternate"/.test(tag) && /\btype="text\/markdown"/.test(tag))
  expect(links).toHaveLength(1)
  expect(links[0]).toMatch(/\bhref="https:\/\/server\.hamur\.dev\/getting-started\.md"/)
}, 600_000)
