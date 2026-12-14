import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { join, relative, sep } from "node:path"
import type { HamurContext } from "./context.ts"
import { sourceDirs } from "./layers.ts"
import { transportKeys } from "./typegen.ts"

export const TRANSPORT_FILES = ["transport.ts", "transport.js", "transport.mjs"]
const SERIALIZE = join(import.meta.dir, "../shared/serialize.ts")
const transpiler = new Bun.Transpiler({ loader: "ts" })
const q = JSON.stringify

export interface TransportFile {
  file: string
  /** Root-relative and `/`-separated, as the build's messages show it. */
  shown: string
  keys: string[]
}

/** The `app/transport.ts` of the app and of each layer, highest priority first, keys not checked. */
export async function readTransportFiles(hamur: HamurContext): Promise<TransportFile[]> {
  const files: TransportFile[] = []
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of TRANSPORT_FILES) {
      const file = join(srcDir, name)
      if (!(await Bun.file(file).exists())) continue
      const shown = relative(hamur.options.rootDir, file).split(sep).join("/")
      files.push({ file, shown, keys: transportKeys(transpiler.transformSync(await Bun.file(file).text())) })
      break
    }
  }
  return files
}

/** `readTransportFiles`, where a key in two files throws. */
export async function transportFiles(hamur: HamurContext): Promise<TransportFile[]> {
  const files = await readTransportFiles(hamur)
  const owners = new Map<string, string>()
  for (const { shown, keys } of files) {
    for (const key of keys) {
      const owner = owners.get(key)
      if (owner)
        throw new DiagnosticError(
          "HAMUR_E1389",
          diagnostic("HAMUR_E1389", { transport: `transport "${key}"`, owner, shown }),
        )
      owners.set(key, shown)
    }
  }
  return files
}

/** `#hamur/transport`: imported by the server and the client entry, it registers every entry once at load. */
export async function transportModule(hamur: HamurContext): Promise<string> {
  const files = await transportFiles(hamur)
  if (!files.length && !hamur.options.dev) return "export {};\n"
  return [
    `import { setTransport } from ${q(SERIALIZE)};`,
    ...files.map(({ file }, i) => `import { transport as transport_${i} } from ${q(file)};`),
    `setTransport([${files.map(({ shown }, i) => `[${q(shown)}, transport_${i}]`).join(", ")}]);`,
    "",
  ].join("\n")
}
