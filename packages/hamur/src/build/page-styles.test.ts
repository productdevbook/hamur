import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { basename, isAbsolute, join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { serverTargetOf } from "../presets/index.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { pageStyles } from "./page-styles.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const sheet = (name: string) => `.sheet-${name} { --name: "${name}" }`

const FILES = {
  "app/components/base.module.css": sheet("base"),
  "app/components/badge.module.css": `.sheet-badge { composes: sheet-base from "./base.module.css"; --name: "badge" }`,
  "app/components/Badge.ts": `import styles from "./badge.module.css"; export const badge = () => styles["sheet-badge"];`,
  "app/components/card.css": sheet("card"),
  "app/components/Card.ts": `import { badge } from "./Badge.ts"; import "./card.css"; export const card = () => "card" + badge();`,
  "app/components/later.css": sheet("later"),
  "app/components/Later.ts": `import { card } from "./Card.ts"; import "./later.css"; export const later = () => "later" + card();`,
  "app/styles/home.css": sheet("home"),
  "app/styles/about.css": sheet("about"),
  "app/styles/lazy.css": sheet("lazy"),
  "app/pages/index.ts": `import { card } from "../components/Card.ts"; import "../styles/home.css"; export default () => card();`,
  "app/pages/about.ts": `import "../components/card.css"; import { badge } from "../components/Badge.ts"; import { card } from "../components/Card.ts"; import "../styles/about.css"; import "../components/card.css"; export default () => badge() + card();`,
  "app/pages/lazy.ts": `import "../styles/lazy.css"; export default () => { void import("../components/Later.ts").then(({ later }) => later()); return "lazy"; };`,
  "app/pages/kit.ts": `import { used } from "styled-kit"; export default () => used();`,
  "app/pages/plain.ts": `export default () => "plain";`,
  "node_modules/styled-kit/package.json": JSON.stringify({
    name: "styled-kit",
    version: "1.0.0",
    type: "module",
    main: "index.js",
    sideEffects: ["*.css"],
  }),
  "node_modules/styled-kit/index.js": `export { used } from "./used.js"; export { unused } from "./unused.js";`,
  "node_modules/styled-kit/used.js": `import "./used.css"; export const used = () => "used";`,
  "node_modules/styled-kit/unused.js": `import "./unused.css"; export const unused = () => "unused";`,
  "node_modules/styled-kit/used.css": sheet("used"),
  "node_modules/styled-kit/unused.css": sheet("unused"),
}
const PAGES = ["index", "about", "lazy", "kit", "plain"]

test.each([
  ["bun", "bun"],
  ["node", "node"],
  ["cloudflare", "browser"],
] as const)(
  "with the %s preset each page lists its stylesheets in the order of the client build, and nothing is written",
  async (preset, target) => {
    const app = await createApp(FILES, `export default { framework: "fake", preset: "${preset}" };`)
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    expect(serverTargetOf(hamur.options)).toBe(target)

    const page = (name: string) => join(app.root, "app/pages", `${name}.ts`)
    const styles = await pageStyles(hamur, PAGES.map(page))
    expect(existsSync(join(app.root, ".output"))).toBe(false)
    const specifiers = [...styles.values()].flat()
    expect(specifiers.filter((specifier) => !isAbsolute(specifier) || !specifier.endsWith(".css"))).toEqual([])
    const listed = Object.fromEntries(
      PAGES.map((name) => [name, styles.get(page(name))!.map((specifier) => basename(specifier).split(".")[0]!)]),
    )

    const { manifest } = await buildClient(hamur)
    const linked: Record<string, string[]> = {}
    for (const name of PAGES) {
      const css = await Promise.all(
        manifest.routes[name]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
      )
      linked[name] = [...css.join("\n").matchAll(/sheet-([a-z]+)/g)].map((match) => match[1]!)
    }

    expect(listed).toEqual(linked)
    expect(listed["index"]).toEqual(["base", "badge", "card", "home"])
    expect(listed["about"]!.toSorted()).toEqual(["about", "badge", "base", "card"])
    expect(listed["lazy"]!.toSorted()).toEqual(["badge", "base", "card", "later", "lazy"])
    expect(listed["kit"]).toContain("used")
    expect(listed["plain"]).toEqual([])
  },
  60_000,
)

test("no build runs without a file", async () => {
  const app = await createApp({ "app/pages/index.ts": FILES["app/pages/plain.ts"] })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  hamur.hooks.hook("build:server:config", () => {
    throw new Error("a build ran")
  })
  expect(await pageStyles(hamur, [])).toEqual(new Map())
}, 60_000)
