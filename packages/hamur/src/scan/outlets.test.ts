import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { hiddenChildren } from "./outlets.ts"
import type { RouteRecord } from "./types.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function app(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-outlets-"))
  dirs.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

const parent = (root: string, file: string, name = "item"): RouteRecord => ({
  name,
  path: `/${name}`,
  file: join(root, file),
  children: [{ name: `${name}-id`, path: `/${name}/:id`, file: join(root, `${name}/[id].tsx`), children: [] }],
})

test("a page with children that mentions no Outlet hides them", async () => {
  const root = await app({ "item.tsx": "export default () => <h1>List</h1>\n" })
  expect(hiddenChildren([parent(root, "item.tsx")], root)).toEqual([
    'Route "item" rendered no Outlet; "item-id" is not shown',
  ])
})

test("a page that renders an Outlet or its children is not warned about", async () => {
  const root = await app({
    "outlet.tsx": 'import { Outlet } from "@hamur/adapter-react"\nexport default () => <Outlet />\n',
    "children.tsx": "export default ({ children }) => <div>{children}</div>\n",
    "snippet.svelte": "<script>let { children } = $props()</script>\n{@render children()}\n",
  })
  expect(
    hiddenChildren(
      [parent(root, "outlet.tsx", "a"), parent(root, "children.tsx", "b"), parent(root, "snippet.svelte", "c")],
      root,
    ),
  ).toEqual([])
})

test("a page that reaches an Outlet through a file it imports is not warned about", async () => {
  const root = await app({
    "item.tsx": 'import { Frame } from "./frames/frame.tsx"\nexport default () => <Frame />\n',
    "frames/frame.tsx": 'import { Shell } from "./shell.tsx"\nexport const Frame = () => <Shell />\n',
    "frames/shell.tsx": 'import { Outlet } from "@hamur/adapter-react"\nexport const Shell = () => <Outlet />\n',
  })
  expect(hiddenChildren([parent(root, "item.tsx")], root)).toEqual([])
})

test("a page whose imports never mention an Outlet hides its children, and a package is no reason to doubt it", async () => {
  const root = await app({
    "item.tsx":
      'import { useRoute } from "@hamur/adapter-react"\nimport { Card } from "./card.tsx"\nexport default () => <Card />\n',
    "card.tsx": "export const Card = () => <p>Card</p>\n",
  })
  expect(hiddenChildren([parent(root, "item.tsx")], root)).toHaveLength(1)
})

test("a page with an import the build cannot resolve is not judged", async () => {
  const root = await app({ "item.tsx": 'import { Frame } from "./missing.tsx"\nexport default () => <Frame />\n' })
  expect(hiddenChildren([parent(root, "item.tsx")], root)).toEqual([])
})

test("a Markdown page with children hides them, and a page without children is not judged", async () => {
  const root = await app({ "item.md": "# Items\n", "leaf.tsx": "export default () => <h1>Leaf</h1>\n" })
  const leaf: RouteRecord = { name: "leaf", path: "/leaf", file: join(root, "leaf.tsx"), children: [] }
  expect(hiddenChildren([parent(root, "item.md"), leaf], root)).toHaveLength(1)
})

test("a child that has children of its own is judged too", async () => {
  const root = await app({
    "item.tsx": "export default ({ children }) => <div>{children}</div>\n",
    "inner.tsx": "export default () => <h1>Inner</h1>\n",
  })
  const outer = parent(root, "item.tsx")
  outer.children = [{ ...parent(root, "inner.tsx", "item-inner"), name: "item-inner", children: outer.children }]
  expect(hiddenChildren([outer], root)).toEqual(['Route "item-inner" rendered no Outlet; "item-id" is not shown'])
})
