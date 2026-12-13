import pkg from "../../../package.json" with { type: "json" }
import { openUrl } from "../open.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { CliError, defineCommand } from "../types.ts"

const PLAIN_SEGMENT = /^[^\s:\\?#%\p{Cc}]+$/u

/** `<docs URL>/<topic>`, each segment of a plain path percent-encoded; anything else is `Invalid topic`. */
export function docsURL(topic?: string): string {
  if (topic === undefined || topic === "") return pkg.hamur.docsURL
  const segments = topic.split("/")
  if (!segments.every((segment) => PLAIN_SEGMENT.test(segment) && segment !== "." && segment !== ".."))
    throw new CliError("HAMUR_E0106", diagnostic("HAMUR_E0106", { topic: JSON.stringify(topic) }))
  return pkg.hamur.docsURL + "/" + segments.map(encodeURIComponent).join("/")
}

export const docs = defineCommand({
  name: "docs",
  summary: "Print the URL of a docs page",
  usage: "hamur docs [topic] [--open]",
  positional: "topic",
  rootOf: () => undefined,
  options: { open: { type: "boolean" }, debug: { type: "boolean" } },
  async run({ positionals, values, out }) {
    const url = docsURL(positionals[0])
    out.line(url)
    if (values.open === true) openUrl(url)
  },
})
