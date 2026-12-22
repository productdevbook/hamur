import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { HOST_ALIASES, platformRefusal, PRESETS } from "../../packages/hamur/src/presets/index.ts"

const pages = join(import.meta.dir, "content/11-deploy/presets")

test("the page of a refused preset says so first, with the platform's page and its newest Node", () => {
  const texts = readdirSync(pages).map((file) => readFileSync(join(pages, file), "utf8"))
  const said: string[] = []
  for (const name of [...PRESETS.map((preset) => preset.name), ...HOST_ALIASES]) {
    const refused = platformRefusal(name)
    if (!refused) continue
    const page = texts.find((text) => new RegExp(`\\| Preset +\\| \`${name}\` +\\|`).test(text))
    const first = page?.split("\n\n")[1] ?? ""
    expect(first, name).toStartWith("> **Warning.** This preset is refused until its platform offers Node 26.")
    expect(first, name).toContain(`](${refused.source})`)
    if (refused.newest) expect(first, name).toContain(`Node ${refused.newest} at most`)
    said.push(name)
  }
  expect(texts.filter((text) => text.includes("This preset is refused until"))).toHaveLength(said.length)
})
