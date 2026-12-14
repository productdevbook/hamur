import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanQualities, usedQualities } from "./qualities.ts"

test("a literal quality of an Img or Picture is found in every library's syntax", () => {
  const sources = [
    `<Img src="/a.jpg" quality={90} />`,
    `<Img src="/a.jpg" quality="90" />`,
    `<hamur-img src="/a.jpg" [quality]="90"></hamur-img>`,
    `<Img src="/a.jpg" :quality="90" />`,
    `<Picture src="/a.jpg" quality={"90"} />`,
    `Img({ src: "/a.jpg", quality: 90 })`,
    `<Img src="/a.jpg" modifiers={{ quality: 90 }} />`,
  ]
  for (const source of sources)
    expect([source, scanQualities(source)]).toEqual([source, { found: [90], dynamic: false }])
})

test("a quality from an expression is dynamic and a literal beside it is still found", () => {
  expect(scanQualities(`<Img src="/a.jpg" quality={compact ? 40 : 90} />\n<Img src="/b.jpg" quality={60} />`)).toEqual({
    found: [60],
    dynamic: true,
  })
  expect(scanQualities(`<Img :quality="level" />`)).toEqual({ found: [], dynamic: true })
  expect(scanQualities(`<hamur-img [quality]="level"></hamur-img>`)).toEqual({ found: [], dynamic: true })
})

test("a file without Img or Picture, a quality outside 1 to 100 and a type are not read", () => {
  expect(scanQualities(`<video quality={high} />\nconst config = { quality: 90 }`)).toEqual({
    found: [],
    dynamic: false,
  })
  expect(scanQualities(`<Img quality={0} />\n<Img quality={101} />`)).toEqual({ found: [], dynamic: false })
  expect(scanQualities(`import { Img } from "x"\ninterface Props { quality: number; quality?: number }`)).toEqual({
    found: [],
    dynamic: false,
  })
})

let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-image-qualities-"))
  await mkdir(join(dir, "app/components"), { recursive: true })
  await mkdir(join(dir, "node_modules/lib"), { recursive: true })
  await mkdir(join(dir, ".output"), { recursive: true })
  await writeFile(join(dir, "app/components/Hero.tsx"), `<Img src="/a.jpg" quality={90} />`)
  await writeFile(join(dir, "app/components/Card.vue"), `<Img src="/b.jpg" :quality="level" />`)
  await writeFile(join(dir, "node_modules/lib/index.js"), `Img({ quality: 33 })`)
  await writeFile(join(dir, ".output/page.html"), `<Img quality="44">`)
})

afterAll(() => rm(dir, { recursive: true, force: true }))

test("the app's source is read without node_modules and dot folders, and the files with an expression are named", async () => {
  expect(await usedQualities([dir, join(dir, "app")], dir)).toEqual({
    qualities: [90],
    dynamic: ["app/components/Card.vue"],
  })
})
