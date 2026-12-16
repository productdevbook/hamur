import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdir, readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { DETECTION, getPreset, runtimeName, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "static/robots.txt": "User-agent: *\n",
}

const config = (preset: string, extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}"${extra} }));`
const list = async (dir: string) =>
  (await readdir(dir, { recursive: true })).map((entry) => entry.split("\\").join("/")).toSorted()

describe("the github-pages preset", () => {
  let app: FakeApp
  let based: FakeApp

  beforeAll(async () => {
    app = await createApp(FILES, config("github-pages"))
    based = await createApp(FILES, config("github-pages", `, app: { baseURL: "/r/" }`))
    await build(await createContext({ rootDir: based.root }))
  }, 60_000)

  afterAll(async () => {
    await app.cleanup()
    await based.cleanup()
  })

  test("GITHUB_PAGES together with GITHUB_ACTIONS selects it; either alone and GITLAB_CI select nothing", () => {
    expect(selectPreset({ GITHUB_PAGES: "true", GITHUB_ACTIONS: "true" })).toBe("github-pages")
    expect(selectPreset({ GITHUB_ACTIONS: "true" })).toBe("bun")
    expect(selectPreset({ GITHUB_PAGES: "true" })).toBe("bun")
    expect(selectPreset({ GITLAB_CI: "true" })).toBe("bun")
    expect(runtimeName("github-pages")).toBe("static")
    expect(getPreset("github-pages").serveStatic).toBe(false)
  })

  test("the output is the static output with .nojekyll and 404.html", async () => {
    const files = await list(join(based.root, ".output/public"))
    expect(files).toEqual(expect.arrayContaining([".nojekyll", "404.html", "index.html"]))
    expect(await Bun.file(join(based.root, ".output/public/.nojekyll")).text()).toBe("")
  })

  test('with app.baseURL "/r/" the asset URLs start with /r/_hamur/', async () => {
    const html = await Bun.file(join(based.root, ".output/public/index.html")).text()
    const urls = [...html.matchAll(/(?:src|href)="([^"]*_hamur\/[^"]*)"/g)].map((match) => match[1]!)
    expect(urls.length).toBeGreaterThan(0)
    expect(urls.every((url) => url.startsWith("/r/_hamur/"))).toBe(true)
  })

  test("an unset app.baseURL under GITHUB_REPOSITORY=o/r logs the project site path and changes nothing", async () => {
    const before = process.env.GITHUB_REPOSITORY
    process.env.GITHUB_REPOSITORY = "o/r"
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      await build(await createContext({ rootDir: app.root }))
      expect(log.mock.calls.map(([line]) => String(line))).toContain(
        '[hamur] app.baseURL is "/"; a project site is served under "/r/"',
      )
      const html = await Bun.file(join(app.root, ".output/public/index.html")).text()
      expect(html).not.toContain("/r/_hamur/")
    } finally {
      log.mockRestore()
      if (before === undefined) delete process.env.GITHUB_REPOSITORY
      else process.env.GITHUB_REPOSITORY = before
    }
  })

  test("a set app.baseURL logs nothing about the project site", async () => {
    process.env.GITHUB_REPOSITORY = "o/r"
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      await build(await createContext({ rootDir: based.root }))
      expect(
        log.mock.calls.map(([line]) => String(line)).some((line) => line.includes("a project site is served")),
      ).toBe(false)
    } finally {
      log.mockRestore()
      delete process.env.GITHUB_REPOSITORY
    }
  })
})

describe("the gitlab-pages preset", () => {
  const apps: FakeApp[] = []
  const make = async (extra: string, files: Record<string, string> = FILES) => {
    const app = await createApp(files, config("gitlab-pages", extra))
    apps.push(app)
    return app
  }

  afterAll(async () => {
    for (const app of apps) await app.cleanup()
  })

  test("no environment selects it, GITLAB_CI included", () => {
    expect(selectPreset({ GITLAB_CI: "true", CI_PAGES_URL: "https://x.gitlab.io" })).toBe("bun")
    expect(DETECTION.some((row) => row.preset === "gitlab-pages")).toBe(false)
    expect(runtimeName("gitlab-pages")).toBe("static")
  })

  test("without gitlabPages.publicDir the output is the static output and public/ is not written", async () => {
    const app = await make(`, publicDir: "static"`)
    await build(await createContext({ rootDir: app.root }))
    expect(await list(join(app.root, ".output/public"))).toEqual(expect.arrayContaining(["index.html", "404.html"]))
    expect(await Bun.file(join(app.root, "public/index.html")).exists()).toBe(false)
  })

  test("gitlabPages.publicDir: true copies the output to <rootDir>/public/, and a second build replaces what Hamur wrote", async () => {
    const app = await make(`, publicDir: "static", gitlabPages: { publicDir: true }`)
    await build(await createContext({ rootDir: app.root }))
    expect(await Bun.file(join(app.root, "public/index.html")).text()).toContain("<h1>home</h1>")
    expect(await Bun.file(join(app.root, "public/robots.txt")).exists()).toBe(true)
    await Bun.write(join(app.root, "public/stale.txt"), "old")
    await build(await createContext({ rootDir: app.root }))
    expect(await Bun.file(join(app.root, "public/stale.txt")).exists()).toBe(false)
    expect(await Bun.file(join(app.root, "public/index.html")).exists()).toBe(true)
  })

  test("a public/ that Hamur did not write is refused and kept", async () => {
    const app = await make(`, publicDir: "static", gitlabPages: { publicDir: true }`)
    await mkdir(join(app.root, "public"), { recursive: true })
    await Bun.write(join(app.root, "public/mine.txt"), "mine")
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      `HAMUR_E2144 gitlabPages.publicDir would overwrite ${join(app.root, "public")}, which Hamur did not write; move or remove it`,
    )
    expect(await Bun.file(join(app.root, "public/mine.txt")).text()).toBe("mine")
  })

  test("a publicDir that is <rootDir>/public is refused before anything is written", async () => {
    const app = await make(`, gitlabPages: { publicDir: true }`, {
      "app/pages/index.ts": FILES["app/pages/index.ts"],
      "public/robots.txt": "mine",
    })
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      "HAMUR_E2144 gitlabPages.publicDir would overwrite the app's public/; set publicDir in hamur.config.ts to another folder",
    )
    expect(await Bun.file(join(app.root, "public/robots.txt")).text()).toBe("mine")
    expect(await Bun.file(join(app.root, "public/index.html")).exists()).toBe(false)
  })

  test("gitlabPages must be an object of booleans", async () => {
    const bad = await make(`, gitlabPages: { publicDir: "yes", extra: 1 }`)
    await expect(createContext({ rootDir: bad.root })).rejects.toThrow(
      'Invalid config (hamur.config.ts):\n  gitlabPages.extra is not an option\n  gitlabPages.publicDir must be a boolean (got "yes")',
    )
    const notObject = await make(`, gitlabPages: true`)
    await expect(createContext({ rootDir: notObject.root })).rejects.toThrow("gitlabPages must be an object (got true)")
  })
})
