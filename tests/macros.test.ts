import { expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "./utils/app.ts"

const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/

const texts = async (dir: string, extension: RegExp) =>
  (
    await Promise.all(
      (await readdir(dir, { recursive: true }))
        .filter((file) => extension.test(file))
        .map((file) => readFile(join(dir, file), "utf8")),
    )
  ).join("\n")

test('a macro imported with { type: "macro" } in a page and a server route is inlined in both bundles', async () => {
  const app = await buildFixture("macros-html", { preset: "bun" })
  try {
    const client = await texts(join(app.root, ".output/public/_hamur"), /\.js$/)
    const server = await texts(join(app.root, ".output/server"), /\.mjs$/)
    for (const [side, bundle] of [
      ["client", client],
      ["server", server],
    ] as const) {
      expect(bundle, `${side} holds the literal`).toMatch(ISO)
      expect(bundle, `${side} has no macro import`).not.toContain("macros/build-time")
      expect(bundle, `${side} has no macro body`).not.toContain("MACRO_BODY_ONLY")
    }
    expect(await app.html("/")).toMatch(new RegExp(`<p id="built">${ISO.source}</p>`))
    expect(await app.json("/api/build-time")).toMatchObject({ builtAt: expect.stringMatching(ISO) })
  } finally {
    await app.close()
  }
}, 120_000)
