import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildPage, checkRouteTable, refusalNeedsOf, scanPages, scanRootNotFound } from "./pages.ts"
import type { RouteRecord } from "./types.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

async function pages(files: string[]): Promise<{ dir: string; routes: RouteRecord[] }> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
  dirs.push(dir)
  for (const file of files) {
    await mkdir(join(dir, file, ".."), { recursive: true })
    await writeFile(join(dir, file), "")
  }
  return { dir, routes: await scanPages({ pagesDir: dir, extensions: [".tsx", ".jsx"] }) }
}

function flat(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((r) => [r, ...flat(r.children)])
}

const table: Array<[file: string, path: string, name: string, groups?: string[]]> = [
  ["index.tsx", "/", "index"],
  ["about.tsx", "/about", "about"],
  ["blog/index.tsx", "/blog", "blog"],
  ["blog/[slug].tsx", "/blog/:slug", "blog-slug"],
  ["blog/[slug]/comments.tsx", "/blog/:slug/comments", "blog-slug-comments"],
  ["users/[[id]].tsx", "/users/:id?", "users-id"],
  ["docs/[...path].tsx", "/docs/**:path", "docs-path"],
  ["files/[[...path]].tsx", "/files/**:path?", "files-path"],
  ["(marketing)/pricing.tsx", "/pricing", "pricing", ["marketing"]],
  ["(admin)/users.tsx", "/users", "users", ["admin"]],
  ["(a)/(b)/x.tsx", "/x", "x", ["a", "b"]],
  ["docs/(g)/intro.tsx", "/docs/intro", "docs-intro", ["g"]],
  ["shop/[category]-[id].tsx", "/shop/:category-:id", "shop-category-id"],
  ["[...slug].tsx", "/**:slug", "slug"],
  ["smileys/[x+3a]-[x+29].tsx", "/smileys/\\:-)", "smileys-x+3a-x+29"],
  ["sitemap[.]xml.tsx", "/sitemap.xml", "sitemap.xml"],
  ["foo[.]error.tsx", "/foo.error", "foo.error"],
  ["[x+40]sidebar/index.tsx", "/@sidebar", "x+40sidebar"],
  ["[[lang]]-docs.tsx", "/:lang?-docs", "lang-docs"],
  ["v[[n]].tsx", "/v:n?", "vn"],
  ["docs-[[lang]]/index.tsx", "/docs-:lang?", "docs-lang"],
  ["[[lang]]/about.tsx", "/:lang?/about", "lang-about"],
  ["[[lang]]/blog/[[id]].tsx", "/:lang?/blog/:id?", "lang-blog-id"],
  ["[[lang]]/docs/[...path].tsx", "/:lang?/docs/**:path", "lang-docs-path"],
]

describe("file to route table", () => {
  for (const [file, path, name, groups] of table) {
    test(`${file} -> ${path} (${name})`, async () => {
      const { dir, routes } = await pages([file])
      expect(routes).toEqual([{ name, path, file: join(dir, file), ...(groups ? { groups } : {}), children: [] }])
    })
  }

  test("parent.tsx + parent/child.tsx nest", async () => {
    const { dir, routes } = await pages(["parent.tsx", "parent/child.tsx"])
    expect(routes).toEqual([
      {
        name: "parent",
        path: "/parent",
        file: join(dir, "parent.tsx"),
        children: [{ name: "parent-child", path: "/parent/child", file: join(dir, "parent/child.tsx"), children: [] }],
      },
    ])
  })
})

test("nested index keeps the parent path and gets a distinct name", async () => {
  const { routes } = await pages(["parent.tsx", "parent/index.tsx", "parent/deep/leaf.tsx"])
  expect(routes).toHaveLength(1)
  expect(routes[0]!.children.map((c) => [c.name, c.path]).sort()).toEqual([
    ["parent-deep-leaf", "/parent/deep/leaf"],
    ["parent-index", "/parent"],
  ])
})

test("deeper nesting attaches to the nearest parent", async () => {
  const { routes } = await pages(["a.tsx", "a/b.tsx", "a/b/c.tsx"])
  expect(routes[0]!.children[0]!.children[0]!.path).toBe("/a/b/c")
})

test("ignored files and folders", async () => {
  const { routes } = await pages([
    "index.tsx",
    "_private.tsx",
    "_dir/page.tsx",
    ".hidden.tsx",
    ".dir/page.tsx",
    "index.test.tsx",
    "x.spec.tsx",
    "types.d.ts",
    "readme.md",
  ])
  expect(flat(routes).map((r) => r.path)).toEqual(["/"])
})

test("a missing pages directory has no routes", async () => {
  expect(await scanPages({ pagesDir: "/nonexistent/pages", extensions: [".tsx"] })).toEqual([])
})

test("another extension is picked up", async () => {
  const { routes } = await pages(["a.jsx"])
  expect(routes[0]!.path).toBe("/a")
})

describe("errors", () => {
  test("two files with the same path name both", async () => {
    const error = await pages(["about.tsx", "about.jsx"]).catch((e: Error) => e)
    expect((error as Error).message).toContain("about.tsx")
    expect((error as Error).message).toContain("about.jsx")
  })

  test("a group does not hide a duplicate", async () => {
    await expect(pages(["pricing.tsx", "(marketing)/pricing.tsx"])).rejects.toThrow(/pricing\.tsx.*pricing\.tsx/)
  })

  test("params differing only by name are duplicates", async () => {
    await expect(pages(["u/[id].tsx", "u/[name].tsx"])).rejects.toThrow("Duplicate route")
  })

  test("bad param names", async () => {
    await expect(pages(["[1bad].tsx"])).rejects.toThrow("Invalid param name")
    await expect(pages(["a/[my-id].tsx"])).rejects.toThrow("Invalid param name")
    await expect(pages(["[].tsx"])).rejects.toThrow("Invalid param name")
  })

  test("a bad param name error names the file", async () => {
    await expect(pages(["a/[my-id].tsx"])).rejects.toThrow("[my-id].tsx")
  })

  test("a catch-all must be last", async () => {
    await expect(pages(["[...rest]/x.tsx"])).rejects.toThrow("A catch-all param must be the last segment of the path: ")
    await expect(pages(["[[...rest]]/x.tsx"])).rejects.toThrow("A catch-all param must be the last segment")
  })

  test("a param used twice", async () => {
    await expect(pages(["[id]/[id].tsx"])).rejects.toThrow("used twice")
  })

  test("a catch-all takes its segment alone", async () => {
    await expect(pages(["a-[...id].tsx"])).rejects.toThrow("A catch-all param takes its whole segment")
    await expect(pages(["[[...id]]-a.tsx"])).rejects.toThrow("A catch-all param takes its whole segment")
  })

  test("two pages with the same route name name both files", async () => {
    await expect(pages(["a-b.tsx", "a/b.tsx"])).rejects.toThrow(/Duplicate route name "a-b".*a-b\.tsx.*b\.tsx/)
    await expect(pages(["users/[id].tsx", "users/id.tsx"])).rejects.toThrow('Duplicate route name "users-id"')
  })

  test("a nested index and a file that takes its generated name clash", async () => {
    await expect(pages(["a.tsx", "a/index.tsx", "a-index.tsx"])).rejects.toThrow('Duplicate route name "a-index"')
  })

  test("one optional param may stand before other segments, two may not", async () => {
    await expect(pages(["users/[[id]].tsx", "users/[[id]]/x.tsx"])).resolves.toBeDefined()
    await expect(pages(["users/[[id]]/index.tsx"])).resolves.toBeDefined()
    await expect(pages(["[[a]]/[[b]].tsx"])).resolves.toBeDefined()
    await expect(pages(["[[a]]/[[b]]/x.tsx"])).rejects.toThrow(
      /Only one optional param may stand before other segments: .*\[\[a\]\]\/\[\[b\]\]\/x\.tsx; see /,
    )
  })

  test("the path without the optional param is a duplicate of a page written for it", async () => {
    const error = await pages(["[[lang]]/about.tsx", "about.tsx"]).catch((e: Error) => e)
    expect((error as Error).message).toMatch(
      /Duplicate route \/about: \S+\/\[\[lang\]\]\/about\.tsx and \S+\/(?!\[)about\.tsx; see /,
    )
    await expect(pages(["[[lang]]/about.tsx", "[lang]/about.tsx"])).rejects.toThrow("Duplicate route /:lang/about")
  })

  test("meta.path, meta.alias and a table put together later take one such param, and refuse two", async () => {
    const scan = async (source: string) => {
      const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
      dirs.push(dir)
      await writeFile(join(dir, "about.tsx"), source)
      return scanPages({ pagesDir: dir, extensions: [".tsx"] })
    }
    const [page] = await scan(
      `export const meta = { path: "/:lang?/about", alias: ["/x/:lang?/about"] }; export default () => "x"`,
    )
    expect(page).toMatchObject({ path: "/:lang?/about", aliases: ["/x/:lang?/about"] })
    const two = "Only one optional param may stand before other segments: "
    await expect(scan(`export const meta = { path: "/:a?/:b?/x" }; export default () => "x"`)).rejects.toThrow(two)
    const record = (path: string, file: string): RouteRecord => ({ name: file, path, file, children: [] })
    expect(() => checkRouteTable([record("/:lang?/about", "a.tsx")])).not.toThrow()
    expect(() => checkRouteTable([record("/:a?/:b?/x", "a.tsx")])).toThrow(`${two}a.tsx`)
    expect(() => checkRouteTable([record("/:lang?/about", "a.tsx"), record("/about", "b.tsx")])).toThrow(
      "Duplicate route /about: a.tsx and b.tsx",
    )
  })

  test("router syntax in a file name is a build error, not a param, read from the name with no file on disk", () => {
    const page = (rel: string) => () => buildPage(rel, ".tsx", join(tmpdir(), "app", "pages"), undefined)
    expect(page("a:b.tsx")).toThrow('Reserved character ":"')
    expect(page("**:x.tsx")).toThrow("Reserved character")
    expect(page("x/[id]:y.tsx")).toThrow("Reserved character")
    expect(page("what?.tsx")).toThrow('Reserved character "?"')
  })
})

describe("reserved names", () => {
  async function scanned(files: string[]): Promise<{ lines: string[]; routes: RouteRecord[] }> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line.replace(/^\[hamur\] /, ""))
    try {
      const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
      dirs.push(dir)
      for (const file of files) {
        await mkdir(join(dir, file, ".."), { recursive: true })
        await writeFile(join(dir, file), "")
      }
      const routes = await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx"], rootDir: dir })
      return { lines, routes }
    } finally {
      console.warn = warn
    }
  }

  test("the suffixes .error, .not-found and .pending are convention files, not warned about", async () => {
    const { lines, routes } = await scanned([
      "app/pages/foo.pending.tsx",
      "app/pages/foo.tsx",
      "app/pages/foo.not-found.tsx",
      "app/pages/foo.error.tsx",
      "app/pages/index.tsx",
    ])
    expect(lines).toEqual([])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/foo"])
  })

  test("a page file named opengraph-image or twitter-image fails the build, and the image files are not routes", async () => {
    await expect(scanned(["app/pages/blog/opengraph-image.tsx"])).rejects.toThrow(
      'app/pages/blog/opengraph-image.tsx: HAMUR_E1001 "opengraph-image" is the name of a metadata file; an Open Graph image is a .png, .jpg, .jpeg or .gif file, and a generated one comes from @hamur/og-image or a handler route',
    )
    await expect(scanned(["app/pages/twitter-image.tsx"])).rejects.toThrow(
      'app/pages/twitter-image.tsx: HAMUR_E1001 "twitter-image" is the name of a metadata file; a Twitter image is a .png, .jpg, .jpeg or .gif file, and a generated one comes from @hamur/og-image or a handler route',
    )
    const { routes } = await scanned([
      "app/pages/blog/opengraph-image.png",
      "app/pages/blog/opengraph-image.alt.txt",
      "app/pages/blog/twitter-image.jpg",
      "app/pages/blog/index.tsx",
    ])
    expect(flat(routes).map((route) => route.path)).toEqual(["/blog"])
  })

  test("error.tsx and names that only contain a reserved word are not warned about", async () => {
    const { lines } = await scanned([
      "app/pages/error.tsx",
      "app/pages/errors.tsx",
      "app/pages/my-error.tsx",
      "app/pages/index.tsx",
    ])
    expect(lines).toEqual([])
  })
})

