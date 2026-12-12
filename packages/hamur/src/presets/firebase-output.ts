import { join, relative } from "node:path"
import hamurPackage from "../../package.json" with { type: "json" }
import type { HamurContext } from "../build/context.ts"
import { isRecord } from "./output.ts"

const YAML_PLAIN = /^[A-Za-z0-9_./][A-Za-z0-9_./ -]*$/

const YAML_NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/

const YAML_WORD = /^(?:true|false|null|yes|no|on|off|y|n|~)$/i

function yamlScalar(value: unknown): string {
  if (typeof value === "string")
    return YAML_PLAIN.test(value) && !value.endsWith(" ") && !YAML_NUMBER.test(value) && !YAML_WORD.test(value)
      ? value
      : JSON.stringify(value)
  return String(value)
}

/** The lines of a YAML mapping for plain JSON data: strings stay plain where YAML would read them back as strings, else JSON-quoted (a YAML double-quoted scalar). */
export function yamlLines(value: Record<string, unknown>, indent = 0): string[] {
  const pad = "  ".repeat(indent)
  return Object.entries(value).flatMap(([key, item]): string[] => {
    if (Array.isArray(item)) {
      if (!item.length) return [`${pad}${key}: []`]
      return [
        `${pad}${key}:`,
        ...item.flatMap((entry) =>
          isRecord(entry)
            ? yamlLines(entry, indent + 2).map((line, at) => (at === 0 ? `${pad}  - ${line.trimStart()}` : line))
            : [`${pad}  - ${yamlScalar(entry)}`],
        ),
      ]
    }
    if (isRecord(item))
      return Object.keys(item).length ? [`${pad}${key}:`, ...yamlLines(item, indent + 1)] : [`${pad}${key}: {}`]
    return [`${pad}${key}: ${yamlScalar(item)}`]
  })
}

/** `.apphosting/bundle.yaml` as App Hosting's output bundle specification lists its keys; `firebase.appHosting` joins `runConfig` after `runCommand`. */
export function appHostingBundle(hamur: HamurContext): string {
  const { rootDir, outputDir } = hamur.options
  const output = relative(rootDir, outputDir) || "."
  const { runCommand: _, ...runConfig } = (hamur.options.firebase.appHosting ?? {}) as Record<string, unknown>
  const bundle = {
    version: "v1",
    runConfig: { runCommand: `node ${output}/server/index.mjs`, ...runConfig },
    outputFiles: { serverApp: { include: [output] } },
    metadata: {
      framework: "hamur",
      frameworkVersion: hamurPackage.version,
      adapterPackageName: "hamur",
      adapterVersion: hamurPackage.version,
    },
  }
  return `${yamlLines(bundle).join("\n")}\n`
}

/** The node build plus `<rootDir>/.apphosting/bundle.yaml`. */
export async function finalizeFirebaseAppHosting(hamur: HamurContext): Promise<void> {
  await Bun.write(join(hamur.options.rootDir, ".apphosting/bundle.yaml"), appHostingBundle(hamur))
}
