import { afterAll, expect, test } from "bun:test"
import type { OnLoadArgs, OnLoadCallback, PluginBuilder } from "bun"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createSourceCss } from "./source-css.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-source-css-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

test("the stamp is written only when a save changes the CSS a plugin gives", async () => {
  const source = join(dir, "page.txt")
  const stamp = join(dir, "stamp.css")
  await writeFile(source, "one")
  const css = await createSourceCss(stamp)
  let load: OnLoadCallback | undefined
  const build = { onLoad: (_: unknown, callback: OnLoadCallback) => void (load = callback) } as unknown as PluginBuilder
  css
    .wrap({
      name: "scan",
      setup: (own) =>
        void own.onLoad({ filter: /\.css$/ }, async () => ({
          contents: `.${await readFile(source, "utf8")} {}`,
          loader: "css",
        })),
    })
    .setup(build)
  const args = { path: join(dir, "main.css"), namespace: "file", loader: "css" } as OnLoadArgs
  await load!(args)
  expect(await css.changed([join(dir, "post.md")])).toEqual([])
  await writeFile(source, "two")
  expect(await css.changed([source])).toEqual([stamp])
  await load!(args)
  expect(await css.changed([source])).toEqual([])
})