describe("slots", () => {
  async function scan(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const shape = (routes: RouteRecord[]): unknown[] =>
    routes.map((route) => ({ name: route.name, path: route.path, children: shape(route.children) }))

  test("@team/index, @team/settings and @team/default: slot team of dash, matched with its chain, and no main route", async () => {
    const { dir, routes } = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/settings.tsx": "",
      "app/pages/dash/@team/index.tsx": "",
      "app/pages/dash/@team/settings.tsx": "",
      "app/pages/dash/@team/default.tsx": "",
    })
    expect(shape(routes)).toEqual([
      { name: "dash", path: "/dash", children: [{ name: "dash-settings", path: "/dash/settings", children: [] }] },
    ])
    const team = routes[0]!.slots!.team!
    expect(shape(team.routes)).toEqual([
      { name: "dash@team", path: "/dash", children: [] },
      { name: "dash@team-settings", path: "/dash/settings", children: [] },
    ])
    expect(team.routes.map((route) => route.file)).toEqual([
      join(dir, "app/pages/dash/@team/index.tsx"),
      join(dir, "app/pages/dash/@team/settings.tsx"),
    ])
    expect(team.default).toBe(join(dir, "app/pages/dash/@team/default.tsx"))
    expect(team.intercepts).toEqual([])
    expect(routes[0]!.children[0]!.slots).toBeUndefined()
  })

  test("@sidebar with only a default is a slot with no routes; two slots of one page sit side by side", async () => {
    const { dir, routes } = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/@sidebar/default.tsx": "",
      "app/pages/dash/@team/index.tsx": "",
    })
    expect(Object.keys(routes[0]!.slots!).sort()).toEqual(["sidebar", "team"])
    expect(routes[0]!.slots!.sidebar).toEqual({
      routes: [],
      default: join(dir, "app/pages/dash/@sidebar/default.tsx"),
      intercepts: [],
    })
    expect(shape(routes[0]!.slots!.team!.routes)).toEqual([{ name: "dash@team", path: "/dash", children: [] }])
  })

  test("a slot page takes its load file", async () => {
    const { dir, routes } = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/[id].tsx": "",
      "app/pages/dash/@team/[id].tsx": "",
      "app/pages/dash/@team/[id].load.ts": "export const load = () => 1;",
    })
    const [page] = routes[0]!.slots!.team!.routes
    expect(page!.loader).toBe(join(dir, "app/pages/dash/@team/[id].load.ts"))
    expect(page!.hasLoader).toBe(true)
  })

  test("a slot page nests and is covered by its slot's boundary, then its owner's", async () => {
    const { dir, routes } = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/[id].tsx": "",
      "app/pages/dash/[id]/edit.tsx": "",
      "app/pages/dash.error.tsx": "",
      "app/pages/dash/@team/[id].tsx": "",
      "app/pages/dash/@team/[id]/edit.tsx": "",
      "app/pages/dash/@team/[id]/_error.tsx": "",
    })
    const [page] = routes[0]!.slots!.team!.routes
    expect(shape([page!])).toEqual([
      {
        name: "dash@team-id",
        path: "/dash/:id",
        children: [{ name: "dash@team-id-edit", path: "/dash/:id/edit", children: [] }],
      },
    ])
    expect(page!.error).toBe(join(dir, "app/pages/dash.error.tsx"))
    expect(page!.children[0]!.error).toBe(join(dir, "app/pages/dash/@team/[id]/_error.tsx"))
  })

  test("a group with a layout owns a slot at its own path; an @[param] folder and an escaped @ stay path segments", async () => {
    const { routes } = await scan({
      "app/pages/(main).tsx": "",
      "app/pages/(main)/index.tsx": "",
      "app/pages/(main)/@sidebar/index.tsx": "",
      "app/pages/@[user]/index.tsx": "",
      "app/pages/[x+40]side/index.tsx": "",
    })
    const main = routes.find((route) => route.name === "(main)")!
    expect(shape(main.slots!.sidebar!.routes)).toEqual([{ name: "(main)@sidebar", path: "/", children: [] }])
    expect(main.slots!.sidebar!.routes[0]!.groups).toEqual(["main"])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/", "/@:user", "/@side"])
    expect(flat(routes).some((route) => route.slots && route !== main)).toBe(false)
  })

  test("two slot pages of one shape are duplicates; a slot page and the main page of its URL are not", async () => {
    await expect(
      scan({
        "app/pages/dash.tsx": "",
        "app/pages/dash/[a].tsx": "",
        "app/pages/dash/@team/[a].tsx": "",
        "app/pages/dash/@team/[b].tsx": "",
      }),
    ).rejects.toThrow("Duplicate route /dash/:a and /dash/:b")
  })

  test("its build errors", async () => {
    await expect(scan({ "app/pages/dash.tsx": "", "app/pages/dash/@sidebar.tsx": "" })).rejects.toThrow(
      "app/pages/dash/@sidebar.tsx: HAMUR_E1018 a named view is a slot; move it to app/pages/dash/@sidebar/index.tsx (its page) or app/pages/dash/@sidebar/default.tsx (every URL)",
    )
    await expect(scan({ "app/pages/dash/index.tsx": "", "app/pages/dash/@team/index.tsx": "" })).rejects.toThrow(
      "app/pages/dash/@team: HAMUR_E1015 a slot belongs to the page app/pages/dash.<ext>, which does not exist",
    )
    await expect(scan({ "app/pages/dash/index.tsx": "", "app/pages/dash/@team/default.tsx": "" })).rejects.toThrow(
      "app/pages/dash/@team: HAMUR_E1015 a slot belongs to the page app/pages/dash.<ext>, which does not exist",
    )
    await expect(scan({ "app/pages/index.tsx": "", "app/pages/@sidebar/index.tsx": "" })).rejects.toThrow(
      "app/pages/@sidebar: HAMUR_E1014 a slot belongs to the page beside its folder, and app/pages has none; put the pages in a group with a layout, app/pages/(main).<ext> and app/pages/(main)/",
    )
    await expect(scan({ "app/pages/dash.tsx": "", "app/pages/dash/@team/@x/index.tsx": "" })).rejects.toThrow(
      "app/pages/dash/@team/@x: HAMUR_E1013 a slot holds no slot",
    )
    await expect(scan({ "app/pages/dash.tsx": "", "app/pages/dash/@team/members.tsx": "" })).rejects.toThrow(
      "app/pages/dash/@team/members.tsx serves /dash/members, which no page serves; a slot renders only beside a page of the same URL",
    )
    await expect(
      scan({
        "app/pages/dash.tsx": "",
        "app/pages/other.tsx": 'export const meta = { path: "/dash/members" };',
        "app/pages/dash/@team/members.tsx": "",
      }),
    ).rejects.toThrow("app/pages/dash/@team/members.tsx serves /dash/members, which no page serves")
  })
})

describe("intercepting routes", () => {
  async function scan(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const intercepts = (route: RouteRecord, slot: string) =>
    route.slots![slot]!.intercepts.map((record) => ({
      name: record.name,
      path: record.path,
      intercept: record.intercept,
    }))

  test("(..)photo/[id] in @modal of feed intercepts /photo/:id and is no slot page and no main route", async () => {
    const { dir, routes } = await scan({
      "app/pages/feed.tsx": "",
      "app/pages/photo/[id].tsx": "",
      "app/pages/feed/@modal/(..)photo/[id].tsx": "",
    })
    const feed = routes.find((route) => route.name === "feed")!
    expect(intercepts(feed, "modal")).toEqual([{ name: "feed@modal-photo-id", path: "/photo/:id", intercept: ".." }])
    expect(feed.slots!.modal!.routes).toEqual([])
    const [record] = feed.slots!.modal!.intercepts
    expect(record!.file).toBe(join(dir, "app/pages/feed/@modal/(..)photo/[id].tsx"))
    expect(
      flat(routes)
        .map((route) => route.name)
        .sort(),
    ).toEqual(["feed", "photo-id"])
  })

  test("an intercepting page takes its load file", async () => {
    const { dir, routes } = await scan({
      "app/pages/feed.tsx": "",
      "app/pages/photo/[id].tsx": "",
      "app/pages/feed/@modal/(..)photo/[id].tsx": "",
      "app/pages/feed/@modal/(..)photo/[id].load.ts": "export const load = () => 1;",
    })
    const [record] = routes.find((route) => route.name === "feed")!.slots!.modal!.intercepts
    expect(record!.loader).toBe(join(dir, "app/pages/feed/@modal/(..)photo/[id].load.ts"))
    expect(record!.hasLoader).toBe(true)
  })

  test("(.) starts from the owner's path and (...) from /, dropping the owner's params", async () => {
    const dot = await scan({
      "app/pages/feed.tsx": "",
      "app/pages/feed/photo/[id].tsx": "",
      "app/pages/feed/@modal/(.)photo/[id].tsx": "",
    })
    expect(intercepts(dot.routes[0]!, "modal")).toEqual([
      { name: "feed@modal-photo-id", path: "/feed/photo/:id", intercept: "." },
    ])
    const root = await scan({
      "app/pages/users/[id].tsx": "",
      "app/pages/photo/[id].tsx": "",
      "app/pages/users/[id]/@modal/(...)photo/[id].tsx": "",
    })
    const users = flat(root.routes).find((route) => route.name === "users-id")!
    expect(intercepts(users, "modal")).toEqual([
      { name: "users-id@modal-photo-id", path: "/photo/:id", intercept: "..." },
    ])
  })

  test("its build errors", async () => {
    await expect(
      scan({ "app/pages/feed.tsx": "", "app/pages/feed/photo/[id].tsx": "", "app/pages/feed/(.)photo/[id].tsx": "" }),
    ).rejects.toThrow(
      "app/pages/feed/(.)photo: HAMUR_E1016 an intercepting folder goes inside a slot folder (@<name>/)",
    )
    await expect(scan({ "app/pages/feed.tsx": "", "app/pages/feed/@modal/(..)photo/[id].tsx": "" })).rejects.toThrow(
      "app/pages/feed/@modal/(..)photo/[id].tsx intercepts /photo/:id, which no page serves",
    )
    await expect(
      scan({
        "app/pages/(main).tsx": "",
        "app/pages/(main)/index.tsx": "",
        "app/pages/photo.tsx": "",
        "app/pages/(main)/@modal/(..)photo/index.tsx": "",
      }),
    ).rejects.toThrow("app/pages/(main)/@modal/(..)photo: HAMUR_E1017 (..) goes above /")
  })
})

describe("route boundaries", () => {
  async function boundaries(files: string[]): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const file of files) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), "")
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const errors = (routes: RouteRecord[], dir: string) =>
    Object.fromEntries(flat(routes).map((route) => [route.name, posix(route.error?.slice(dir.length + 1))]))

  test("<page>.error covers the page and every route below it, and is not a route", async () => {
    const { dir, routes } = await boundaries([
      "app/pages/dash.tsx",
      "app/pages/dash.error.tsx",
      "app/pages/dash/broken.tsx",
      "app/pages/dash/deep/a.tsx",
      "app/pages/index.tsx",
    ])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/dash", "/dash/broken", "/dash/deep/a"])
    expect(errors(routes, dir)).toEqual({
      index: undefined,
      dash: "app/pages/dash.error.tsx",
      "dash-broken": "app/pages/dash.error.tsx",
      "dash-deep-a": "app/pages/dash.error.tsx",
    })
  })

  test("_error covers its folder and below, not the folder's parent page; the nearest file wins", async () => {
    const { dir, routes } = await boundaries([
      "app/pages/dash.tsx",
      "app/pages/dash/_error.tsx",
      "app/pages/dash/a.tsx",
      "app/pages/dash/b.tsx",
      "app/pages/dash/b.error.tsx",
      "app/pages/dash/b/c.tsx",
      "app/pages/(shop)/_error.jsx",
      "app/pages/(shop)/cart.tsx",
      "app/pages/about.tsx",
    ])
    expect(errors(routes, dir)).toEqual({
      dash: undefined,
      "dash-a": "app/pages/dash/_error.tsx",
      "dash-b": "app/pages/dash/b.error.tsx",
      "dash-b-c": "app/pages/dash/b.error.tsx",
      cart: "app/pages/(shop)/_error.jsx",
      about: undefined,
    })
  })

  test("the root _error covers every route, below any nearer one", async () => {
    const { dir, routes } = await boundaries([
      "app/pages/_error.tsx",
      "app/pages/index.tsx",
      "app/pages/a/b.tsx",
      "app/pages/a/_error.tsx",
    ])
    expect(errors(routes, dir)).toEqual({ index: "app/pages/_error.tsx", "a-b": "app/pages/a/_error.tsx" })
  })

  test("a boundary without its page fails, naming the path it would serve and the escape", async () => {
    await expect(boundaries(["app/pages/foo.error.tsx", "app/pages/index.tsx"])).rejects.toThrow(
      "app/pages/foo.error.tsx is the route boundary of app/pages/foo, which is not a page; add the page, or serve /foo.error from app/pages/foo[.]error.tsx",
    )
    await expect(boundaries(["app/pages/blog/index.tsx", "app/pages/blog.error.tsx"])).rejects.toThrow(
      "app/pages/blog.error.tsx is the route boundary of app/pages/blog, which is not a page",
    )
  })

  test("two boundaries for one page or one folder fail, naming both", async () => {
    await expect(
      boundaries(["app/pages/dash.tsx", "app/pages/dash.error.tsx", "app/pages/dash.error.jsx"]),
    ).rejects.toThrow("Two route boundaries for app/pages/dash: app/pages/dash.error.jsx and app/pages/dash.error.tsx")
    await expect(
      boundaries(["app/pages/dash/a.tsx", "app/pages/dash/_error.tsx", "app/pages/dash/_error.jsx"]),
    ).rejects.toThrow(
      "Two route boundaries for the folder app/pages/dash: app/pages/dash/_error.jsx and app/pages/dash/_error.tsx",
    )
  })

  test("a near miss of a convention name fails; other _ files and names stay as they were", async () => {
    await expect(boundaries(["app/pages/dash/a.tsx", "app/pages/dash/_eror.tsx"])).rejects.toThrow(
      "app/pages/dash/_eror.tsx looks like a misspelled app/pages/dash/_error.tsx: rename it",
    )
    await expect(boundaries(["app/pages/a.tsx", "app/pages/_pendig.tsx"])).rejects.toThrow(
      "app/pages/_pendig.tsx looks like a misspelled app/pages/_pending.tsx: rename it",
    )
    await expect(boundaries(["app/pages/dash.tsx", "app/pages/dash.eror.tsx"])).rejects.toThrow(
      "app/pages/dash.eror.tsx looks like a misspelled app/pages/dash.error.tsx: rename it",
    )
    const { routes } = await boundaries([
      "app/pages/a.tsx",
      "app/pages/_utils.tsx",
      "app/pages/v1.errors.tsx",
      "app/pages/error.tsx",
    ])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/a", "/error", "/v1.errors"])
    expect(flat(routes).every((route) => route.error === undefined)).toBe(true)
  })
})

