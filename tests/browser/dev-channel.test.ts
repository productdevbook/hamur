import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFile, SERVER_TIMEOUT } from "./runner.ts"
import { withUse } from "../utils/config.ts"

const MODULE = `import { readFileSync } from "node:fs";
import { defineModule, useDevChannel } from "hamur/kit";

let channel;

export default defineModule({
  meta: { name: "content" },
  hooks: {
    "dev:change": (change) => {
      if (change.relative === "content/note.md") channel.send("content:update", { text: readFileSync(change.file, "utf8").trim() });
    },
  },
  setup() {
    channel = useDevChannel();
    channel.on("content:ask", (data, client) => client.send("content:answer", { got: data }));
  },
});
`

const PLUGIN = `import { definePlugin, onDevEvent, sendDevEvent } from "hamur/app";

export default definePlugin(() => {
  onDevEvent("content:update", (data) => {
    const note = document.getElementById("note");
    if (note) note.textContent = data.text;
  });
  onDevEvent("content:answer", (data) => {
    window.__answer = data;
  });
  window.__ask = (q) => sendDevEvent("content:ask", { q });
});
`

/** A module and a page talk over the dev channel, and no document is requested for it. */
browserDescribe("dev channel", () => {
  let server: Awaited<ReturnType<typeof dev>>
  beforeAll(
    async () =>
      void (server = await dev("html", async (root) => {
        const config = await Bun.file(join(root, "hamur.config.ts")).text()
        await Bun.write(
          join(root, "hamur.config.ts"),
          'import content from "./modules/content.ts";\n' + withUse(config, "content()"),
        )
        await Bun.write(join(root, "modules/content.ts"), MODULE)
        await Bun.write(join(root, "content/note.md"), "one")
        await Bun.write(join(root, "app/plugins/dev-channel.client.ts"), PLUGIN)
        await Bun.write(
          join(root, "app/pages/dev-channel.ts"),
          `export default (): string => '<main><h1>Dev channel</h1><p id="note">initial</p></main>';\n`,
        )
      })),
    SERVER_TIMEOUT,
  )
  afterAll(() => server?.stop())
  const target = { label: "dev-channel", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest("a content:update sent from dev:change changes the page text without a reload", target, async (page) => {
    await page.goto("/dev-channel")
    await page.evaluate("window.__hamurMarker = 1")
    await editFile(server.root, "content/note.md", () => "two")
    await page.waitFor(
      () => page.evaluate(`document.getElementById("note").textContent`),
      (text) => text === "two",
      "the updated note",
    )
    expect(await page.evaluate("window.__hamurMarker")).toBe(1)
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("sendDevEvent reaches on, and the client answers the page", target, async (page) => {
    await page.goto("/dev-channel")
    await page.waitFor(
      async () => {
        await page.evaluate("window.__ask(7)")
        return page.evaluate("window.__answer")
      },
      (answer) => answer !== undefined,
      "the answer",
    )
    expect(await page.evaluate("window.__answer")).toEqual({ got: { q: 7 } })
    expect(page.documents).toHaveLength(1)
  })
})
