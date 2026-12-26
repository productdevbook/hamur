import { join } from "node:path"
import type { AdapterBuildContext } from "hamur/adapter"
import type { QwikSymbolManifest } from "./manifest.ts"

/** A segment module the optimizer step emitted for the client build, kept in memory under its absolute path. */
export interface Segment {
  code: string
  /** `s_<hash>`, the name the segment's chunk exports. */
  symbol: string
  /** The file it came from, relative to the root, for errors. */
  origin: string
  /** The absolute path of the file it came from, as the build named it. */
  file: string
  /** The optimizer's `SegmentAnalysis.ctxKind`, `ctxName` and `parent` (the `name` of the segment it was cut from, `null` for the file). */
  ctxKind: "eventHandler" | "function"
  ctxName: string
  parent: string | null
}

export interface BuildState {
  segments: Map<string, Segment>
  /** The optimizer's module of each file it split, by absolute path: the `qrl` of each segment and the export that holds it. */
  files: Map<string, string>
}

type Side = Pick<AdapterBuildContext, "buildDir" | "target" | "dev">

const states = new Map<string, BuildState>()
const mappings = new Map<string, { manifest: QwikSymbolManifest; publicPath: string }>()
const sourceDirs = new Map<string, string[]>()

const keyOf = ({ buildDir, target, dev }: Side): string => `${buildDir}\0${target}\0${dev}`

/** A new table for one build side; `plugins(ctx)` starts each build with it. */
export function freshState(ctx: Side): BuildState {
  const state: BuildState = { segments: new Map(), files: new Map() }
  states.set(keyOf(ctx), state)
  return state
}

export function stateOf(ctx: Side): BuildState {
  return states.get(keyOf(ctx)) ?? freshState(ctx)
}

export const builtClient = (buildDir: string): BuildState | undefined =>
  states.get(keyOf({ buildDir, target: "client", dev: false }))

export const setMapping = (buildDir: string, manifest: QwikSymbolManifest, publicPath: string): void =>
  void mappings.set(buildDir, { manifest, publicPath })

export const mappingOf = (buildDir: string): QwikSymbolManifest | undefined => mappings.get(buildDir)?.manifest

export const builtPublicPath = (buildDir: string): string | undefined => mappings.get(buildDir)?.publicPath

/** The app's and every layer's `srcDir`, recorded by `modules:done`. */
export const setSourceDirs = (buildDir: string, dirs: string[]): void => void sourceDirs.set(buildDir, dirs)

export const sourceDirsOf = (ctx: Pick<AdapterBuildContext, "buildDir" | "rootDir">): string[] =>
  sourceDirs.get(ctx.buildDir) ?? [join(ctx.rootDir, "app")]

const clientComponents = new Map<string, () => Array<{ name: string; file: string }>>()

/** Where the client-only components of the app are read from, recorded by `modules:done`; a rescan in `hamur dev` shows in the next read. */
export const setClientComponents = (buildDir: string, read: () => Array<{ name: string; file: string }>): void =>
  void clientComponents.set(buildDir, read)

export const clientComponentsOf = (buildDir: string): Array<{ name: string; file: string }> =>
  clientComponents.get(buildDir)?.() ?? []

const pageFiles = new Map<string, ReadonlySet<string>>()

/** The files of the route table, recorded by `pages:extend` on the first scan and on each rescan of `hamur dev`. */
export const setPageFiles = (buildDir: string, files: ReadonlySet<string>): void => void pageFiles.set(buildDir, files)

export const pageFilesOf = (ctx: Pick<AdapterBuildContext, "buildDir">): ReadonlySet<string> | undefined =>
  pageFiles.get(ctx.buildDir)

/** The client and server share the directory through the last build step, or until the dev server closes. */
export function releaseBuild(buildDir: string): void {
  for (const key of states.keys()) if (key.startsWith(buildDir + "\0")) states.delete(key)
  mappings.delete(buildDir)
  sourceDirs.delete(buildDir)
  clientComponents.delete(buildDir)
  pageFiles.delete(buildDir)
}
