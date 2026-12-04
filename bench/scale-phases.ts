import { buildClient, clientOutDir } from "../packages/hamur/src/build/client.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildServer } from "../packages/hamur/src/build/server.ts"

const t0 = performance.now()
const hamur = await createContext({ rootDir: process.argv[2]!, overrides: { preset: "bun" } })
const t1 = performance.now()
const client = await buildClient(hamur)
hamur.manifest = client.manifest
const t2 = performance.now()
await buildServer(hamur)
const t3 = performance.now()
console.log(
  JSON.stringify({
    context: (t1 - t0) / 1000,
    client: (t2 - t1) / 1000,
    server: (t3 - t2) / 1000,
    clientDir: clientOutDir(hamur),
  }),
)