describe("route templates", () => {
  async function scan(files: string[]): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const file of files) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), "")
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const templates = (routes: RouteRecord[], dir: string) =>
    Object.fromEntries(flat(routes).map((route) => [route.name, posix(route.template?.slice(dir.length + 1))]))

  test("a folder's _template is the template of the pages in that folder only, and is not a route", async () => {
    const { dir, routes } = await scan([
      "app/pages/_template.tsx",
      "app/pages/index.tsx",
      "app/pages/t.tsx",
      "app/pages/t/_template.jsx",
      "app/pages/t/a.tsx",
      "app/pages/t/a/x.tsx",
      "app/pages/u/b.tsx",
    ])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/t", "/t/a", "/t/a/x", "/u/b"])
    expect(templates(routes, dir)).toEqual({
      index: "app/pages/_template.tsx",
      t: "app/pages/_template.tsx",
      "t-a": "app/pages/t/_template.jsx",
      "t-a-x": undefined,
      "u-b": undefined,
    })
  })

  test("two templates for one folder fail, naming both", async () => {
    await expect(scan(["app/pages/t/a.tsx", "app/pages/t/_template.tsx", "app/pages/t/_template.jsx"])).rejects.toThrow(
      "Two route templates for the folder app/pages/t: app/pages/t/_template.jsx and app/pages/t/_template.tsx",
    )
  })

  test("a near miss of _template fails", async () => {
    await expect(scan(["app/pages/t/a.tsx", "app/pages/t/_templat.tsx"])).rejects.toThrow(
      "app/pages/t/_templat.tsx looks like a misspelled app/pages/t/_template.tsx: rename it",
    )
  })
})

describe("pathless layouts", () => {
  async function scan(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const shape = (routes: RouteRecord[]): unknown[] =>
    routes.map((route) => ({
      name: route.name,
      path: route.path,
      ...(route.pathless ? { pathless: true } : {}),
      ...(route.groups ? { groups: route.groups } : {}),
      children: shape(route.children),
    }))

  test("(app).tsx + (app)/settings.tsx: a pathless parent named (app), the child keeps its path and name", async () => {
    const { routes } = await scan({
      "app/pages/(app).tsx": "",
      "app/pages/(app)/settings.tsx": "",
      "app/pages/index.tsx": "",
    })
    expect(
      shape(routes).sort((a, b) => (a as { name: string }).name.localeCompare((b as { name: string }).name)),
    ).toEqual([
      {
        name: "(app)",
        path: "/",
        pathless: true,
        children: [{ name: "settings", path: "/settings", groups: ["app"], children: [] }],
      },
      { name: "index", path: "/", children: [] },
    ])
  })

  test("admin.tsx + admin/(tools).tsx + admin/(tools)/logs.tsx: the group sits below its parent", async () => {
    const { routes } = await scan({
      "app/pages/admin.tsx": "",
      "app/pages/admin/(tools).tsx": "",
      "app/pages/admin/(tools)/logs.tsx": "",
    })
    expect(shape(routes)).toEqual([
      {
        name: "admin",
        path: "/admin",
        children: [
          {
            name: "admin-(tools)",
            path: "/admin",
            pathless: true,
            children: [{ name: "admin-logs", path: "/admin/logs", groups: ["tools"], children: [] }],
          },
        ],
      },
    ])
  })

  test("a group's index shares the group's path and the parent's name gets -index", async () => {
    const { routes } = await scan({
      "app/pages/admin.tsx": "",
      "app/pages/admin/(tools).tsx": "",
      "app/pages/admin/(tools)/index.tsx": "",
    })
    expect(shape(routes)).toEqual([
      {
        name: "admin",
        path: "/admin",
        children: [
          {
            name: "admin-(tools)",
            path: "/admin",
            pathless: true,
            children: [{ name: "admin-index", path: "/admin", groups: ["tools"], children: [] }],
          },
        ],
      },
    ])
  })

  test("nested groups name after their folders and a group without (group).<ext> adds no record", async () => {
    const { routes } = await scan({
      "app/pages/(a).tsx": "",
      "app/pages/(a)/(b).tsx": "",
      "app/pages/(a)/(b)/x.tsx": "",
      "app/pages/(c)/y.tsx": "",
    })
    expect(shape(routes)).toEqual([
      {
        name: "(a)",
        path: "/",
        pathless: true,
        children: [
          {
            name: "(a)-(b)",
            path: "/",
            pathless: true,
            groups: ["a"],
            children: [{ name: "x", path: "/x", groups: ["a", "b"], children: [] }],
          },
        ],
      },
      { name: "y", path: "/y", groups: ["c"], children: [] },
    ])
  })

  test("(group).load.ts is the group's load", async () => {
    const { dir, routes } = await scan({
      "app/pages/(app).tsx": "",
      "app/pages/(app).load.ts": "export const load = () => 1;",
      "app/pages/(app)/settings.tsx": "",
    })
    expect(routes[0]!.loader).toBe(join(dir, "app/pages/(app).load.ts"))
    expect(routes[0]!.hasLoader).toBe(true)
  })

  test("(group).error.tsx is the group's boundary", async () => {
    const { dir, routes } = await scan({
      "app/pages/(app).tsx": "",
      "app/pages/(app).error.tsx": "",
      "app/pages/(app)/settings.tsx": "",
    })
    const group = routes[0]!
    expect(group.error).toBe(join(dir, "app/pages/(app).error.tsx"))
    expect(group.children[0]!.error).toBe(join(dir, "app/pages/(app).error.tsx"))
  })

  test("its build errors", async () => {
    await expect(scan({ "app/pages/(app).tsx": "", "app/pages/index.tsx": "" })).rejects.toThrow(
      "app/pages/(app).tsx is the layout of app/pages/(app)/, which does not exist",
    )
    await expect(scan({ "app/pages/admin/_layout.tsx": "", "app/pages/admin/a.tsx": "" })).rejects.toThrow(
      "app/pages/admin/_layout.tsx: HAMUR_E1039 a folder's layout is its parent page app/pages/admin.tsx, or app/pages/(admin).tsx for a group",
    )
  })
})

describe("not-found components", () => {
  async function scan(files: string[]): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const file of files) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), "")
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const field = (routes: RouteRecord[], dir: string, key: "notFound" | "outletNotFound") =>
    Object.fromEntries(flat(routes).map((route) => [route.name, posix(route[key]?.slice(dir.length + 1))]))

  test("<page>.not-found and _not-found cover as the boundary files do, apart from the route boundaries, and are not routes", async () => {
    const { dir, routes } = await scan([
      "app/pages/shop.tsx",
      "app/pages/shop/_not-found.tsx",
      "app/pages/shop/[id].tsx",
      "app/pages/shop/[id].error.tsx",
      "app/pages/docs.tsx",
      "app/pages/docs.not-found.tsx",
      "app/pages/docs/a.tsx",
      "app/pages/_not-found.jsx",
      "app/pages/index.tsx",
    ])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/docs", "/docs/a", "/shop", "/shop/:id"])
    expect(field(routes, dir, "notFound")).toEqual({
      index: "app/pages/_not-found.jsx",
      shop: "app/pages/_not-found.jsx",
      "shop-id": "app/pages/shop/_not-found.tsx",
      docs: "app/pages/docs.not-found.tsx",
      "docs-a": "app/pages/docs.not-found.tsx",
    })
    expect(
      posix(
        flat(routes)
          .find((route) => route.name === "shop-id")
          ?.error?.slice(dir.length + 1),
      ),
    ).toBe("app/pages/shop/[id].error.tsx")
  })

  test("a parent page's outletNotFound is its folder's _not-found, else the not-found component covering it", async () => {
    const { dir, routes } = await scan([
      "app/pages/shop.tsx",
      "app/pages/shop/_not-found.tsx",
      "app/pages/shop/a.tsx",
      "app/pages/shop/a.not-found.tsx",
      "app/pages/docs.tsx",
      "app/pages/docs.not-found.tsx",
      "app/pages/docs/a.tsx",
      "app/pages/blog.tsx",
      "app/pages/blog/a.tsx",
      "app/pages/about.tsx",
    ])
    expect(field(routes, dir, "outletNotFound")).toEqual({
      shop: "app/pages/shop/_not-found.tsx",
      "shop-a": undefined,
      docs: "app/pages/docs.not-found.tsx",
      "docs-a": undefined,
      blog: undefined,
      "blog-a": undefined,
      about: undefined,
    })
    expect(
      posix(
        flat(routes)
          .find((route) => route.name === "shop-a")
          ?.notFound?.slice(dir.length + 1),
      ),
    ).toBe("app/pages/shop/a.not-found.tsx")
  })

  test("scanRootNotFound finds app/pages/_not-found.<ext>", async () => {
    const { dir } = await scan(["app/pages/_not-found.jsx", "app/pages/index.tsx"])
    expect(await scanRootNotFound({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"] })).toBe(
      join(dir, "app/pages/_not-found.jsx"),
    )
    const bare = await scan(["app/pages/a/_not-found.tsx", "app/pages/a/b.tsx"])
    expect(await scanRootNotFound({ pagesDir: join(bare.dir, "app/pages"), extensions: [".tsx"] })).toBeUndefined()
  })

  test("its build errors", async () => {
    await expect(scan(["app/pages/foo.not-found.tsx", "app/pages/index.tsx"])).rejects.toThrow(
      "app/pages/foo.not-found.tsx is the not-found component of app/pages/foo, which is not a page; add the page, or serve /foo.not-found from app/pages/foo[.]not-found.tsx",
    )
    await expect(
      scan(["app/pages/shop.tsx", "app/pages/shop.not-found.tsx", "app/pages/shop.not-found.jsx"]),
    ).rejects.toThrow(
      "Two not-found components for app/pages/shop: app/pages/shop.not-found.jsx and app/pages/shop.not-found.tsx",
    )
    await expect(
      scan(["app/pages/shop/a.tsx", "app/pages/shop/_not-found.tsx", "app/pages/shop/_not-found.jsx"]),
    ).rejects.toThrow(
      "Two not-found components for the folder app/pages/shop: app/pages/shop/_not-found.jsx and app/pages/shop/_not-found.tsx",
    )
    await expect(scan(["app/pages/shop/a.tsx", "app/pages/shop/_not-foud.tsx"])).rejects.toThrow(
      "app/pages/shop/_not-foud.tsx looks like a misspelled app/pages/shop/_not-found.tsx: rename it",
    )
    await expect(scan(["app/pages/shop.tsx", "app/pages/shop.not-fuond.tsx"])).rejects.toThrow(
      "app/pages/shop.not-fuond.tsx looks like a misspelled app/pages/shop.not-found.tsx: rename it",
    )
  })
})

