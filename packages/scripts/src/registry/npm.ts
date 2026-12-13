import { inputSchema, matching, oneOf } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6326 } from "hamur/diagnostics/scripts/HAMUR_E6326"

export interface NpmInput {
  /** The package: `lodash`, `@scope/name`. */
  packageName: string
  /** The file inside the package, `dist/lodash.min.js`; the CDN's default file when unset (never for `cdnjs`, which needs it). */
  file?: string
  /** A release or a tag; default `latest` (`cdnjs` needs a release). */
  version?: string
  /** Default `jsdelivr`. */
  registry?: "jsdelivr" | "unpkg" | "cdnjs"
}

export type NpmApi = Record<string, unknown>

function npmURL({ packageName, file, version, registry = "jsdelivr" }: NpmInput): string {
  const path = file === undefined ? "" : `/${file}`
  if (registry === "cdnjs") {
    if (version === undefined || file === undefined) throw new DiagnosticError(HAMUR_E6326, {})
    return `https://cdnjs.cloudflare.com/ajax/libs/${packageName}/${version}/${file}`
  }
  const release = `${packageName}@${version ?? "latest"}${path}`
  return registry === "unpkg" ? `https://unpkg.com/${release}` : `https://cdn.jsdelivr.net/npm/${release}`
}

/** A file of an npm package from jsDelivr, unpkg or cdnjs; the page reads what the file defines from `window`. */
const npm: ScriptRegistryEntry<NpmInput, NpmApi> = {
  name: "npm",
  schema: /* @__PURE__ */ inputSchema<NpmInput>({
    packageName: {
      required: true,
      check: (value) =>
        matching(value, /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/, "an npm package name"),
    },
    file: {
      check: (value) =>
        matching(value, /^(?!.*(^|\/)\.\.?(\/|$))[\w.@+-]+(\/[\w.@+-]+)*$/, "a file path inside the package"),
    },
    version: { check: (value) => matching(value, /^[\w.+-]+$/, "a release or a tag") },
    registry: { check: (value) => oneOf(value, ["jsdelivr", "unpkg", "cdnjs"]) },
  }),
  script: (input) => ({ src: npmURL(input), crossorigin: false }),
  use: () => undefined,
  trigger: "client",
  hosts: ["cdn.jsdelivr.net", "unpkg.com", "cdnjs.cloudflare.com"],
  bundle: true,
}

export default npm
