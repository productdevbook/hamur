import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

const SENTINEL = "react.memo_cache_sentinel"
const PROBE = `export default function Probe({ items }: { items: string[] }) {
  return <ul>{items.map((item) => <li key={item}>compiler-probe-{item}</li>)}</ul>;
}
`

const prepare = async (root: string) => {
  await mkdir(join(root, "app/pages"), { recursive: true })
  await writeFile(join(root, "app/pages/compiler-probe.tsx"), PROBE)
}

const sentinels = (dir: string, extension: RegExp) =>
  (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => extension.test(file))
    .reduce((count, file) => count + readFileSync(join(dir, file), "utf8").split(SENTINEL).length - 1, 0)

let plain: Fixture
let compiled: Fixture

beforeAll(async () => {
  plain = await buildFixture("conformance-react", { prepare })
  compiled = await buildFixture("conformance-react", { prepare, config: { experimental: { reactCompiler: true } } })
}, 180_000)

afterAll(async () => {
  await plain.close()
  await compiled.close()
})

test("the client chunks of a build with experimental.reactCompiler hold the compiler's memo-cache sentinel", () => {
  const client = (app: Fixture) => sentinels(join(app.root, ".output/public"), /\.js$/)
  expect(client(compiled)).toBeGreaterThan(client(plain))
})

test("the server output of a build with experimental.reactCompiler is not memoized", () => {
  const server = (app: Fixture) => sentinels(join(app.root, ".output/server"), /\.mjs$/)
  expect(server(compiled)).toBe(server(plain))
})

test("the compiled app still renders its pages", async () => {
  expect(await compiled.html("/")).toContain("Home")
})

test("the key is a load error outside a react app and for a non-boolean", async () => {
  await expect(buildFixture("conformance-vue", { config: { experimental: { reactCompiler: true } } })).rejects.toThrow(
    `experimental.reactCompiler needs react as the framework or in experimental.islandLibraries (framework is "vue")`,
  )
  await expect(
    buildFixture("conformance-react", { config: { experimental: { reactCompiler: "yes" as never } } }),
  ).rejects.toThrow(`experimental.reactCompiler must be a boolean (got "yes")`)
})
