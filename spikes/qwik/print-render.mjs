import { pathToFileURL } from "node:url"

const { render } = await import(pathToFileURL(process.argv[2]).href)
const { html } = await render("/build/")
// Qwik's server keeps MessagePorts open after a render, so the process ends here.
process.stdout.write(html, () => process.exit(0))