describe("pending components", () => {
  async function scan(files: string[]): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const file of files) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), "")
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const pendings = (routes: RouteRecord[], dir: string) =>
    Object.fromEntries(flat(routes).map((route) => [route.name, posix(route.pending?.slice(dir.length + 1))]))

  test("<page>.pending and _pending cover as the boundary files do, apart from the other kinds, and are not routes", async () => {
    const { dir, routes } = await scan([
      "app/pages/slow.tsx",
      "app/pages/slow.pending.tsx",
      "app/pages/slow/a.tsx",
      "app/pages/dash.tsx",
      "app/pages/dash/_pending.tsx",
      "app/pages/dash/[id].tsx",
      "app/pages/dash/[id].error.tsx",
      "app/pages/(shop)/_pending.jsx",
      "app/pages/(shop)/cart.tsx",
      "app/pages/index.tsx",
    ])
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/cart", "/dash", "/dash/:id", "/slow", "/slow/a"])
    expect(pendings(routes, dir)).toEqual({
      index: undefined,
      slow: "app/pages/slow.pending.tsx",
      "slow-a": "app/pages/slow.pending.tsx",
      dash: undefined,
      "dash-id": "app/pages/dash/_pending.tsx",
      cart: "app/pages/(shop)/_pending.jsx",
    })
    expect(
      posix(
        flat(routes)
          .find((route) => route.name === "dash-id")
          ?.error?.slice(dir.length + 1),
      ),
    ).toBe("app/pages/dash/[id].error.tsx")
  })

  test("the root _pending covers every route, below any nearer one", async () => {
    const { dir, routes } = await scan([
      "app/pages/_pending.tsx",
      "app/pages/index.tsx",
      "app/pages/a/b.tsx",
      "app/pages/a/_pending.tsx",
    ])
    expect(pendings(routes, dir)).toEqual({ index: "app/pages/_pending.tsx", "a-b": "app/pages/a/_pending.tsx" })
  })

  test("its build errors", async () => {
    await expect(scan(["app/pages/foo.pending.tsx", "app/pages/index.tsx"])).rejects.toThrow(
      "app/pages/foo.pending.tsx is the pending component of app/pages/foo, which is not a page; add the page, or serve /foo.pending from app/pages/foo[.]pending.tsx",
    )
    await expect(
      scan(["app/pages/dash.tsx", "app/pages/dash.pending.tsx", "app/pages/dash.pending.jsx"]),
    ).rejects.toThrow(
      "Two pending components for app/pages/dash: app/pages/dash.pending.jsx and app/pages/dash.pending.tsx",
    )
    await expect(
      scan(["app/pages/dash/a.tsx", "app/pages/dash/_pending.tsx", "app/pages/dash/_pending.jsx"]),
    ).rejects.toThrow(
      "Two pending components for the folder app/pages/dash: app/pages/dash/_pending.jsx and app/pages/dash/_pending.tsx",
    )
    await expect(scan(["app/pages/dash/a.tsx", "app/pages/dash/_pendin.tsx"])).rejects.toThrow(
      "app/pages/dash/_pendin.tsx looks like a misspelled app/pages/dash/_pending.tsx: rename it",
    )
    await expect(scan(["app/pages/dash.tsx", "app/pages/dash.pendng.tsx"])).rejects.toThrow(
      "app/pages/dash.pendng.tsx looks like a misspelled app/pages/dash.pending.tsx: rename it",
    )
  })

  test("a Next.js _loading file fails, naming _pending", async () => {
    await expect(scan(["app/pages/dash/a.tsx", "app/pages/dash/_loading.tsx"])).rejects.toThrow(
      "app/pages/dash/_loading.tsx: HAMUR_E1038 a folder's pending component is app/pages/dash/_pending.tsx",
    )
    await expect(scan(["app/pages/a.tsx", "app/pages/_loading.jsx"])).rejects.toThrow(
      "app/pages/_loading.jsx: HAMUR_E1038 a folder's pending component is app/pages/_pending.jsx",
    )
  })
})

describe("server code in the wrong page file", () => {
  async function scan(files: Record<string, string>, extensions: string[]): Promise<RouteRecord[]> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return scanPages({ pagesDir: join(dir, "app/pages"), extensions, rootDir: dir })
  }
  const react = [".tsx", ".jsx"]
  const html = [".ts", ".js"]

  test("x.server.ts, x.client.ts and x.shared.ts fail with what replaces each, on react and on html, with or without a page", async () => {
    const server =
      "app/pages/x.server.ts: HAMUR_E1067 app/ holds no server code; put it in a handler and call it from app/pages/x.load.ts"
    const client =
      "app/pages/x.client.ts: HAMUR_E1068 a page has no client file; read browser-only data with useAsyncData(key, handler, { server: false })"
    const shared = "app/pages/x.shared.ts: HAMUR_E1069 rename it app/pages/x.load.ts"
    for (const [extensions, page] of [
      [react, { "app/pages/x.tsx": "" }],
      [html, { "app/pages/x.ts": "export default {};" }],
      [react, {}],
    ] as const) {
      await expect(
        scan({ ...page, "app/pages/x.server.ts": "export const load = () => 1;" }, [...extensions]),
      ).rejects.toThrow(server)
      await expect(
        scan({ ...page, "app/pages/x.client.ts": "export const clientLoad = () => 1;" }, [...extensions]),
      ).rejects.toThrow(client)
      await expect(
        scan({ ...page, "app/pages/x.shared.ts": "export const load = () => 1;" }, [...extensions]),
      ).rejects.toThrow(shared)
    }
    await expect(scan({ "app/pages/x.tsx": "", "app/pages/x.shared.mjs": "" }, react)).rejects.toThrow(
      "app/pages/x.shared.mjs: HAMUR_E1069 rename it app/pages/x.load.mjs",
    )
    await expect(scan({ "app/pages/x.tsx": "", "app/pages/x.server.tsx": "" }, react)).rejects.toThrow(
      "app/pages/x.server.tsx: HAMUR_E1067 app/ holds no server code; put it in a handler and call it from app/pages/x.load.ts",
    )
  })

  test("a page exporting load, head, action or actions fails, on react and on html", async () => {
    const tails = {
      load: "load goes in app/pages/secret.load.ts",
      head: "head goes in app/pages/secret.load.ts",
      action: "a form calls a handler: Form action={fn}",
      actions: "a form calls a handler: Form action={fn}",
    }
    for (const [name, tail] of Object.entries(tails)) {
      await expect(
        scan({ "app/pages/secret.jsx": `export const ${name} = () => 1;\nexport default () => null;` }, react),
      ).rejects.toThrow(`app/pages/secret.jsx exports ${name}, which never runs and reaches the browser: ${tail}`)
      await expect(
        scan({ "app/pages/secret.ts": `export function ${name}() {}\nexport default {};` }, html),
      ).rejects.toThrow(`app/pages/secret.ts exports ${name}, which never runs and reaches the browser: ${tail}`)
    }
    await expect(
      scan({ "app/pages/secret.tsx": `const load = 1;\nexport { load };\nexport default () => <div />;` }, react),
    ).rejects.toThrow("app/pages/secret.tsx exports load")
  })

  test("a page that exports dynamicParams or generateStaticParams, and entries of a file that is no page, fail", async () => {
    const component = "export default () => null;"
    const refused = async (files: Record<string, string>, extensions = react) =>
      scan(files, extensions).then(
        () => "",
        (error: Error) => error.message,
      )
    expect(await refused({ "app/pages/[id].tsx": `export const dynamicParams = false;\n${component}` })).toContain(
      "app/pages/[id].tsx exports dynamicParams; write it in meta: { dynamicParams: false }",
    )
    expect(await refused({ "app/pages/[id].tsx": `export const generateStaticParams = [];\n${component}` })).toContain(
      "app/pages/[id].tsx exports generateStaticParams; export entries in its place",
    )
    const list = `export const entries = [{ id: "a" }];\n`
    expect(
      await refused({ "app/pages/shop/[id].tsx": component, "app/pages/shop/_error.tsx": `${list}${component}` }),
    ).toContain("app/pages/shop/_error.tsx exports entries; only a page lists its paths")
    for (const name of ["_not-found", "_pending", "_template", "[id].error", "[id].not-found", "[id].pending"])
      expect(
        await refused({ "app/pages/shop/[id].tsx": component, [`app/pages/shop/${name}.tsx`]: `${list}${component}` }),
      ).toContain(`app/pages/shop/${name}.tsx exports entries; only a page lists its paths`)
    expect(await refused({ "app/pages/[id].mdx": `${list}\n# Text` }, [...react, ".mdx"])).toBe("")
    expect(await refused({ "app/pages/[id].tsx": `${list}${component}` })).toBe("")
  })

  test("a page that exports a default component, its reads and unrelated names passes", async () => {
    const page = "export const reads = {};\nexport const meta = {};\nexport default () => <div />;"
    expect(await scan({ "app/pages/ok.tsx": page }, react)).toHaveLength(1)
  })

  test("a load file beside a page is the way to export load", async () => {
    const routes = await scan(
      {
        "app/pages/ok.tsx": "export const meta = {};\nexport default () => <div />;",
        "app/pages/ok.load.ts": "export const load = () => 1;",
      },
      react,
    )
    expect(routes.map((route) => route.hasLoader)).toEqual([true])
  })

  test("a misspelled load suffix beside a page fails, with any case, on react and on html, and the html file is no route", async () => {
    await expect(
      scan({ "app/pages/secret.jsx": "", "app/pages/secret.laod.ts": "export const load = () => 1;" }, react),
    ).rejects.toThrow("Page file app/pages/secret.laod.ts looks like a misspelled app/pages/secret.load.ts: rename it")
    await expect(
      scan({ "app/pages/secret.jsx": "", "app/pages/secret.Load.ts": "export const load = () => 1;" }, react),
    ).rejects.toThrow("Page file app/pages/secret.Load.ts looks like a misspelled app/pages/secret.load.ts: rename it")
    await expect(
      scan(
        { "app/pages/secret.ts": "export default {};", "app/pages/secret.laod.mts": "export const load = () => 1;" },
        html,
      ),
    ).rejects.toThrow(
      "Page file app/pages/secret.laod.mts looks like a misspelled app/pages/secret.load.mts: rename it",
    )
  })

  test("the exact suffix, a far suffix and a suffix without a sibling page are not near misses", async () => {
    const routes = await scan(
      {
        "app/pages/a.jsx": "",
        "app/pages/a.load.ts": "export const load = () => 1;",
        "app/pages/a.preview.tsx": "",
        "app/pages/b.laod.tsx": "",
      },
      react,
    )
    expect(routes.map((route) => route.path).sort()).toEqual(["/a", "/a.preview", "/b.laod"])
  })

  test("<page>/load.ts and <page>.loader.ts exporting load fail, on react and on html", async () => {
    const message = (file: string) =>
      `${file} exports load, which nothing reads: load goes in a <page>.load.ts file beside its page`
    await expect(
      scan({ "app/pages/secret.jsx": "", "app/pages/secret/load.ts": "export const load = () => 1;" }, react),
    ).rejects.toThrow(message("app/pages/secret/load.ts"))
    await expect(
      scan({ "app/pages/secret.jsx": "", "app/pages/secret.loader.ts": "export const load = () => 1;" }, react),
    ).rejects.toThrow(message("app/pages/secret.loader.ts"))
    await expect(
      scan(
        { "app/pages/secret.ts": "export default {};", "app/pages/secret/load.ts": "export const load = () => 1;" },
        html,
      ),
    ).rejects.toThrow(message("app/pages/secret/load.ts"))
    await expect(
      scan(
        { "app/pages/secret.ts": "export default {};", "app/pages/secret.loader.mts": "export const load = () => 1;" },
        html,
      ),
    ).rejects.toThrow(message("app/pages/secret.loader.mts"))
  })

  test("a helper in app/pages that exports no load stays a plain file", async () => {
    const routes = await scan(
      {
        "app/pages/secret.jsx": "",
        "app/pages/secret.loader.ts": "export const helper = 1;",
        "app/pages/secret/load.ts": "export const x = 1;",
      },
      react,
    )
    expect(routes.map((route) => route.path)).toEqual(["/secret"])
  })

  test(".load.tsx and .load.jsx fail with the load extensions, on react and on html", async () => {
    const message = "a load file ends in .ts, .mts, .js or .mjs"
    await expect(
      scan({ "app/pages/x.tsx": "", "app/pages/x.load.tsx": "export const load = () => 1;" }, react),
    ).rejects.toThrow(`app/pages/x.load.tsx: HAMUR_E1029 ${message}`)
    await expect(scan({ "app/pages/x.ts": "", "app/pages/x.load.jsx": "" }, html)).rejects.toThrow(
      `app/pages/x.load.jsx: HAMUR_E1029 ${message}`,
    )
  })

  test("a vue file's script block is read", async () => {
    await expect(
      scan(
        {
          "app/pages/secret.vue": `<script lang="ts">\nexport const load = () => 1;\n</script>\n<template><div /></template>`,
        },
        [".vue"],
      ),
    ).rejects.toThrow("app/pages/secret.vue exports load")
    const routes = await scan(
      { "app/pages/ok.vue": `<script setup lang="ts">\nconst a = 1;\n</script>\n<template><div /></template>` },
      [".vue"],
    )
    expect(routes).toHaveLength(1)
  })
})

