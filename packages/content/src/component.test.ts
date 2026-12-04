import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setupConfig } from "./config.ts"

let root: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-component-"))
})

afterAll(() => rm(root, { recursive: true, force: true }))

let cases = 0
const load = async (component: string) => {
  const dir = join(root, `case-${cases++}`)
  const components = join(dir, "app/components")
  await mkdir(components, { recursive: true })
  const schema =
    'export const propsSchema = { "~standard": { version: 1, vendor: "t", validate: (value) => ({ value }) } };\n'
  await writeFile(join(dir, "package.json"), JSON.stringify({ imports: { "#app/*": "./app/*" } }))
  await writeFile(join(components, "Hero.ts"), schema)
  await writeFile(join(components, "Bare.ts"), "export default function Bare() {}\n")
  await writeFile(join(components, "Card.vue"), "<template><p /></template>\n")
  await writeFile(join(components, "Tile.svelte"), "<p />\n")
  await writeFile(join(components, "Tile.props.ts"), schema)
  await writeFile(
    join(dir, "content.config.ts"),
    `import { fromComponent } from ${JSON.stringify(join(import.meta.dir, "component.ts"))};\nexport default { collections: { x: { type: "data", source: "x/*.yml", schema: fromComponent(${JSON.stringify(component)}) } } };\n`,
  )
  return setupConfig(dir)
}

test("fromComponent replaces the schema with the component's propsSchema", async () => {
  const config = await load("#app/components/Hero")
  expect(config.collections.x!.schema!["~standard"].vendor).toBe("t")
})

test("a .vue or .svelte component reads propsSchema from its sibling .props.ts", async () => {
  expect((await load("#app/components/Tile")).collections.x!.schema!["~standard"].vendor).toBe("t")
  expect((await load("#app/components/Tile.svelte")).collections.x!.schema!["~standard"].vendor).toBe("t")
})

test("a component without propsSchema fails", async () => {
  await expect(load("#app/components/Bare")).rejects.toThrow(
    "fromComponent: #app/components/Bare exports no propsSchema",
  )
})

test("a .vue component without a .props.ts and a missing file fail", async () => {
  await expect(load("#app/components/Card")).rejects.toThrow(
    "fromComponent: #app/components/Card.vue is not importable at build; export propsSchema from #app/components/Card.props.ts",
  )
  await expect(load("#app/components/Nope")).rejects.toThrow("fromComponent: #app/components/Nope not found")
})
