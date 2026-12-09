import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseMarkdown } from "../../packages/hamur/src/markdown/index.ts"

const GLOB = /import\.meta\.glob<[^>]*>\([^)]*\)/
const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function menuOf(menus: Record<string, string>): Promise<(path: string) => unknown> {
  const sample = await Bun.file(join(import.meta.dir, "samples/qwik-city/menu.ts")).text()
  expect(sample).toMatch(GLOB)
  const asts: Record<string, unknown> = {}
  for (const [name, source] of Object.entries(menus))
    asts[`../content/menus/${name}.md`] = (await parseMarkdown(source, { file: `${name}.md` })).ast
  const dir = await mkdtemp(join(tmpdir(), "hamur-qwik-menu-"))
  made.push(dir)
  const file = join(dir, "menu.ts")
  await Bun.write(file, sample.replace(GLOB, `JSON.parse(${JSON.stringify(JSON.stringify(asts))})`))
  return (await import(file)).menuOf
}

const GUIDES = [
  "# Guides",
  "",
  "## Get started",
  "",
  "- [Introduction](/guides/introduction/)",
  "- [Installation](/guides/installation/)",
  "",
  "## [Main concepts](/guides/mental-model/)",
  "",
  "- [Schemas](/guides/schemas/)",
  "  - [Objects](/guides/objects/)",
  "",
].join("\n")

test("menuOf gives the menu of the deepest folder of a path that has one, in the shape of Qwik Router's ContentMenu", async () => {
  const menuOf_ = await menuOf({
    guides: GUIDES,
    index: "# Root\n\n## Home\n\n- [Start](/start/)\n",
    "guides/a": "# A\n\n## Only\n\n- [One](/guides/a/one/)\n",
  })
  expect(menuOf_("/guides/introduction/")).toEqual({
    text: "Guides",
    items: [
      {
        text: "Get started",
        items: [
          { text: "Introduction", href: "/guides/introduction/" },
          { text: "Installation", href: "/guides/installation/" },
        ],
      },
      {
        text: "Main concepts",
        href: "/guides/mental-model/",
        items: [{ text: "Schemas", href: "/guides/schemas/", items: [{ text: "Objects", href: "/guides/objects/" }] }],
      },
    ],
  })
  expect(menuOf_("/")).toEqual({
    text: "Root",
    items: [{ text: "Home", items: [{ text: "Start", href: "/start/" }] }],
  })
  expect(menuOf_("/guides/a/")).toEqual({
    text: "A",
    items: [{ text: "Only", items: [{ text: "One", href: "/guides/a/one/" }] }],
  })
  expect(menuOf_("/blog/x/")).toEqual(menuOf_("/"))
})

test("menuOf gives undefined when no folder of the path has a menu", async () => {
  const none = await menuOf({ guides: GUIDES })
  expect(none("/api/")).toBeUndefined()
  expect(none("/")).toBeUndefined()
})
