import { statSync, watch, type FSWatcher } from "node:fs"
import { utimes } from "node:fs/promises"
import { basename, dirname, extname, isAbsolute, join } from "node:path"
import {
  DiagnosticError,
  addWatchFile,
  emitFile,
  emitPublicAsset,
  slashPath,
  useHamur,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { EmittedAsset, EmittedChunk, PluginContext } from "./types.ts"
import { HAMUR_E6601 } from "./diagnostics/HAMUR_E6601.ts"
import { HAMUR_E6602 } from "./diagnostics/HAMUR_E6602.ts"
import { HAMUR_E6603 } from "./diagnostics/HAMUR_E6603.ts"

/** One save can reach a watcher as two events, so a module's file can be touched twice before the first touch's event arrives. */
const TOUCHES_KEPT = 4

/** Rollup context functions that need a module graph or a bundle, which Hamur does not keep. */
const UNAVAILABLE = ["getModuleInfo", "getModuleIds", "parse", "load", "setAssetSource"] as const

export const unavailable = (plugin: string, what: string): Error =>
  new DiagnosticError(HAMUR_E6601, { plugin: JSON.stringify(plugin), what })

const needsExtension = (plugin: string, name: string): Error =>
  new DiagnosticError(HAMUR_E6602, { plugin: JSON.stringify(plugin), name: JSON.stringify(name) })

const noEmittedFile = (plugin: string, ref: string): Error =>
  new DiagnosticError(HAMUR_E6603, { plugin: JSON.stringify(plugin), ref: JSON.stringify(ref) })

/** The module a hook runs for: its Vite id, its transform chain id, the file on disk when it has one, and for a module of namespace `vite` the files that import it. */
export interface ModuleRef {
  id: string
  key: string
  file?: string
  importers?: Set<string>
}

interface Queued {
  path: string
  name?: string
  bytes: Uint8Array<ArrayBuffer>
}

/** What the hooks of one `fromVite` module share: the assets they emit outside a kit call and the files they watch. */
export class Runtime {
  readonly hamur: HamurContext
  readonly dev: boolean
  /** Emitted from a Bun plugin callback, where no kit call can run: written at `prerender:done`, served from memory by `hamur dev`. */
  readonly queued = new Map<string, Queued>()
  private readonly refs = new Map<string, string>()
  private readonly settling: Promise<unknown>[] = []
  private readonly watchers = new Map<string, FSWatcher>()
  /** By chain id: bumped when a file the module's hooks watch changes, so the transform chain's dev cache misses. */
  private readonly versions = new Map<string, number>()
  /** The mtime this module last set on a file, so the watcher of that file does not take the touch for an edit. */
  private readonly touches = new Map<string, number[]>()

  constructor(hamur: HamurContext) {
    this.hamur = hamur
    this.dev = hamur.options.dev
  }

  /** `<app.buildAssetsDir>` without slashes around it, then `/`, as the kit names an emitted file. */
  private assetsPath(): string {
    const dir = this.hamur.options.app.buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
    return dir ? `${dir}/` : ""
  }

  emit(plugin: string, file: EmittedAsset | EmittedChunk): string {
    if (!file || file.type !== "asset")
      throw unavailable(plugin, `this.emitFile({ type: ${JSON.stringify(file?.type)} })`)
    const { name, fileName, source } = file
    const bytes = typeof source === "string" ? new TextEncoder().encode(source) : new Uint8Array(source)
    let path: string
    if (fileName !== undefined) {
      path = fileName.replace(/^\/+/, "")
      if (inKit()) emitPublicAsset(`/${path}`, bytes)
      else this.queued.set(`/${path}`, { path: `/${path}`, bytes })
    } else {
      const shown = basename(name ?? "asset")
      if (extname(shown) === "") throw needsExtension(plugin, name ?? "asset")
      const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 8)
      path = `${this.assetsPath()}${basename(shown, extname(shown))}-${hash}${extname(shown)}`
      if (inKit()) this.settling.push(emitFile({ name: shown, source: bytes }))
      else this.queued.set(`/${path}`, { path: `/${path}`, name: shown, bytes })
    }
    const ref = new Bun.CryptoHasher("sha256").update(path).digest("hex").slice(0, 8)
    this.refs.set(ref, path)
    return ref
  }

  fileName(plugin: string, ref: string): string {
    const path = this.refs.get(ref)
    if (path === undefined) throw noEmittedFile(plugin, ref)
    return path
  }

  /** Waits for the kit emits a hook started; a kit error (an emit after the files were written) fails that hook. */
  async settle(): Promise<void> {
    await Promise.all(this.settling.splice(0))
  }

  /** Hands the queued assets to the kit; run in `prerender:done`, the last hook before the public files are written. */
  async flush(): Promise<void> {
    for (const { path, name, bytes } of this.queued.values()) {
      if (name === undefined) emitPublicAsset(path, bytes)
      else await emitFile({ name, source: bytes })
    }
  }

  /** `hamur dev`: a queued asset at `pathname` (below `app.baseURL`, with its leading `/`). */
  served(pathname: string): Response | undefined {
    const found = this.queued.get(pathname)
    if (!found) return undefined
    return new Response(new Blob([found.bytes], { type: Bun.file(found.path).type }), {
      headers: { "cache-control": "no-store" },
    })
  }

  /** `this.addWatchFile`: a kit restart from a hook; from a module hook in `hamur dev`, a change touches the module's file (or its importers') so Bun loads it again. */
  watchFile(file: string, module: ModuleRef | undefined): void {
    if (!this.dev) return
    const path = isAbsolute(file) ? file : join(this.hamur.options.rootDir, file)
    if (inKit()) {
      addWatchFile(path)
      return
    }
    if (!module) return
    const touched = (module.file ? [module.file] : [...(module.importers ?? [])]).filter((target) => target !== path)
    const key = `${path}\0${module.key}`
    if (this.watchers.has(key)) return
    try {
      this.watchers.set(
        key,
        watch(path, () => {
          const mtime = mtimeOf(path)
          if (this.touches.get(path)?.some((touch) => Math.abs(mtime - touch) < 1)) return
          this.versions.set(module.key, (this.versions.get(module.key) ?? 0) + 1)
          const now = new Date()
          for (const target of touched) {
            this.touches.set(target, [...(this.touches.get(target) ?? []), now.getTime()].slice(-TOUCHES_KEPT))
            void utimes(target, now, now).catch(() => {})
          }
        }),
      )
    } catch {}
  }

  /** The `version` of a transform step: how often a file watched for module `key` has changed. */
  version(key: string): number {
    return this.versions.get(key) ?? 0
  }

  close(): void {
    for (const watcher of this.watchers.values()) watcher.close()
    this.watchers.clear()
  }

  /** `this.resolve`: `Bun.resolveSync` from the importer's directory, which reads `package.json` `imports`; no other plugin's `resolveId` runs. */
  resolve(source: string, importer: string | undefined): { id: string; external: false } | null {
    const from = importer && isAbsolute(importer) ? dirname(importer) : this.hamur.options.rootDir
    try {
      return { id: slashPath(Bun.resolveSync(source, from)), external: false }
    } catch {
      return null
    }
  }
}

