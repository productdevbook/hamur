import { expect, test } from "bun:test"
import { menu } from "./lib/nav.ts"
import { SECTIONS, pagesOf } from "./lib/nav-groups.ts"

test("the menu is shared only within the configuration that selected its pages", () => {
  const missing: string[] = []
  const all = menu(missing)
  expect(menu(missing)).toBe(all)
  expect(all.pages.map((page) => page.path)).toEqual(SECTIONS.flatMap(pagesOf))
  const [first, next] = all.pages
  const older = menu([first!.path])
  expect(older.byPath.has(first!.path)).toBe(false)
  expect(older.first.get(first!.section)?.path).toBe(next!.path)
  expect(older.groups.get(first!.group)?.map((page) => page.path)).not.toContain(first!.path)
  expect(all.first.get(first!.section)).toBe(first)
})
