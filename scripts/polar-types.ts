import { join } from "node:path"
import { POLAR_VERSION } from "../packages/polar/src/polar-fields.ts"
import type { OpenApi, Schema } from "./check-polar-api.ts"
import { formatAs } from "./api-report.ts"

const root = join(import.meta.dir, "..")
const target = "packages/polar/src/polar-api.ts"
const quote = (s: string) => JSON.stringify(s)

/** Follow references from organization operations only. Keep recursive types as named references. */
export function generatePolarTypes(doc: OpenApi) {
  const used = new Set<string>()
  const nameOf = (name: string) => "Api" + name.replaceAll("-", "_")
  const fields = (properties: Record<string, Schema>, required: string[] = []) =>
    Object.entries(properties).map(
      ([name, value]) => quote(name) + (required.includes(name) ? "" : "?") + ":" + render(value),
    )
  function render(schema: Schema): string {
    if (schema.$ref) {
      const name = schema.$ref.split("/").at(-1)!
      used.add(name)
      return nameOf(name)
    }
    if ("const" in schema) return JSON.stringify(schema.const)
    if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join("|")
    const union = schema.oneOf ?? schema.anyOf
    if (union) return [...new Set(union.map(render))].join("|")
    if (schema.allOf) return schema.allOf.map((s) => "(" + render(s) + ")").join("&")
    switch (schema.type) {
      case "object": {
        const props = fields(schema.properties ?? {}, schema.required)
        const rest = schema.additionalProperties
        if (rest || (!props.length && rest !== false)) {
          const values = typeof rest === "object" ? [render(rest)] : ["unknown"]
          // TS index signatures include named properties, unlike additionalProperties.
          if (props.length) values.push(...Object.values(schema.properties ?? {}).map(render), "undefined")
          props.push("[key:string]:" + values.join("|"))
        }
        return "{" + props.join(";") + "}"
      }
      case "array":
        return schema.prefixItems
          ? "[" + schema.prefixItems.map(render).join(",") + "]"
          : "(" + render(schema.items ?? {}) + ")[]"
      case "number":
      case "integer":
        return "number"
      case "string":
      case "boolean":
      case "null":
        return schema.type
      default:
        return "unknown"
    }
  }
  const methods = new Map<string, string[]>()
  for (const [path, verbs] of Object.entries(doc.paths))
    for (const [verb, op] of Object.entries(verbs ?? {})) {
      if (!op.security?.some((entry) => "oat" in entry)) continue
      const options: string[] = []
      let required = false
      for (const [where, key] of [
        ["path", "params"],
        ["query", "query"],
      ] as const) {
        const args = op.parameters?.filter((p) => p.in === where) ?? []
        if (!args.length) continue
        const names = args.filter((p) => p.required).map((p) => p.name)
        if (names.length) required = true
        const props = fields(Object.fromEntries(args.map((p) => [p.name, p.schema ?? {}])), names)
        options.push(key + (names.length ? "" : "?") + ":{" + props.join(";") + "}")
      }
      if (op.requestBody) {
        const schema = op.requestBody.content?.["application/json"]?.schema
        if (!schema) throw new Error("Unsupported Polar request body for " + path)
        if (op.requestBody.required) required = true
        options.push("body" + (op.requestBody.required ? "" : "?") + ":" + render(schema))
      }
      const returns = new Set<string>()
      for (const [code, { content }] of Object.entries(op.responses ?? {})) {
        if (!code.startsWith("2")) continue
        if (!content) {
          returns.add("undefined")
          continue
        }
        const result = content["application/json"] ?? content["text/csv"]
        if (!result) throw new Error("Unsupported Polar response for " + path)
        returns.add(render(result.schema ?? {}))
      }
      if (!returns.size) throw new Error("Missing Polar response for " + path)
      const args = options.length ? "options" + (required ? "" : "?") + ":{" + options.join(";") + "}" : ""
      const rows = methods.get(verb) ?? []
      rows.push(quote(path) + ":{args:[" + args + "];result:" + [...returns].join("|") + "}")
      methods.set(verb, rows)
    }
  const types: string[] = []
  for (const name of used) {
    const schema = doc.components.schemas[name]
    if (!schema) throw new Error("Missing Polar schema " + name)
    types.push("type " + nameOf(name) + "=" + render(schema))
  }
  const table = [...methods].map(([verb, rows]) => verb.toUpperCase() + ":{" + rows.sort().join(";") + "}").sort()
  return (
    "/** @generatedContract Polar " +
    POLAR_VERSION +
    " by scripts/polar-types.ts --write. */\nexport interface PolarApi {" +
    table.join(";") +
    "}\n" +
    types.sort().join("\n")
  )
}

if (import.meta.main) {
  const url = "https://polar.sh/docs/openapi/" + POLAR_VERSION + ".openapi.json"
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(url + " answered " + response.status)
  const output = await formatAs(root, target, generatePolarTypes((await response.json()) as OpenApi))
  const path = join(root, target)
  if (process.argv.includes("--write")) await Bun.write(path, output)
  else if (output !== (await Bun.file(path).text())) {
    console.error(target + " changed. Check the contract and run bun scripts/polar-types.ts --write.")
    process.exitCode = 1
  }
}