describe("x.load.ts", () => {
  async function scan(files: Record<string, string>, extensions: string[]): Promise<RouteRecord[]> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return scanPages({ pagesDir: join(dir, "app/pages"), extensions, rootDir: dir })
  }

  const react = [".tsx", ".jsx"]
  const html = [".ts", ".js"]

  test("is the page's load, for each extension, on react and on html", async () => {
    for (const extensions of [react, html]) {
      for (const suffix of ["ts", "mts", "js", "mjs"]) {
        const page = extensions === react ? "x.tsx" : "x.ts"
        const records = await scan(
          {
            [`app/pages/${page}`]: "export default {};",
            [`app/pages/x.load.${suffix}`]: 'export const load = () => 1;\nexport const searchKeys = ["q"];',
          },
          extensions,
        )
        expect(records).toHaveLength(1)
        expect(records[0]).toEqual(
          expect.objectContaining({
            path: "/x",
            hasLoader: true,
            sharedLoader: true,
            searchKeys: ["q"],
            loader: expect.stringMatching(new RegExp(`x\\.load\\.${suffix}$`)),
          }),
        )
      }
    }
  })

  test("a load file may export head without load", async () => {
    const routes = await scan(
      { "app/pages/x.tsx": "export default {};", "app/pages/x.load.ts": "export const head = () => ({ title: 'X' });" },
      react,
    )
    expect(routes[0]).toEqual(expect.objectContaining({ path: "/x", hasLoader: true, sharedLoader: true }))
  })

  test("its build errors", async () => {
    const page = { "app/pages/x.tsx": "export default {};" }
    await expect(scan({ "app/pages/x.load.ts": "export const load = () => 1;" }, react)).rejects.toThrow(
      "Load file app/pages/x.load.ts has no page with the same base name",
    )
    await expect(scan({ ...page, "app/pages/x.load.ts": "export const other = 1;" }, react)).rejects.toThrow(
      "app/pages/x.load.ts exports no load",
    )
    await expect(
      scan({ ...page, "app/pages/x.load.ts": "export const load = () => 1;\nexport const action = () => 1;" }, react),
    ).rejects.toThrow("app/pages/x.load.ts exports action; a form calls a handler: Form action={fn}")
    await expect(
      scan(
        {
          ...page,
          "app/pages/x.load.mts": "export const load = () => 1;",
          "app/pages/x.load.ts": "export const load = () => 1;",
        },
        react,
      ),
    ).rejects.toThrow("Two load files for page x: x.load.ts and x.load.mts")
  })

  test("blocking is read from the source and must be the literal false", async () => {
    const page = { "app/pages/dash.tsx": "export default {};" }
    const load = "export async function load() { return { stats: 1 }; }"
    for (const text of [
      "export const blocking = false;",
      "export const blocking = false as const",
      "// export const blocking = true;\nexport const blocking: boolean = false;",
    ]) {
      const [record] = await scan({ ...page, "app/pages/dash.load.ts": `${load}\n${text}` }, react)
      expect(record!.blocking).toBe(false)
    }
    expect((await scan({ ...page, "app/pages/dash.load.ts": load }, react))[0]!.blocking).toBeUndefined()
    for (const text of [
      "export const blocking = true;",
      "export const blocking = !1;",
      "export let blocking = false;",
      "export const blocking = process.env.X === '1';",
    ]) {
      await expect(scan({ ...page, "app/pages/dash.load.ts": `${load}\n${text}` }, react)).rejects.toThrow(
        "blocking in app/pages/dash.load.ts must be the literal false",
      )
    }
    await expect(
      scan(
        {
          ...page,
          "app/pages/dash.load.ts": `${load}\nexport const blocking = false;\nexport const headers = () => ({});`,
        },
        react,
      ),
    ).rejects.toThrow(
      "app/pages/dash.load.ts exports headers and blocking = false; the answer's headers are sent before such a load's data exists",
    )
  })
})

describe("folder config", () => {
  const META = 'export const meta = { middleware: "auth" };'
  async function scan(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }
  const configs = (routes: RouteRecord[], dir: string) =>
    Object.fromEntries(
      flat(routes).map((route) => [route.name, route.folderConfig?.map((file) => posix(file.slice(dir.length + 1)))]),
    )

  test("a folder's _meta covers its pages and everything below, outermost first, and is not a route", async () => {
    const { dir, routes } = await scan({
      "app/pages/_meta.ts": META,
      "app/pages/index.tsx": "",
      "app/pages/admin/_meta.ts": META,
      "app/pages/admin/users.tsx": "",
      "app/pages/admin/deep/a.tsx": "",
    })
    expect(
      flat(routes)
        .map((route) => route.path)
        .sort(),
    ).toEqual(["/", "/admin/deep/a", "/admin/users"])
    expect(configs(routes, dir)).toEqual({
      index: ["app/pages/_meta.ts"],
      "admin-users": ["app/pages/_meta.ts", "app/pages/admin/_meta.ts"],
      "admin-deep-a": ["app/pages/_meta.ts", "app/pages/admin/_meta.ts"],
    })
  })

  test("a folder's _meta covers its parent page's children, not the parent page, and a child lists only the folders below its parent's", async () => {
    const { dir, routes } = await scan({
      "app/pages/admin.tsx": "",
      "app/pages/admin/_meta.ts": META,
      "app/pages/admin/users.tsx": "",
      "app/pages/admin/users/[id].tsx": "",
      "app/pages/admin/users/_meta.js": META,
    })
    expect(configs(routes, dir)).toEqual({
      admin: undefined,
      "admin-users": ["app/pages/admin/_meta.ts"],
      "admin-users-id": ["app/pages/admin/users/_meta.js"],
    })
  })

  test("a (group) folder's _meta covers the group's pages and its pathless layout's children", async () => {
    const { dir, routes } = await scan({
      "app/pages/(admin)/_meta.ts": META,
      "app/pages/(admin)/users.tsx": "",
      "app/pages/(app).tsx": "",
      "app/pages/(app)/_meta.ts": META,
      "app/pages/(app)/settings.tsx": "",
      "app/pages/index.tsx": "",
    })
    expect(configs(routes, dir)).toEqual({
      users: ["app/pages/(admin)/_meta.ts"],
      "(app)": undefined,
      settings: ["app/pages/(app)/_meta.ts"],
      index: undefined,
    })
  })

  test("two folder configs, another extension, a default export, no meta export and a literal meta key fail", async () => {
    await expect(
      scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.ts": META, "app/pages/a/_meta.js": META }),
    ).rejects.toThrow("Two folder configs for the folder app/pages/a: app/pages/a/_meta.js and app/pages/a/_meta.ts")
    await expect(scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.tsx": META })).rejects.toThrow(
      "app/pages/a/_meta.tsx: HAMUR_E1036 a folder config ends in .ts, .mts, .js or .mjs",
    )
    await expect(
      scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.ts": 'export default { middleware: "auth" };' }),
    ).rejects.toThrow(
      "app/pages/a/_meta.ts has a default export; a folder config exports meta: export const meta = { … } satisfies PageMeta",
    )
    await expect(scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.ts": "export const other = 1;" })).rejects.toThrow(
      "app/pages/a/_meta.ts exports no meta",
    )
    await expect(
      scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.ts": 'export const meta = { layout: "x", path: "/p" };' }),
    ).rejects.toThrow(
      "app/pages/a/_meta.ts sets meta.path, which is read per page; a folder config holds run-time keys only",
    )
  })

  test("a nested object holding a build key name is not a literal key, and a near miss of _meta fails", async () => {
    const { routes } = await scan({
      "app/pages/a/x.tsx": "",
      "app/pages/a/_meta.ts": 'export const meta = { head: { path: "x" }, middleware: ["auth"] } satisfies object;',
    })
    expect(flat(routes)).toHaveLength(1)
    await expect(scan({ "app/pages/a/x.tsx": "", "app/pages/a/_mta.ts": META })).rejects.toThrow(
      "app/pages/a/_mta.ts looks like a misspelled app/pages/a/_meta.ts: rename it",
    )
  })
})

