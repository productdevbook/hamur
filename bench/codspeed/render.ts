import { join } from "node:path"
import { ROUTES } from "../../scripts/lib/measurements.ts"

const ROUNDS = 1000

const server = await import(join(import.meta.dir, "../.work/codspeed/render/.output/server/index.mjs"))

for (let round = 0; round < ROUNDS; round++) {
  for (const path of ROUTES) {
    const response = await server.default.fetch(
      new Request("http://localhost" + path, { headers: { accept: "text/html" } }),
    )
    const body = await response.text()
    if (response.status !== 200 || body.length === 0) {
      process.stderr.write(
        `render: GET ${path} answered ${response.status}${body.length === 0 ? " with an empty body" : ""}\n`,
      )
      process.exit(1)
    }
  }
}
