// `bun serve.mjs <entry> <port>` or `node serve.mjs <entry> <port>`: plain JavaScript, since node strips no types below node_modules.
import { pathToFileURL } from "node:url"

const [entry, port] = process.argv.slice(2)
const mod = await import(pathToFileURL(entry).href)
if (typeof mod.listen !== "function") {
  process.stderr.write(`${entry} has no listen export\n`)
  process.exit(1)
}
const server = await mod.listen({ port: Number(port), host: "127.0.0.1" })
process.stdout.write(`hamur/test listening on ${server.url}\n`)
const stop = () =>
  server.close().then(
    () => process.exit(0),
    () => process.exit(1),
  )
process.once("SIGTERM", stop)
process.once("SIGINT", stop)
