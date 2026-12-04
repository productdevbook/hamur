import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../utils/app.ts"

describe.each(["react", "vue"])("content-props-%s · fromComponent", (library) => {
  const name = `content-props-${library}`
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture(name)
  }, 120_000)

  afterAll(() => app.close())

  test("K109 · an entry that satisfies the component's propsSchema is in the collection", async () => {
    const heroes = await app.json<Array<Record<string, unknown>>>("/api/heroes")
    expect(heroes).toEqual([
      expect.objectContaining({ collection: "heroes", id: "heroes/home", title: "Welcome", subtitle: "Hello there" }),
    ])
  })

  test("K109 · an entry with title: 3 fails the build naming the file and the field", async () => {
    const prepare = (root: string) => writeFile(join(root, "content/heroes/bad.yml"), "title: 3\n")
    await expect(buildFixture(name, { prepare })).rejects.toThrow("content/heroes/bad.yml: title: Expected string")
  }, 120_000)
})