function mtimeOf(path: string): number {
  try {
    return statSync(path).mtimeMs
  } catch {
    return Number.NaN
  }
}

function inKit(): boolean {
  try {
    useHamur()
    return true
  } catch {
    return false
  }
}

function text(message: string | { message: string }): string {
  return typeof message === "string" ? message : String(message?.message ?? message)
}

/** `this` of a hook of `plugin`; `module` is the module a resolveId, load or transform call runs for. */
export function pluginContext(plugin: string, runtime: Runtime, module?: ModuleRef): PluginContext {
  const context = {
    meta: { watchMode: runtime.dev },
    warn: (message: string | { message: string }) => useLogger(`vite:${plugin}`).warn(text(message)),
    error(message: string | { message: string }): never {
      throw new Error(`vite plugin ${JSON.stringify(plugin)}: ${text(message)}`, { cause: message })
    },
    resolve: async (source: string, importer?: string) => runtime.resolve(source, importer ?? module?.file),
    emitFile: (file: EmittedAsset | EmittedChunk) => runtime.emit(plugin, file),
    getFileName: (ref: string) => runtime.fileName(plugin, ref),
    addWatchFile: (file: string) => runtime.watchFile(file, module),
  } as PluginContext
  for (const name of UNAVAILABLE) {
    context[name] = () => {
      throw unavailable(plugin, `this.${name}`)
    }
  }
  return context
}
