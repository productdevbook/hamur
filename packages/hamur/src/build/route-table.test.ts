import { afterEach, expect, test } from "bun:test"
import { utimes } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { createContext, rescanSources } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const KIT = JSON.stringify(join(import.meta.dir, "../kit/index.ts"))
let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const page = (name: string) => `export default () => ${JSON.stringify(name)};\n`
const summary = (
  routes: { name: string; path: string; file: string; children: unknown[] }[],
  root: string,
): unknown[] =>
  routes.map((route) => ({
    name: route.name,
    path: route.path,
    file: posix(route.file.slice(root.length + 1)),
    children: summary(route.children as never, root),
  }))

test("two pages directories resolving one path fail the build naming both files", async () => {
  app = await createApp(
    { "app/pages/about.ts": page("a"), "app/admin-pages/about.ts": page("b") },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", dir: { pages: ["pages", "admin-pages"] } }));`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `Duplicate route /about: ${join(app.root, "app/pages/about.ts")} and ${join(app.root, "app/admin-pages/about.ts")}`,
  )
})

test("two pages directories with one route name fail the build naming both files", async () => {
  app = await createApp(
    { "app/pages/a-b.ts": page("a"), "app/more/a/b.ts": page("b") },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", dir: { pages: ["pages", "more"] } }));`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `Duplicate route name "a-b": ${join(app.root, "app/pages/a-b.ts")} and ${join(app.root, "app/more/a/b.ts")}`,
  )
})

test("dir.pages and dir.layouts name the folders the scan reads; dir.middleware registers nothing", async () => {
  app = await createApp(
    {
      "app/routes-a/index.ts": page("home"),
      "app/routes-b/docs.ts": page("docs"),
      "app/pages/ignored.ts": page("no"),
      "app/views/default.ts": page(""),
      "app/guards/auth.ts": "export default () => {};\n",
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", dir: { pages: ["routes-a", "routes-b"], layouts: "views", middleware: "guards" } }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  expect(hamur.routes.map((route) => route.path)).toEqual(["/", "/docs"])
  expect(hamur.layouts.map((layout) => layout.file)).toEqual([join(app.root, "app/views/default.ts")])
  expect(hamur.middleware).toEqual([])
})

test("app/routes.ts gets the scanned routes and its table is the routes, files relative to srcDir", async () => {
  app = await createApp({
    "app/pages/about.ts": page("about"),
    "app/screens/home.ts": page("home"),
    "app/screens/users.ts": page("users"),
    "app/screens/user.ts": `import { param, read } from "hamur/app";\nconst loadUser = ({ id }) => id;\nexport const reads = { user: read(loadUser, { id: param("id") }) };\n${page("user")}`,
    "app/screens/users-index.ts": page("users index"),
    "app/routes.ts": `import { index, prefix, route } from ${KIT};
export default (scanned) => [
  ...prefix("/docs", scanned),
  index("screens/home.ts"),
  route("users", "screens/users.ts", [index("screens/users-index.ts"), route(":id", "screens/user.ts")]),
];
`,
  })
  const hamur = await createContext({ rootDir: app.root })
  expect(summary(hamur.routes, app.root)).toEqual([
    { name: "docs-about", path: "/docs/about", file: "app/pages/about.ts", children: [] },
    { name: "index", path: "/", file: "app/screens/home.ts", children: [] },
    {
      name: "users",
      path: "/users",
      file: "app/screens/users.ts",
      children: [
        { name: "users-index", path: "/users", file: "app/screens/users-index.ts", children: [] },
        { name: "users-id", path: "/users/:id", file: "app/screens/user.ts", children: [] },
      ],
    },
  ])
  expect(hamur.routes[2]!.children[1]!.reads).toEqual({ user: { i: { id: { "~p": "id" } }, code: true } })
  const types = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  expect(types).toContain(`    "users-id": { id: string };`)
  expect(types).not.toContain(`"about"`)
})

test.each([
  ["ts", "Run: hamur upgrade --fix"],
  ["tsx", "Write them by hand and delete the file"],
])("a .load.%s file beside the page of a record of app/routes.ts fails with what to do", async (suffix, next) => {
  app = await createApp({
    "app/screens/user.ts": page("user"),
    [`app/screens/user.load.${suffix}`]: "export const load = () => ({});\n",
    "app/routes.ts": `import { route } from ${KIT};\nexport default () => [route("/users/:id", "screens/user.ts")];\n`,
  })
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `app/screens/user.load.${suffix}: HAMUR_E1507 load files are gone; the page names its data in export const reads. ${next}`,
  )
})

test("a record of app/routes.ts is checked as a scanned one, the message naming app/routes.ts", async () => {
  app = await createApp({
    "app/pages/about.ts": page("about"),
    "app/screens/about.ts": page("again"),
    "app/routes.ts": `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/about", "screens/about.ts")];\n`,
  })
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `app/routes.ts: HAMUR_E1043 Duplicate route /about: ${join(app.root, "app/pages/about.ts")} and ${join(app.root, "app/screens/about.ts")}`,
  )

  await app.write(
    "app/routes.ts",
    `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/x/:id/:id", "screens/about.ts")];\n`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    `app/routes.ts: HAMUR_E1040 Invalid route pattern "/x/:id/:id": duplicate param "id" (from ${join(app.root, "app/screens/about.ts")})`,
  )

  await app.write(
    "app/routes.ts",
    `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/gone", "screens/gone.ts")];\n`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    "app/routes.ts: HAMUR_E1133 the route /gone renders app/screens/gone.ts, which does not exist",
  )

  await app.write("app/routes.ts", "export default [];\n")
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    "app/routes.ts must default-export a function (scanned: RouteRecord[]) => RouteRecord[] (got an array)",
  )

  await app.write("app/routes.ts", "export default () => ({});\n")
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    "app/routes.ts must return an array of route records (got an object)",
  )
})

test("a module's pages:extend runs before app/routes.ts, which sees its route", async () => {
  app = await createApp(
    {
      "modules/extra.ts": `import { addPage, defineModule } from ${KIT};\nexport default defineModule({ meta: { name: "extra" }, setup() { addPage({ name: "extra", path: "/extra", file: ${JSON.stringify("/dev/null")} }); } });\n`,
      "app/pages/index.ts": page("home"),
      "app/routes.ts": "export default (scanned) => scanned.filter((route) => route.name !== 'extra');\n",
    },
    `import extra from "./modules/extra.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [extra()] }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  expect(hamur.routes.map((route) => route.name)).toEqual(["index"])
})

test("a rescan reads an edited app/routes.ts", async () => {
  app = await createApp({
    "app/pages/index.ts": page("home"),
    "app/screens/a.ts": page("a"),
    "app/routes.ts": `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/a", "screens/a.ts")];\n`,
  })
  const hamur = await createContext({ rootDir: app.root })
  expect(hamur.routes.map((route) => route.path)).toEqual(["/", "/a"])
  const file = join(app.root, "app/routes.ts")
  await app.write(
    "app/routes.ts",
    `import { route } from ${KIT};\nexport default (scanned) => [...scanned, route("/b", "screens/a.ts")];\n`,
  )
  const later = new Date(Date.now() + 10_000)
  await utimes(file, later, later)
  await rescanSources(hamur)
  expect(hamur.routes.map((route) => route.path)).toEqual(["/", "/b"])
})
