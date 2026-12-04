import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { publicUrlsKept } from "./public-url.ts"

test("the probe answers as a build of a CSS file on disk does with a root-absolute url()", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-fonts-probe-"))
  try {
    await writeFile(join(dir, "probe.css"), "@font-face{font-family:probe;src:url(/hamur-probe.woff2)}")
    const result = await Bun.build({ entrypoints: [join(dir, "probe.css")], throw: false })
    const css = result.success
      ? (
          await Promise.all(
            result.outputs.filter((output) => output.path.endsWith(".css")).map((output) => output.text()),
          )
        ).join("")
      : ""
    expect(await publicUrlsKept()).toBe(/url\(\s*["']?\/hamur-probe\.woff2["']?\s*\)/.test(css))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("the answer is asked once per process", () => {
  expect(publicUrlsKept()).toBe(publicUrlsKept())
})
