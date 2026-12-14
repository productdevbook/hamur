import { join } from "node:path"
import { addTemplate, updateTemplates, useLogger, type HamurContext } from "hamur/kit"
import type { ResolvedIconOptions } from "../options.ts"
import { payloadIcon, resolveIcon } from "../render.ts"
import type { IconifyJSON, IconPayload } from "../types.ts"
import { isCustomFile } from "./custom.ts"
import { findSources, scanSources, SCAN_EXTENSIONS, type ScanRoot } from "./scan.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5904 } from "../diagnostics/HAMUR_E5904.ts"

const LISTED = "icon.clientBundle.icons"

export interface ClientBundle {
  payload: IconPayload
  /** The warnings, one per name that is in no installed collection. */
  warnings: string[]
}

/** Each name of `names` (name to the place that wrote it) the collections hold, resolved, by prefix. */
export function createClientBundle(names: Map<string, string>, collections: Record<string, IconifyJSON>): ClientBundle {
  const payload: IconPayload = {}
  const warnings: string[] = []
  for (const [full, where] of [...names].sort(([a], [b]) => a.localeCompare(b))) {
    const at = full.indexOf(":")
    const prefix = full.slice(0, at)
    const name = full.slice(at + 1)
    const collection = Object.hasOwn(collections, prefix) ? collections[prefix] : undefined
    const data = collection && resolveIcon(collection, name)
    if (!data) {
      warnings.push(`[icon] "${full}" (${where}) is not in the ${prefix} collection`)
      continue
    }
    ;(payload[prefix] ??= { icons: {} }).icons[name] = payloadIcon(data)
  }
  return { payload, warnings }
}

/** The bytes of the module's data, in KB rounded up, so a bundle over the limit never reads as the limit. */
export function bundleSizeError(payload: IconPayload, sizeLimitKb: number): string | undefined {
  const bytes = Buffer.byteLength(JSON.stringify(payload))
  return bytes > sizeLimitKb * 1024
    ? `icon client bundle is ${Math.ceil(bytes / 1024)} KB, over icon.clientBundle.sizeLimitKb ${sizeLimitKb}`
    : undefined
}

/** Logs each message once; the client bundle and the class utility share one, so a name both find warns once. */
export function createWarner(): (message: string) => void {
  const log = useLogger("icon")
  const warned = new Set<string>()
  return (message) => {
    if (warned.has(message)) return
    warned.add(message)
    log.warn(message)
  }
}

export function scanRoots(hamur: HamurContext): ScanRoot[] {
  const { rootDir, srcDir, serverDir, layers } = hamur.options
  return [
    { rootDir, dirs: [srcDir, join(rootDir, "shared")], skip: [serverDir] },
    ...layers.map((layer) => ({
      rootDir: layer.rootDir,
      dirs: [layer.srcDir, join(layer.rootDir, "shared")],
      skip: [layer.serverDir],
    })),
  ]
}

/**
 * `#hamur/icon/client`, the icons of `clientBundle.icons` and the names the scan finds, read from `collections`
 * (filled in `modules:done`) once the hook ran. A bundle over `sizeLimitKb` fails the build.
 */
export function setupClient(
  options: ResolvedIconOptions,
  hamur: HamurContext,
  collections: Record<string, IconifyJSON>,
  warn: (message: string) => void = createWarner(),
): void {
  const { clientBundle } = options
  const log = useLogger("icon")
  let bundle: IconPayload = {}

  function build(): void {
    const names = new Map<string, string>()
    for (const icon of clientBundle.icons) names.set(icon, LISTED)
    if (clientBundle.scan !== false) {
      const rules = clientBundle.scan === true ? { include: [], exclude: [] } : clientBundle.scan
      const sources = findSources(scanRoots(hamur), hamur.options.rootDir, rules)
      for (const [name, file] of scanSources(sources, Object.keys(collections), options.cssSelectorPrefix))
        if (!names.has(name)) names.set(name, file)
    }
    const built = createClientBundle(names, collections)
    for (const warning of built.warnings) warn(warning)
    const error = bundleSizeError(built.payload, clientBundle.sizeLimitKb)
    if (error) throw new DiagnosticError(HAMUR_E5904, { text: error })
    bundle = built.payload
  }

  addTemplate({ filename: "icon/client", getContents: () => `export default ${JSON.stringify(bundle)};\n` })
  hamur.hooks.hook("modules:done", build)
  if (!hamur.options.dev || clientBundle.scan === false) return
  hamur.hooks.hook("dev:change", async ({ relative, file }) => {
    if (!SCAN_EXTENSIONS.test(relative) && isCustomFile(options.customCollections, file).length === 0) return
    const before = JSON.stringify(bundle)
    try {
      build()
    } catch (error) {
      log.error(error instanceof Error ? error.message : String(error))
      return
    }
    if (JSON.stringify(bundle) !== before)
      await updateTemplates({ filter: ({ filename }) => filename === "icon/client" })
  })
}
