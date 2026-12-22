import { readFileSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { ADAPTER_CONTRACT, defineAdapter } from "hamur/adapter"
import { addDevServerHandler, useDevChannel } from "hamur/kit"

const noteOf = (page: string): string => join(dirname(page), "index.txt")

export default defineAdapter({
  name: "dom",
  contract: ADAPTER_CONTRACT,
  extensions: [".ts"],
  clientEntry: join(import.meta.dir, "client.ts"),
  serverEntry: join(import.meta.dir, "server.ts"),
  peers: [],
  transforms: () => [
    {
      name: "dom-note",
      filter: { id: /[\\/]app[\\/]pages[\\/]index\.ts$/ },
      version: (id) => {
        const info = statSync(noteOf(id), { throwIfNoEntry: false })
        return info ? `${info.mtimeMs}:${info.size}` : ""
      },
      transform: (code, { id }) => code.replace('"__NOTE__"', JSON.stringify(readFileSync(noteOf(id), "utf8").trim())),
    },
  ],
  hooks: {
    "modules:done": () => {
      addDevServerHandler({
        route: "/__adapter",
        handler: (request) => {
          if (new URL(request.url).pathname.endsWith("/throw")) throw new Error("adapter boom")
          return new Response("adapter dom")
        },
      })
    },
    "dev:change": (change) => {
      if (change.relative === "app/pages/index.txt") {
        change.dependents.push(join(dirname(change.file), "index.ts"))
        useDevChannel().send("dom:note", { text: readFileSync(change.file, "utf8").trim() })
      }
      if (change.relative === "app/pages/stray.txt")
        change.dependents.push("x.ts", join(dirname(change.file), "missing.ts"))
    },
  },
})
