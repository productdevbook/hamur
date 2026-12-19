import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, SERVER_TIMEOUT } from "./runner.ts"

const MODULES = 520
const PAGE = `<script lang="ts">
  import "../styles/large.css"
  import { total } from "../utils/large/index.ts"
  import Legacy from "../utils/Legacy.svelte"

  let shown = $state(false)
</script>

<h1>Large</h1>
<p>Total {total}</p>
<button type="button" onclick={() => (shown = true)}>Show legacy</button>
{#if shown}<Legacy label="mounted" />{/if}
`
const COUNTED = `const page = globalThis as { __largeRuns?: number }
page.__largeRuns = (page.__largeRuns ?? 0) + 1
export default 1
`

browserDescribe("hamur dev, a svelte page of more than 512 modules with a stylesheet", () => {
  let server: Awaited<ReturnType<typeof dev>>
  beforeAll(async () => {
    server = await dev("svelte", async (root) => {
      const names = Array.from({ length: MODULES }, (_, at) => `m${at}`)
      for (const name of names) await Bun.write(join(root, "app/utils/large", `${name}.ts`), COUNTED)
      await Bun.write(
        join(root, "app/utils/large/index.ts"),
        `${names.map((name) => `import ${name} from "./${name}.ts"\n`).join("")}export const total = [${names.join(", ")}].length\n`,
      )
      await Bun.write(join(root, "app/styles/large.css"), "h1 { color: rgb(1, 2, 3); }\n")
      await Bun.write(
        join(root, "app/utils/Legacy.svelte"),
        '<script>\n  export let label = ""\n  $: text = `Legacy ${label}`\n</script>\n\n<p>{text}</p>\n',
      )
      await Bun.write(join(root, "app/pages/large.svelte"), PAGE)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the first edit runs no module it did not change, and a legacy component still mounts after it",
    { label: "svelte-large-page", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/large")
      expect(await page.heading()).toBe("Large")
      expect(await page.evaluate<number>("globalThis.__largeRuns")).toBe(MODULES)

      await editFileAtomically(server.root, "app/pages/large.svelte", (source) =>
        source.replace("<h1>Large</h1>", "<h1>Edited</h1>"),
      )
      await page.waitFor(
        () => page.heading(),
        (heading) => heading === "Edited",
        "the edited heading",
      )
      expect(await page.evaluate<number>("globalThis.__largeRuns")).toBe(MODULES)
      await page.click("Show legacy")
      await page.waitForText("Legacy mounted")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})
