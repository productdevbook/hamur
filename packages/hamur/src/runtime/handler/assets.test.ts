import { expect, test } from "bun:test"
import type { Manifest } from "../../build/context.ts"
import { islandAssets, islandModules, islandPayloadKeys, islandPluginsOf, type IslandPageRender } from "./assets.ts"

const islands: NonNullable<Manifest["islands"]> = {
  runtime: "/_hamur/islands.js",
  js: [],
  chunks: {
    "islands/Counter": { js: ["/_hamur/counter.js"], css: [] },
    "islands/Greeting": { js: ["/_hamur/greeting.js"], css: [] },
    "island-libraries/react": { js: ["/_hamur/react.js"], css: [] },
    "island-libraries/html": { js: ["/_hamur/html.js"], css: [] },
    "island-app": { js: ["/_hamur/island-app.js"], css: [] },
  },
  appLibraries: ["react"],
  plugins: [
    { file: "app/plugins/count.ts", payload: [], js: ["/_hamur/count.js"] },
    {
      file: "@hamur/i18n/src/runtime/plugin.ts",
      payload: ["i18n", "i18nCatalog"],
      js: ["/_hamur/i18n.js"],
      keys: ["islands/Greeting"],
      links: true,
    },
    { file: "@hamur/seo/src/runtime/schema-plugin.ts", payload: [], js: ["/_hamur/seo.js"], keys: ["islands/Schema"] },
    { file: "@hamur/content/src/runtime/page-plugin.ts", payload: [], js: ["/_hamur/content.js"], keys: [] },
  ],
}

const manifest = { publicPath: "/_hamur/", entry: "/_hamur/e.js", css: [], routes: {}, islands } as Manifest

const page = (render: Partial<IslandPageRender>): IslandPageRender => ({
  keys: ["islands/Counter", "island-libraries/react"],
  only: [],
  linked: false,
  serverIslands: false,
  ...render,
})

const I18N = "@hamur/i18n/src/runtime/plugin.ts"
const SEO = "@hamur/seo/src/runtime/schema-plugin.ts"
const CONTENT = "@hamur/content/src/runtime/page-plugin.ts"
const OWN = "app/plugins/count.ts"

test("a plugin without islands runs on every island page, and one with keys only on a page that rendered one of them", () => {
  expect(islandPluginsOf(islands, page({}))).toEqual([OWN])
  expect(islandPluginsOf(islands, page({ keys: ["islands/Greeting", "island-libraries/react"] }))).toEqual([OWN, I18N])
  expect(islandPluginsOf({ ...islands, plugins: [] }, page({}))).toEqual([])
})

test("a link plugin runs where an island rendered a Link, or an on=only island of a library that reads the app holds markup the server never saw", () => {
  expect(islandPluginsOf(islands, page({ linked: true }))).toEqual([OWN, I18N])
  expect(islandPluginsOf(islands, page({ only: ["react"] }))).toEqual([OWN, I18N])
  expect(islandPluginsOf(islands, page({ only: ["html"] }))).toEqual([OWN])
})

test("a page with a server island runs every plugin with keys or links, but one no island reads", () => {
  expect(islandPluginsOf(islands, page({ serverIslands: true }))).toEqual([OWN, I18N, SEO])
})

test("a listed plugin the server ran adds each plugin it names in dependsOn, in table order", () => {
  const ran = [
    { name: "schema", file: SEO, dependsOn: [] },
    { name: "i18n", file: I18N, dependsOn: ["page"] },
    { name: "page", file: CONTENT, dependsOn: ["schema"] },
    { name: "auth", file: "@hamur/auth/src/runtime/plugin.ts", dependsOn: [] },
  ]
  expect(islandPluginsOf(islands, page({ linked: true, ran }))).toEqual([OWN, I18N, SEO, CONTENT])
  expect(islandPluginsOf(islands, page({ ran }))).toEqual([OWN])
})

test("an island page carries authz and the payload keys of its island plugins only, and preloads their chunks and the islands' app", () => {
  const modulePayload = { authz: { a: 1 }, i18n: { locale: "fr" }, i18nCatalog: {}, rows: [1] }
  expect(islandModules(modulePayload, islandPayloadKeys(islands, [OWN]))).toEqual({ modules: { authz: { a: 1 } } })
  expect(islandModules(modulePayload, islandPayloadKeys(islands, [OWN, I18N]))).toEqual({
    modules: { authz: { a: 1 }, i18n: { locale: "fr" }, i18nCatalog: {} },
  })
  const html = ["islands/Clock", "island-libraries/html"]
  expect(islandAssets(manifest, islands, html, []).js).toEqual(["/_hamur/html.js"])
  expect(islandAssets(manifest, islands, html, [], [OWN]).js).toEqual([
    "/_hamur/count.js",
    "/_hamur/html.js",
    "/_hamur/island-app.js",
  ])
  const react = islandAssets(manifest, islands, ["islands/Counter", "island-libraries/react"], [], [OWN, I18N]).js
  expect(react).toContain("/_hamur/i18n.js")
  expect(react).not.toContain("/_hamur/seo.js")
})