describe("meta.parents", () => {
  async function scan(files: Record<string, string>): Promise<RouteRecord[]> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx", ".vue"], rootDir: dir })
  }
  const names = (routes: RouteRecord[]): unknown[] =>
    routes.map((route) => ({
      name: route.name,
      ...(route.parents === false ? { parents: false } : {}),
      children: names(route.children),
    }))
  const OFF = "export const meta = { parents: false } satisfies object;\nexport default function P() { return <p />; }"

  test("a page with parents: false is placed among the roots with its own children and keeps its full path", async () => {
    const routes = await scan({
      "app/pages/admin.tsx": "",
      "app/pages/admin/stats.tsx": "",
      "app/pages/admin/print.tsx": OFF,
      "app/pages/admin/print/pages.tsx": "",
    })
    expect(
      names(routes).sort((a, b) => (a as { name: string }).name.localeCompare((b as { name: string }).name)),
    ).toEqual([
      { name: "admin", children: [{ name: "admin-stats", children: [] }] },
      { name: "admin-print", parents: false, children: [{ name: "admin-print-pages", children: [] }] },
    ])
    expect(routes.find((route) => route.name === "admin-print")!.path).toBe("/admin/print")
  })

  test("a page below a pathless group layout leaves it, and parents: true changes nothing", async () => {
    const routes = await scan({
      "app/pages/(app).tsx": "",
      "app/pages/(app)/a.tsx": OFF,
      "app/pages/(app)/b.tsx": "export const meta = { parents: true };",
    })
    const group = routes.find((route) => route.name === "(app)")!
    expect(group.children.map((route) => route.name)).toEqual(["b"])
    expect(routes.find((route) => route.name === "a")).toMatchObject({ path: "/a", parents: false, groups: ["app"] })
  })

  test("the files above still cover the page: boundaries and the folder configs of every folder", async () => {
    const routes = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/_error.tsx": "",
      "app/pages/_meta.ts": 'export const meta = { layout: "x" };',
      "app/pages/dash/_meta.ts": 'export const meta = { middleware: "auth" };',
      "app/pages/dash/print.tsx": OFF,
      "app/pages/dash/other.tsx": "",
    })
    const print = routes.find((route) => route.name === "dash-print")!
    expect(posix(print.error)).toMatch(/dash\/_error\.tsx$/)
    expect(print.folderConfig?.map((file) => posix(file.slice(file.indexOf(join("app/pages")))))).toEqual([
      "app/pages/_meta.ts",
      "app/pages/dash/_meta.ts",
    ])
    const other = routes.find((route) => route.name === "dash")!.children[0]!
    expect(other.folderConfig?.map((file) => posix(file.slice(file.indexOf(join("app/pages")))))).toEqual([
      "app/pages/dash/_meta.ts",
    ])
  })

  test("a .vue page reads it from its script block", async () => {
    const routes = await scan({
      "app/pages/a.vue": "",
      "app/pages/a/b.vue":
        '<script lang="ts">\nexport const meta = { parents: false };\n</script>\n<template><p /></template>',
    })
    expect(routes.map((route) => route.name).sort()).toEqual(["a", "a-b"])
  })

  test("anything but the literal true, false or a string fails the build", async () => {
    for (const value of ["off", "0", "null", "!off", '["admin"]', "off ? true : false", "parents()"]) {
      await expect(
        scan({
          "app/pages/admin.tsx": "",
          "app/pages/admin/print.tsx": `import { off } from "./flags.ts"; export const meta = { parents: ${value} };`,
        }),
      ).rejects.toThrow(
        "meta.parents in app/pages/admin/print.tsx must be true, false or the name of a parent, as a literal",
      )
    }
    await expect(
      scan({ "app/pages/admin/print.tsx": 'import { parents } from "./flags.ts"; export const meta = { parents };' }),
    ).rejects.toThrow(
      "meta.parents in app/pages/admin/print.tsx must be true, false or the name of a parent, as a literal",
    )
  })

  const at = (name: string) => `export const meta = { parents: "${name}" };`
  const under = (routes: RouteRecord[], name: string, above: string[] = []): string[] | undefined => {
    for (const route of routes) {
      if (route.name === name) return above
      const found = under(route.children, name, [...above, route.name])
      if (found) return found
    }
    return undefined
  }

  test("the name of a parent keeps the parents down to that one and drops those below it", async () => {
    const routes = await scan({
      "app/pages/dash.tsx": "",
      "app/pages/dash/(shell).tsx": "",
      "app/pages/dash/(shell)/a.tsx": "",
      "app/pages/dash/(shell)/a/print.tsx": at("dash"),
      "app/pages/dash/(shell)/a/print/pages.tsx": "",
      "app/pages/dash/(shell)/a/inside.tsx": at("dash-(shell)"),
      "app/pages/dash/(shell)/a/last.tsx": at("dash-a"),
      "app/pages/dash/(shell)/a/stay.tsx": "",
      "app/pages/dash/(shell)/a/_error.tsx": "",
      "app/pages/dash/(shell)/a/_meta.ts": 'export const meta = { middleware: "auth" };',
      "app/pages/_meta.ts": 'export const meta = { layout: "x" };',
    })
    expect(under(routes, "dash-a-print")).toEqual(["dash"])
    expect(under(routes, "dash-a-print-pages")).toEqual(["dash", "dash-a-print"])
    expect(under(routes, "dash-a-inside")).toEqual(["dash", "dash-(shell)"])
    expect(under(routes, "dash-a-last")).toEqual(["dash", "dash-(shell)", "dash-a"])
    expect(under(routes, "dash-a-stay")).toEqual(["dash", "dash-(shell)", "dash-a"])
    const print = routes.find((route) => route.name === "dash")!.children.find(({ name }) => name === "dash-a-print")!
    expect(print).toMatchObject({ path: "/dash/a/print", parents: "dash" })
    expect(posix(print.error)).toMatch(/a\/_error\.tsx$/)
    expect(print.folderConfig?.map((file) => posix(file.slice(file.indexOf(join("app/pages")))))).toEqual([
      "app/pages/dash/(shell)/a/_meta.ts",
    ])
  })

  test("a name that is none of the page's parents fails the build and lists them, outermost first", async () => {
    const files = {
      "app/pages/dash.tsx": "",
      "app/pages/dash/a.tsx": "",
      "app/pages/other.tsx": "",
      "app/pages/dash/a/print.tsx": at("dsh"),
    }
    await expect(scan(files)).rejects.toThrow(
      'meta.parents: "dsh" in app/pages/dash/a/print.tsx names none of its parents: "dash", "dash-a"',
    )
    await expect(scan({ ...files, "app/pages/dash/a/print.tsx": at("other") })).rejects.toThrow(
      'names none of its parents: "dash", "dash-a"',
    )
    await expect(scan({ ...files, "app/pages/dash/a/print.tsx": at("dash-a-print") })).rejects.toThrow(
      'names none of its parents: "dash", "dash-a"',
    )
    await expect(scan({ "app/pages/print.tsx": at("dash") })).rejects.toThrow(
      'meta.parents: "dash" in app/pages/print.tsx names none of its parents: it has no parents',
    )
  })

  test("a parent that left its own parents is the outermost one of the pages below it", async () => {
    const files = { "app/pages/dash.tsx": "", "app/pages/dash/a.tsx": OFF, "app/pages/dash/a/b.tsx": "" }
    expect(under(await scan({ ...files, "app/pages/dash/a/b/print.tsx": at("dash-a") }), "dash-a-b-print")).toEqual([
      "dash-a",
    ])
    await expect(scan({ ...files, "app/pages/dash/a/b/print.tsx": at("dash") })).rejects.toThrow(
      'names none of its parents: "dash-a", "dash-a-b"',
    )
  })

  test("an index page may keep the page it is the index of and may not drop it by a name above it", async () => {
    const files = { "app/pages/dash.tsx": "", "app/pages/dash/a.tsx": "" }
    expect(under(await scan({ ...files, "app/pages/dash/a/index.tsx": at("dash-a") }), "dash-a-index")).toEqual([
      "dash",
      "dash-a",
    ])
    await expect(scan({ ...files, "app/pages/dash/a/index.tsx": at("dash") })).rejects.toThrow(
      'app/pages/dash/a/index.tsx sets meta.parents: "dash", but it is the index of app/pages/dash/a.tsx',
    )
  })

  test("an index page cannot break out of the page it is the index of, directly or through a group", async () => {
    await expect(scan({ "app/pages/admin.tsx": "", "app/pages/admin/index.tsx": OFF })).rejects.toThrow(
      "app/pages/admin/index.tsx sets meta.parents: false, but it is the index of app/pages/admin.tsx",
    )
    await expect(scan({ "app/pages/admin.tsx": "", "app/pages/admin/(tools)/index.tsx": OFF })).rejects.toThrow(
      "an index page cannot break out of the page it is the index of",
    )
    const routes = await scan({ "app/pages/admin.tsx": "", "app/pages/admin/other/index.tsx": OFF })
    expect(routes).toHaveLength(2)
    expect(routes.filter((route) => route.parents === false)).toHaveLength(1)
  })

  test("a meta declaration inside a string or template, and braces in strings and regexes, are not read as the page's meta", async () => {
    const decoy =
      "const text = 'export const meta = { parents: false }';\nconst tpl = `export const meta = { parents: false } ${1}`;"
    const routes = await scan({
      "app/pages/a.tsx": "",
      "app/pages/a/b.tsx": `${decoy}\nexport const meta = { title: "}", pattern: /}/, other: \`}\${"}"}\`, parents: false };`,
    })
    expect(routes.map((route) => route.name).sort()).toEqual(["a", "a-b"])
    expect(routes.find((route) => route.name === "a-b")?.parents).toBe(false)
    const kept = await scan({ "app/pages/a.tsx": "", "app/pages/a/b.tsx": decoy })
    expect(kept.map((route) => route.name)).toEqual(["a"])
  })

  test("a spread or an alias hides parents from the scan, which reads the page as keeping its parents", async () => {
    const routes = await scan({
      "app/pages/a.tsx": "",
      "app/pages/a/b.tsx": "const base = { parents: false };\nexport const meta = { ...base };",
      "app/pages/a/c.tsx": "const meta0 = { parents: false };\nexport const meta = meta0;",
    })
    expect(
      routes
        .find((route) => route.name === "a")!
        .children.map((route) => route.name)
        .sort(),
    ).toEqual(["a-b", "a-c"])
  })

  test("a folder config that sets parents still fails", async () => {
    await expect(
      scan({ "app/pages/a/x.tsx": "", "app/pages/a/_meta.ts": "export const meta = { parents: false };" }),
    ).rejects.toThrow(
      "app/pages/a/_meta.ts sets meta.parents, which is read per page; a folder config holds run-time keys only",
    )
  })
})

describe("param matchers", () => {
  const MATCH = "export const match = (value) => /^\\d+$/.test(value);"
  async function scan(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return {
      dir,
      routes: await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx", ".jsx"], rootDir: dir }),
    }
  }

  const forms: Array<[file: string, path: string, name: string, matchers: Record<string, string>]> = [
    ["items/[id=integer].tsx", "/items/:id", "items-id", { id: "integer" }],
    ["items/[[id=integer]].tsx", "/items/:id?", "items-id", { id: "integer" }],
    ["items/[...id=integer].tsx", "/items/**:id", "items-id", { id: "integer" }],
    ["items/[[...id=integer]].tsx", "/items/**:id?", "items-id", { id: "integer" }],
    ["items/[id=integer]-[rest].tsx", "/items/:id-:rest", "items-id-rest", { id: "integer" }],
    ["items/[a=integer]-[b=integer].tsx", "/items/:a-:b", "items-a-b", { a: "integer", b: "integer" }],
  ]
  for (const [file, path, name, matchers] of forms) {
    test(`${file} -> ${path} (${name}) with ${JSON.stringify(matchers)}`, async () => {
      const { routes } = await scan({ [`app/pages/${file}`]: "", "app/params/integer.ts": MATCH })
      expect(routes.map((route) => ({ name: route.name, path: route.path, matchers: route.matchers }))).toEqual([
        { name, path, matchers },
      ])
    })
  }

  test("a page without a matcher has no matchers field", async () => {
    const { routes } = await scan({ "app/pages/items/[id].tsx": "" })
    expect(routes[0]).not.toHaveProperty("matchers")
  })

  test("an unknown matcher fails with the page and the file that would hold it", async () => {
    await expect(scan({ "app/pages/items/[id=integer].tsx": "" })).rejects.toThrow(
      'Unknown param matcher "integer" in app/pages/items/[id=integer].tsx (no app/params/integer.ts)',
    )
    await expect(scan({ "app/pages/items/[id=integer].tsx": "", "app/params/other.ts": MATCH })).rejects.toThrow(
      'Unknown param matcher "integer" in app/pages/items/[id=integer].tsx (no app/params/integer.ts)',
    )
  })

  test("[id=integer] beside [slug] is allowed; beside [n=integer] or the same name it is a duplicate", async () => {
    const files = { "app/params/integer.ts": MATCH, "app/pages/items/[id=integer].tsx": "" }
    const { routes } = await scan({ ...files, "app/pages/items/[slug].tsx": "" })
    expect(routes.map((route) => route.path).sort()).toEqual(["/items/:id", "/items/:slug"])
    await expect(scan({ ...files, "app/pages/items/[n=integer].tsx": "" })).rejects.toThrow(
      "Duplicate route /items/:id and /items/:n",
    )
  })

  test("the route name and the param are `id`, not `id=integer`", async () => {
    const { routes } = await scan({ "app/params/integer.ts": MATCH, "app/pages/items/[id=integer].tsx": "" })
    expect(routes[0]!.name).toBe("items-id")
    expect(routes[0]!.path).toBe("/items/:id")
  })

  test("a param used twice is still refused when one carries a matcher", async () => {
    await expect(scan({ "app/params/integer.ts": MATCH, "app/pages/[id=integer]/[id].tsx": "" })).rejects.toThrow(
      'Param "id" is used twice',
    )
  })

  test("a matcher name that is not an identifier, and a file with no match export, fail", async () => {
    await expect(scan({ "app/params/my-int.ts": MATCH })).rejects.toThrow(
      "app/params/my-int.ts: HAMUR_E1109 a matcher name must match /^[A-Za-z_][A-Za-z0-9_]*$/",
    )
    await expect(scan({ "app/params/integer.ts": "export const other = 1;" })).rejects.toThrow(
      "app/params/integer.ts exports no match",
    )
  })

  test("`match` may be a function declaration or a named export list", async () => {
    for (const source of [
      "export function match(v: string) { return v === 'a'; }",
      "const match = (v: string) => v === 'a';\nexport { match };",
    ]) {
      await expect(scan({ "app/params/integer.ts": source, "app/pages/i/[id=integer].tsx": "" })).resolves.toBeDefined()
    }
  })

  test("two files for one matcher fail, test files and subfolders are ignored", async () => {
    await expect(scan({ "app/params/integer.ts": MATCH, "app/params/integer.js": MATCH })).rejects.toThrow(
      'Two param matchers named "integer"',
    )
    const { routes } = await scan({
      "app/params/integer.ts": MATCH,
      "app/params/integer.test.ts": "",
      "app/params/nested/x.ts": "",
      "app/pages/i/[id=integer].tsx": "",
    })
    expect(routes).toHaveLength(1)
  })

  test("a higher layer's matcher shadows a lower one, and a page finds a matcher in any layer", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    await mkdir(join(dir, "layer/params"), { recursive: true })
    await mkdir(join(dir, "app/pages"), { recursive: true })
    await writeFile(join(dir, "layer/params/integer.ts"), MATCH)
    await writeFile(join(dir, "app/pages/[id=integer].tsx"), "")
    const routes = await scanPages({
      pagesDir: join(dir, "app/pages"),
      extensions: [".tsx"],
      rootDir: dir,
      paramsDirs: [join(dir, "app/params"), join(dir, "layer/params")],
    })
    expect(routes[0]!.matchers).toEqual({ id: "integer" })
  })
})

