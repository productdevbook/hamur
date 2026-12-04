import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildClient, clientOutDir } from "../packages/hamur/src/build/client.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { CLIENT_ENTRY_INPUT } from "../packages/hamur/src/build/manifest.ts"
import { ENTRY_CLOSURE_FILE, entryClosure, homeRoute } from "./lib.ts"

const hamur = await createContext({
  rootDir: process.argv[2]!,
  overrides: { preset: "bun", build: { sourcemap: "external" } },
})
const { output, manifest } = await buildClient(hamur)
const home = homeRoute(hamur.routes)
if (!home) throw new Error(`${process.argv[2]} has no page at /`)
const closure = entryClosure(
  output.metafile!.outputs,
  CLIENT_ENTRY_INPUT,
  (manifest.routes[home]?.js ?? []).map((url) => url.slice(url.lastIndexOf("/") + 1)),
)
await writeFile(join(clientOutDir(hamur), ENTRY_CLOSURE_FILE), JSON.stringify([...closure]))
console.log(clientOutDir(hamur))
