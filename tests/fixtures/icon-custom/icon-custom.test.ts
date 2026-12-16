import { afterAll, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import icon from "../../../packages/icon/src/index.ts"

const fixtures: Fixture[] = []

afterAll(async () => {
  for (const fixture of fixtures) await fixture.close()
})

const svgOf = (html: string, name: string): string =>
  html.match(new RegExp(`<svg[^>]*data-hamur-icon="${name}"[^>]*>.*?</svg>`))?.[0] ?? ""

test("custom collections render in the server HTML, sanitised, and are served by the endpoint", async () => {
  const app = await buildFixture("icon-custom", { preset: "bun" })
  fixtures.push(app)
  const html = await app.html("/")
  expect(svgOf(html, "brand:logo")).toContain('<g fill="none" stroke="currentColor"><path d="M1 2h3"></path></g>')
  const evil = svgOf(html, "brand:evil")
  expect(evil).toContain('<path d="M5 6h7"></path>')
  expect(evil).not.toMatch(/script|onload|onclick|alert/)
  expect(svgOf(html, "social:deep-y")).toContain('viewBox="0 0 16 16"')
  expect(svgOf(html, "brand:added")).not.toContain("<path")
  const body = (await app.json("/_hamur/icons/brand.json?icons=logo,evil")) as {
    icons: Record<string, { body: string; width: number }>
  }
  expect(Object.keys(body.icons)).toEqual(["logo", "evil"])
  expect(JSON.stringify(body)).not.toMatch(/script|onload/)
}, 120_000)

test("a file with no <svg> element fails the build with its path", async () => {
  await expect(
    buildFixture("icon-custom", {
      preset: "bun",
      prepare: (root) => writeFile(join(root, "app/assets/icons/a.svg"), "<div/>"),
    }),
  ).rejects.toThrow("app/assets/icons/a.svg: HAMUR_E5905 not an SVG file (no <svg> element)")
}, 120_000)

test("a prefix of an installed collection fails the build", async () => {
  const prepare = async (root: string) => {
    const { mkdir } = await import("node:fs/promises")
    await mkdir(join(root, "node_modules/@iconify-json/mdi"), { recursive: true })
    await writeFile(
      join(root, "node_modules/@iconify-json/mdi/icons.json"),
      JSON.stringify({ prefix: "mdi", icons: {} }),
    )
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ name: "icon-custom", type: "module", dependencies: { "@iconify-json/mdi": "*" } }),
    )
  }
  await expect(
    buildFixture("icon-custom", {
      preset: "bun",
      prepare,
      config: { use: [icon({ customCollections: [{ prefix: "mdi", dir: "./app/assets/icons" }] })] },
    }),
  ).rejects.toThrow('icon.customCollections[0].prefix "mdi" is already an installed collection')
}, 120_000)