describe("escapes and an optional param with text", () => {
  test("[x+HH] and [u+HHHH] are literal text; the pattern escapes only route syntax", async () => {
    const { routes } = await pages(["a[x+3f]b.tsx", "c[u+002a]d.tsx", "e[x+5c]f.tsx", "g[x+41]h.tsx", "i[u+00E9].tsx"])
    expect(routes.map((route) => [route.path, route.name]).sort()).toEqual([
      ["/a\\?b", "ax+3fb"],
      ["/c\\*d", "cu+002ad"],
      ["/e\\\\f", "ex+5cf"],
      ["/gAh", "gx+41h"],
      ["/i\u00e9", "iu+00E9"],
    ])
  })

  test("an escape in a folder name, and beside a param", async () => {
    const { routes } = await pages(["a[x+3a]b/[id].tsx", "c/[x+3a][id].tsx"])
    expect(routes.map((route) => [route.path, route.name]).sort()).toEqual([
      ["/a\\:b/:id", "ax+3ab-id"],
      ["/c/\\::id", "c-x+3aid"],
    ])
  })

  test("an escaped param bracket is text, never a param", async () => {
    const { routes } = await pages(["a[x+5b]id[x+5d].tsx"])
    expect(routes[0]!.path).toBe("/a[id]")
  })

  test("an escape twice in one path is not a param used twice", async () => {
    await expect(pages(["a[x+3a]/b[x+3a].tsx"])).resolves.toBeDefined()
  })

  test("an escaped name collides with the plain one", async () => {
    await expect(pages(["gA.tsx", "g[x+41].tsx"])).rejects.toThrow("Duplicate route /gA")
  })

  test("escapes in a group folder and in an index folder", async () => {
    const { routes } = await pages(["(g)/a[.]b.tsx", "x[x+3a]/index.tsx"])
    expect(routes.map((route) => route.path).sort()).toEqual(["/a.b", "/x\\:"])
    expect(routes.find((route) => route.path === "/a.b")!.groups).toEqual(["g"])
  })

  test("an escape beside a [id=integer] matcher keeps the matcher", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    await mkdir(join(dir, "app/pages/items"), { recursive: true })
    await mkdir(join(dir, "app/params"), { recursive: true })
    await writeFile(join(dir, "app/params/integer.ts"), "export const match = (value) => /^\\d+$/.test(value);")
    await writeFile(join(dir, "app/pages/items/[id=integer][x+3a]x.tsx"), "")
    const routes = await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx"], rootDir: dir })
    expect(routes[0]).toMatchObject({ path: "/items/:id\\:x", name: "items-idx+3ax", matchers: { id: "integer" } })
  })

  test("a bad escape and the characters an escape cannot be fail the build", async () => {
    await expect(pages(["a[x+3].tsx"])).rejects.toThrow('Bad escape "[x+3]" in')
    await expect(pages(["a[x+3].tsx"])).rejects.toThrow("write [x+HH] with two hex digits or [u+HHHH] with four")
    await expect(pages(["a[u+12].tsx"])).rejects.toThrow('Bad escape "[u+12]"')
    await expect(pages(["a[x+zz].tsx"])).rejects.toThrow('Bad escape "[x+zz]"')
    await expect(pages(["a[x+2f]b.tsx"])).rejects.toThrow('"[x+2f]" in')
    await expect(pages(["a[x+2f]b.tsx"])).rejects.toThrow('stands for "/", which separates path segments')
    await expect(pages(["a[x+0a].tsx"])).rejects.toThrow('"[x+0a]" in')
    await expect(pages(["a[x+0a].tsx"])).rejects.toThrow("stands for a control character")
    await expect(pages(["a[x+7f].tsx"])).rejects.toThrow("stands for a control character")
    await expect(pages(["a[u+d800].tsx"])).rejects.toThrow("is a surrogate, not a character")
  })

  test.skipIf(process.platform === "win32")(
    "the reserved-character error says which escape to write (skipped on Windows: a file name cannot hold a colon or a question mark)",
    async () => {
      await expect(pages(["a:b.tsx"])).rejects.toThrow("write [x+3a] for it")
      await expect(pages(["what?.tsx"])).rejects.toThrow("write [x+3f] for it")
    },
  )

  test("an escaped colon or question mark is no longer a reserved character", async () => {
    await expect(pages(["a[x+3a]b.tsx", "c[x+3f].tsx"])).resolves.toBeDefined()
  })

  test("an optional param with text: before, after and between, anywhere in the path", async () => {
    const { routes } = await pages(["[[lang]]-docs/intro.tsx", "a-[[x]]-b.tsx"])
    expect(routes.map((route) => [route.path, route.name]).sort()).toEqual([
      ["/:lang?-docs/intro", "lang-docs-intro"],
      ["/a-:x?-b", "a-x-b"],
    ])
  })

  test("an optional param with text carries its matcher", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    await mkdir(join(dir, "app/pages"), { recursive: true })
    await mkdir(join(dir, "app/params"), { recursive: true })
    await writeFile(join(dir, "app/params/lang.ts"), "export const match = (value) => value.length === 2;")
    await writeFile(join(dir, "app/pages/[[lang=lang]]-docs.tsx"), "")
    const routes = await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx"], rootDir: dir })
    expect(routes[0]).toMatchObject({ path: "/:lang?-docs", matchers: { lang: "lang" } })
  })

  test("[[lang]]-docs and [slug]-docs are different routes; [[lang]]-docs and [[l]]-docs are duplicates", async () => {
    await expect(pages(["[[lang]]-docs.tsx", "[slug]-docs.tsx"])).resolves.toBeDefined()
    await expect(pages(["[[lang]]-docs.tsx", "[[l]]-docs.tsx"])).rejects.toThrow("Duplicate route")
  })

  test("two optional params in one segment, or one beside a required param, fail", async () => {
    await expect(pages(["[[a]]-[[b]].tsx"])).rejects.toThrow("A segment holds one optional param and no other param")
    await expect(pages(["[[a]]-[b].tsx"])).rejects.toThrow("A segment holds one optional param and no other param")
    await expect(pages(["[a]-[[b]].tsx"])).rejects.toThrow("A segment holds one optional param and no other param")
  })
})

describe("literal meta path, alias and redirect", () => {
  async function scan(files: Record<string, string>): Promise<RouteRecord[]> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    for (const [file, text] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), text)
    }
    return scanPages({
      pagesDir: join(dir, "app/pages"),
      extensions: [".tsx"],
      rootDir: dir,
      paramsDirs: [join(dir, "app/params")],
    })
  }
  const page = (meta: string) => `export const meta = ${meta};\nexport default function P() { return <p />; }`
  const failure = (files: Record<string, string>) =>
    scan(files).then(
      () => undefined,
      (error: unknown) => (error as Error).message,
    )

  test("path replaces the file's pattern, alias and redirect land on the record, one name", async () => {
    const routes = await scan({
      "app/pages/item.tsx": page('{ path: "/p/:id" }'),
      "app/pages/about.tsx": page('{ alias: ["/a", "/b"], redirect: "/x" }'),
      "app/pages/moved.tsx": page('{ redirect: { to: "/y", status: 308 } }'),
    })
    const by = Object.fromEntries(routes.map((route) => [route.name, route]))
    expect(by.item).toMatchObject({ path: "/p/:id", name: "item" })
    expect(by.item).not.toHaveProperty("aliases")
    expect(by.about).toMatchObject({ path: "/about", aliases: ["/a", "/b"], redirect: { to: "/x", status: 307 } })
    expect(by.moved!.redirect).toEqual({ to: "/y", status: 308 })
  })

  test("a value of another form fails the scan with the key's message", async () => {
    expect(await failure({ "app/pages/about.tsx": page("{ alias: names }") })).toBe(
      diagnostic("HAMUR_E1053", "meta.alias in app/pages/about.tsx must be a literal string or string array"),
    )
    expect(await failure({ "app/pages/about.tsx": page("{ path: base }") })).toBe(
      diagnostic("HAMUR_E1052", "meta.path in app/pages/about.tsx must be a literal string"),
    )
  })

  test("a path that is not a pattern, or on a page with children, fails", async () => {
    expect(await failure({ "app/pages/x.tsx": page('{ path: "/p/:" }') })).toContain(
      'meta.path "/p/:" in app/pages/x.tsx: Invalid route pattern',
    )
    expect(await failure({ "app/pages/dash.tsx": page('{ path: "/d" }'), "app/pages/dash/a.tsx": "" })).toBe(
      diagnostic("HAMUR_E1022", "meta.path in app/pages/dash.tsx: a page with child routes keeps its file path"),
    )
  })

  test("a string-literal meta.title lands on the record; another value leaves it absent", async () => {
    const routes = await scan({
      "app/pages/about.tsx": page('{ title: "About us" }'),
      "app/pages/dyn.tsx": page("{ title: name }"),
      "app/pages/none.tsx": page("{}"),
    })
    const by = Object.fromEntries(flat(routes).map((r) => [r.name, r]))
    expect(by.about).toMatchObject({ title: "About us" })
    expect(by.dyn).not.toHaveProperty("title")
    expect(by.none).not.toHaveProperty("title")
  })

  test("serverOnly lands on the record; on a page with children it fails", async () => {
    const routes = await scan({
      "app/pages/terms.tsx": page("{ serverOnly: true }"),
      "app/pages/about.tsx": page("{}"),
    })
    const by = Object.fromEntries(routes.map((route) => [route.name, route]))
    expect(by.terms).toMatchObject({ serverOnly: true })
    expect(by.about).not.toHaveProperty("serverOnly")
    expect(await failure({ "app/pages/dash.tsx": page("{ serverOnly: true }"), "app/pages/dash/a.tsx": "" })).toBe(
      diagnostic(
        "HAMUR_E1020",
        "meta.serverOnly in app/pages/dash.tsx: a page with child routes renders them in its markup, which never hydrates; set it on the child pages",
      ),
    )
    expect(
      await failure({ "app/pages/dash.tsx": "", "app/pages/dash/@team/index.tsx": page("{ serverOnly: true }") }),
    ).toBe(
      diagnostic(
        "HAMUR_E1021",
        "meta.serverOnly in app/pages/dash/@team/index.tsx: a page in a slot or an intercepting folder cannot be server-only, since a navigation takes only the main page's markup from its document",
      ),
    )
    expect(await failure({ "app/pages/terms.tsx": page("{ serverOnly: true, ssr: false }") })).toBe(
      diagnostic(
        "HAMUR_E1065",
        "app/pages/terms.tsx sets meta.serverOnly and meta.ssr: false; a server-only page is its server render",
      ),
    )
  })

  test("hydrate lands on the record as read", async () => {
    const routes = await scan({
      "app/pages/post.tsx": page('{ hydrate: "islands" }'),
      "app/pages/full.tsx": page('{ hydrate: "full" }'),
      "app/pages/about.tsx": page("{}"),
    })
    const by = Object.fromEntries(routes.map((route) => [route.name, route]))
    expect(by.post).toMatchObject({ hydrate: "islands" })
    expect(by.full).toMatchObject({ hydrate: "full" })
    expect(by.about).not.toHaveProperty("hydrate")
  })

  test("a (group) file's hydrate lands on its pathless record, and its path is not read", async () => {
    const [group] = await scan({
      "app/pages/(docs).tsx": page('{ hydrate: "full", path: "/x" }'),
      "app/pages/(docs)/guide.tsx": page("{}"),
    })
    expect(group).toMatchObject({ pathless: true, hydrate: "full" })
    expect(group!.path).not.toBe("/x")
  })

  test("hydrate in a slot or an intercepting folder fails, naming the file", async () => {
    const why = "a page in a slot or an intercepting folder takes the hydration mode of the page it renders in"
    expect(
      await failure({
        "app/pages/feed.tsx": page("{}"),
        "app/pages/feed/@modal/photo.tsx": page('{ hydrate: "full" }'),
      }),
    ).toBe(diagnostic("HAMUR_E1483", `meta.hydrate in app/pages/feed/@modal/photo.tsx: ${why}`))
  })

  test("a folder config that sets hydrate or serverOnly fails", async () => {
    for (const [key, value] of [
      ["hydrate", '"full"'],
      ["serverOnly", "true"],
    ])
      expect(
        await failure({
          "app/pages/a/x.tsx": page("{}"),
          "app/pages/a/_meta.ts": `export const meta = { ${key}: ${value} };`,
        }),
      ).toContain(`app/pages/a/_meta.ts sets meta.${key}, which is read per page`)
  })

  test("an alias keeps the route's params, a path keeps the params of its matchers", async () => {
    expect(await failure({ "app/pages/users/[id].tsx": page('{ alias: "/u/:name" }') })).toBe(
      diagnostic(
        "HAMUR_E1024",
        'meta.alias "/u/:name" in app/pages/users/[id].tsx must have the params of /users/:id (id)',
      ),
    )
    expect(await failure({ "app/pages/about.tsx": page('{ alias: "/a/:x" }') })).toBe(
      diagnostic("HAMUR_E1024", 'meta.alias "/a/:x" in app/pages/about.tsx must have the params of /about (none)'),
    )
    expect(
      await failure({
        "app/params/integer.ts": "export const match = () => true;",
        "app/pages/items/[id=integer].tsx": page('{ path: "/p/:slug" }'),
      }),
    ).toBe(
      diagnostic(
        "HAMUR_E1023",
        'meta.path "/p/:slug" in app/pages/items/[id=integer].tsx has no param "id" for the matcher "integer"',
      ),
    )
  })

  test("duplicates after the read name the key", async () => {
    expect(await failure({ "app/pages/a.tsx": "", "app/pages/x.tsx": page('{ alias: "/a" }') })).toContain(
      "Duplicate route /a:",
    )
    expect(await failure({ "app/pages/a.tsx": "", "app/pages/x.tsx": page('{ alias: "/a" }') })).toContain(
      "x.tsx (meta.alias)",
    )
    expect(await failure({ "app/pages/a.tsx": "", "app/pages/x.tsx": page('{ path: "/a" }') })).toContain(
      "x.tsx (meta.path)",
    )
    expect(await failure({ "app/pages/x.tsx": page('{ alias: ["/a", "/a"] }') })).toContain("Duplicate route /a:")
  })
})

