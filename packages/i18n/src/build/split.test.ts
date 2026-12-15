import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { HamurContext, RouteRecord } from "hamur/kit"
import { createSplitReader, islandPages, planIslands, readKeys } from "./split.ts"

const keys = (source: string) => {
  const read = readKeys(source)
  return { keys: [...read.keys].sort(), dynamic: read.dynamic }
}

test("literal keys of t, t.rich and an untemplated backtick call are read", () => {
  expect(keys('const { t } = useI18n();\nt("a.b");\nt.rich("c", {}, {});\nt(`d.e`);\nt(\'f\', { n: 1 });')).toEqual({
    keys: ["a.b", "c", "d.e", "f"],
    dynamic: false,
  })
})

test("a destructured alias and a whole result bound to a name are followed", () => {
  expect(
    keys(
      'const { t: tr, n } = useI18n();\ntr("x");\nconst i18n = useTranslation(event);\ni18n.t("y");\ni18n.t.rich("z");',
    ),
  ).toEqual({ keys: ["x", "y", "z"], dynamic: false })
})

test("a key that is not a literal makes the file dynamic", () => {
  for (const call of ["t(key)", 't("a." + n)', "t(`a.${n}`)", 't(cond ? "a" : "b")', 't("a\\n")']) {
    expect(keys("const { t } = useI18n();\n" + call).dynamic, call).toBe(true)
  }
})

test("useTranslation(event).t() called in place is read, with the offset of the first call of each key", () => {
  const source =
    'const a = (await useTranslation(event)).t("x.y");\nconst b = (await useTranslation(event)).t.rich("z");\nconst c = useTranslation(e).t("x.y");'
  const read = readKeys(source)
  expect([...read.keys].sort()).toEqual(["x.y", "z"])
  expect(read.positions.get("x.y")).toBe(source.indexOf("useTranslation"))
  expect(read.dynamic).toBe(false)
})

test("a call of a name no useI18n result was bound to, and t() with no argument, read nothing", () => {
  expect(keys('t("a");\nconst { t } = other();\nt("b");')).toEqual({ keys: [], dynamic: false })
  expect(keys('const { t } = useI18n();\nt();\nobj.t("c");')).toEqual({ keys: [], dynamic: false })
})

test("t.dynamic with a literal key is a key and with any other key makes the file dynamic, except for extract", () => {
  expect(
    keys(
      'const { t } = useI18n();\nt.dynamic("promo.title");\nconst i18n = useTranslation(event);\ni18n.t.dynamic("a", { n: 1 });\n(await useTranslation(event)).t.dynamic("b");',
    ),
  ).toEqual({ keys: ["a", "b", "promo.title"], dynamic: false })
  const source = 'const { t } = useI18n();\nt("a");\nt.dynamic(key);'
  expect(readKeys(source)).toMatchObject({ dynamic: true, at: source.indexOf("t.dynamic") })
  const extracted = readKeys('const { t } = useI18n();\nt("a");\nt.dynamic(key);\nt.dynamic("cms.only");', false)
  expect({ keys: [...extracted.keys], dynamic: extracted.dynamic }).toEqual({ keys: ["a"], dynamic: false })
})

test("the offset of the first non-literal call is kept", () => {
  const source = 'const { t } = useI18n();\nt("a");\nt(key);'
  expect(readKeys(source).at).toBe(source.indexOf("t(key)"))
  expect(readKeys('const { t } = useI18n();\nt("a");').at).toBeUndefined()
})

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-split-"))
  await mkdir(join(dir, "app/components"), { recursive: true })
  await writeFile(
    join(dir, "app/page.tsx"),
    'import { Card } from "./components/Card";\nimport "react";\nconst later = () => import("./components/Later");\nexport default () => Card;\nconst { t } = useI18n();\nt("page.one");',
  )
  await writeFile(
    join(dir, "app/components/Card.tsx"),
    'const { t } = useI18n();\nexport const Card = t("card.title");',
  )
  await writeFile(
    join(dir, "app/components/Later.tsx"),
    'const { t } = useI18n();\nexport const Later = t("later.title");',
  )
})
afterAll(() => rm(dir, { recursive: true, force: true }))

test("the static imports under the roots are read, a dynamic import is not", async () => {
  const reader = createSplitReader([dir])
  const read = await reader.read([join(dir, "app/page.tsx")])
  expect([...read.keys].sort()).toEqual(["card.title", "page.one"])
  expect(read.dynamic).toEqual([])
})

const route = (name: string, file: string, extra: Partial<RouteRecord> = {}): RouteRecord => ({
  name,
  path: "/" + name,
  file,
  children: [],
  ...extra,
})

test("the island pages are the routes the build resolved as such, by base name, under islands", () => {
  const routes = [
    route("shop", "shop.tsx", {
      hydrate: "islands",
      islands: true,
      children: [
        route("shop-cart", "cart.tsx", { islands: true }),
        route("shop-editor", "editor.tsx", { hydrate: "full" }),
      ],
    }),
    route("shop___fr", "shop.tsx", { hydrate: "islands", islands: true }),
    route("about", "about.tsx"),
    route("full", "full.tsx", { hydrate: "full" }),
  ]
  const hamur = (islands: boolean) => ({ options: { islands }, routes }) as unknown as HamurContext
  expect(islandPages(hamur(true))).toEqual(["shop", "shop-cart"])
  expect(islandPages(hamur(false))).toEqual([])
})

test("the islands' keys are those of the island files, the browser's plugins and what they import, import() too, never a page's", async () => {
  await mkdir(join(dir, "app/islands"), { recursive: true })
  await mkdir(join(dir, "app/plugins"), { recursive: true })
  await writeFile(
    join(dir, "app/islands/Buy.tsx"),
    'import { Card } from "../components/Card";\nconst later = () => import("../components/Later");\nconst { t } = useI18n();\nexport default () => t("buy.label") + Card;',
  )
  await writeFile(join(dir, "app/plugins/toast.client.ts"), 'const { t } = useI18n();\nt("toast.saved");')
  await writeFile(join(dir, "app/plugins/audit.server.ts"), 'const { t } = useI18n();\nt("audit.line");')
  const hamur = {
    options: { rootDir: dir, layers: [] },
    islands: [{ name: "Buy", key: "islands/Buy", file: join(dir, "app/islands/Buy.tsx") }],
    plugins: [
      { src: join(dir, "app/plugins/toast.client.ts"), mode: "client" },
      { src: join(dir, "app/plugins/audit.server.ts"), mode: "server" },
    ],
  } as unknown as HamurContext
  const read = await planIslands(hamur)
  expect([...read.keys].sort()).toEqual(["buy.label", "card.title", "later.title", "toast.saved"])
  expect(read.dynamic).toEqual([])
})