describe("Markdown pages", () => {
  async function markdown(files: Record<string, string>): Promise<{ dir: string; routes: RouteRecord[] }> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-md-"))
    dirs.push(dir)
    for (const [file, source] of Object.entries(files)) {
      await mkdir(join(dir, file, ".."), { recursive: true })
      await writeFile(join(dir, file), source)
    }
    return { dir, routes: await scanPages({ pagesDir: dir, extensions: [".tsx", ".jsx"], markdown: true }) }
  }

  test("a .md file is a page and _error.md is no route boundary", async () => {
    const { dir, routes } = await markdown({
      "about.md": "# About\n",
      "docs/intro.md": "# Intro\n",
      "_error.md": "x",
      "index.tsx": "",
    })
    expect(
      flat(routes)
        .map((route) => [route.path, route.file])
        .sort(),
    ).toEqual([
      ["/", join(dir, "index.tsx")],
      ["/about", join(dir, "about.md")],
      ["/docs/intro", join(dir, "docs/intro.md")],
    ])
  })

  test("a .md page and a .tsx page for one path fail like two page files", async () => {
    const { dir } = await markdown({})
    await writeFile(join(dir, "about.md"), "# About\n")
    await writeFile(join(dir, "about.tsx"), "")
    await expect(scanPages({ pagesDir: dir, extensions: [".tsx", ".jsx"], markdown: true })).rejects.toThrow(
      `Duplicate route /about: ${join(dir, "about.md")} and ${join(dir, "about.tsx")}`,
    )
  })

  test("without markdown a .md file is not a page", async () => {
    const { routes } = await pages(["index.tsx", "about.md"])
    expect(flat(routes).map((route) => route.path)).toEqual(["/"])
  })

  test("frontmatter meta is read like a page's meta export", async () => {
    const { routes } = await markdown({
      "old.md": "---\nmeta:\n  path: /new\n  alias: /older\n  rules:\n    prerender: true\n---\n\n# Old\n",
    })
    expect(routes).toMatchObject([{ path: "/new", aliases: ["/older"], rules: { prerender: true } }])
  })

  test("frontmatter meta that is not a mapping fails the scan", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-md-"))
    dirs.push(dir)
    await mkdir(join(dir, "app/pages"), { recursive: true })
    await writeFile(join(dir, "app/pages/about.md"), "---\nmeta: wide\n---\n\n# About\n")
    await expect(
      scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx"], rootDir: dir, markdown: true }),
    ).rejects.toThrow("app/pages/about.md: HAMUR_E1114 frontmatter meta must be a mapping (got string)")
  })
})

describe("what a dynamicParams = false page adds to the 404 of an unlisted param", () => {
  async function needsOf(page: string, ext = ".tsx"): Promise<string[]> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
    dirs.push(dir)
    const file = join(dir, `[id]${ext}`)
    await writeFile(file, page)
    return refusalNeedsOf(file, undefined)
  }
  const component = "export default function Item() { return <p>item</p> }\n"

  test("a page exporting only its component and client hooks has none to give", async () => {
    expect(await needsOf(component)).toEqual([])
    expect(
      await needsOf(
        `${component}export const onEnter = () => {};\nexport const onStay = () => {};\nexport const onLeave = () => {};\nexport const shouldRefresh = () => true;\n`,
      ),
    ).toEqual([])
  })

  test("each export the 404 reads is a reason, the page file's names in source order", async () => {
    expect(await needsOf(`export const meta = { title: "Item" };\n${component}`)).toEqual([
      "its page file exports meta",
    ])
    expect(
      await needsOf(
        `${component}export const search = (query: unknown) => query;\nexport const meta = { layout: "docs" };\nexport { search as searchRetain };\n`,
      ),
    ).toEqual(["its page file exports search, meta, searchRetain"])
    expect(await needsOf(`${component}export * from "./shared.ts";\n`)).toEqual([
      "its page file re-exports everything of another module",
    ])
  })

  test("what the load file of the page adds", async () => {
    const FIXED = `export const entries = () => [{ id: "a" }];\nexport const dynamicParams = false;\nexport const load = () => ({});\n`
    const needsWith = async (load: string, page = component) => {
      const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
      dirs.push(dir)
      await mkdir(join(dir, "app/pages/item"), { recursive: true })
      await writeFile(join(dir, "app/pages/item/[id].tsx"), page)
      await writeFile(join(dir, "app/pages/item/[id].load.ts"), load)
      const routes = await scanPages({ pagesDir: join(dir, "app/pages"), extensions: [".tsx"], rootDir: dir })
      return routes[0]!.refusalNeeds
    }
    expect(await needsWith("export const load = () => ({});\n")).toBeUndefined()
    expect(await needsWith(FIXED)).toEqual([])
    expect(
      await needsWith(
        `${FIXED}export const head = () => ({});\nexport const blocking = false;\nexport const searchKeys = ["q"];\n`,
      ),
    ).toEqual([])
    expect(await needsWith(`${FIXED}export const headers = () => ({ "x-item": "1" });\n`)).toEqual([
      "its load file exports headers",
    ])
    expect(await needsWith(`${FIXED}export * from "./more.ts";\n`)).toEqual([
      "its load file re-exports everything of another module",
    ])
    expect(
      await needsWith(`${FIXED}export const headers = () => ({});\n`, `export const meta = {};\n${component}`),
    ).toEqual(["its page file exports meta", "its load file exports headers"])
  })

  test("reads, entries and a meta that sets dynamicParams alone are none", async () => {
    const built = "export const reads = {};\nexport const entries = [];\n"
    expect(await needsOf(`${built}export const meta = { dynamicParams: false };\n${component}`)).toEqual([])
    for (const meta of [
      'export const meta = { dynamicParams: false, title: "Item" };',
      "export const meta = { dynamicParams: false };\nmeta.title = pick();",
      "export const meta = {};",
    ])
      expect(await needsOf(`${built}${meta}\n${component}`), meta).toEqual(["its page file exports meta"])
  })

  const ONLY = "export const meta = { dynamicParams: false };\n"

  test.each([
    ["a head's key", `export default function Item() { useHead({ meta: [{ name: "a" }] }); return <p /> }`],
    ["a later key", `export default function Item() { return <p>{log({ a: 1, meta: 2 })}</p> }`],
    ["strings", `export default function Item() { return <p className="u-meta cx-ver">{log('meta', "a meta b")}</p> }`],
    ["JSX text and a meta element", `export default function Item() { return <p><meta name="a" />the meta</p> }`],
    ["template text", "export default function Item() { return <p>{`meta ${1} meta`}</p> }"],
    ["a comment", `// meta\nexport default function Item() { return <p>{/* meta */}</p> }`],
    ["a regular expression", `export default function Item() { return <p>{String(/meta/.test("x"))}</p> }`],
    [
      "members",
      `export default function Item({ data }) { return <p>{log(data.meta, data?.meta, import.meta.url)}</p> }`,
    ],
    [
      "a destructured key",
      `export default function Item(props) { const { meta: found } = props; return <p>{found}</p> }`,
    ],
    [
      "methods",
      `export default function Item() { return <p>{log({ meta() { return 1 }, get other() { return 2 } }, { get meta() { return 3 } })}</p> }`,
    ],
    [
      "class methods",
      `class A { meta(a = log()) {} static async meta() {} *meta() {} }\nexport default function Item() { return <p>{log(new A())}</p> }`,
    ],
    [
      "a private member",
      `class A { #meta = 1; read() { return this.#meta } }\nexport default function Item() { return <p>{log(new A())}</p> }`,
    ],
  ])("the word meta that is no reference to the binding leaves it dynamicParams alone: %s", async (_form, page) => {
    expect(await needsOf(`${ONLY}${page}\n`)).toEqual([])
  })

  test.each([
    ["a shorthand key", "log({ meta })"],
    ["a later shorthand key", "log({ a: 1, meta })"],
    ["an argument", "log(1, meta)"],
    ["a value", "log({ a: meta })"],
    ["a computed key", "log({ [meta]: 1 })"],
    ["a spread into an object", "log({ ...meta })"],
    ["a spread into a call", "log(...meta)"],
    ["a member of it", "log(meta.dynamicParams)"],
    ["a write to it", "log((meta.title = pick()))"],
    ["a template's placeholder", "log(`a ${meta.dynamicParams} b`)"],
    ["a ternary before the colon", "log(pick() ? meta : null)"],
    ["a call", "log(meta())"],
    ["a call before a block", "log(() => { if (meta()) { pick() } })"],
  ])("a reference to the meta binding keeps it: %s", async (_form, expression) => {
    const page = `export default function Item() { return <p>{${expression}}</p> }\n`
    expect(await needsOf(`${ONLY}${page}`)).toEqual(["its page file exports meta"])
  })

  test("meta exported under a second name keeps it", async () => {
    expect(await needsOf(`${ONLY}export { meta as onStay };\n${component}`)).toEqual(["its page file exports meta"])
  })

  test.each([
    ["React", "", ".tsx"],
    ["React, classic", "/** @jsxRuntime classic */\n", ".tsx"],
    ["Preact", "/** @jsxImportSource preact */\n", ".tsx"],
    ["Solid", "/** @jsxImportSource solid-js */\n", ".tsx"],
    ["JavaScript", "", ".jsx"],
  ])("useHead({ meta }) in a JSX page is no reference: %s", async (_compiler, pragma, ext) => {
    const page = `${pragma}${ONLY}export default function Item() {
  useHead({ meta: [{ name: "description", content: "meta" }] });
  return <div className="u-meta"><meta itemProp="meta" />meta</div>
}\n`
    expect(await needsOf(page, ext)).toEqual([])
  })

  test("a page file whose exports the build does not list is a reason", async () => {
    expect(
      await needsOf(`<script setup lang="ts">\nconst a = 1;\n</script>\n<template><p>item</p></template>`, ".vue"),
    ).toEqual(["its page file is a .vue file, whose exports the build does not list"])
  })
})

test.each([
  [
    "[id].mdx",
    "export const dynamicParams = false",
    "dynamicParams; write it in the frontmatter: meta: { dynamicParams: false }",
  ],
  ["[id].mdx", "export const generateStaticParams = []", "generateStaticParams; export entries in its place"],
])("%s with %s fails, with the place it goes", async (name, statement, advice) => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-scan-"))
  dirs.push(dir)
  const pagesDir = join(dir, "app/pages")
  await mkdir(pagesDir, { recursive: true })
  await writeFile(join(pagesDir, name), `${statement}\n\n# Text\n`)
  await expect(scanPages({ pagesDir, extensions: [".tsx"], rootDir: dir, markdown: true })).rejects.toThrow(
    `app/pages/${name} exports ${advice}`,
  )
})
