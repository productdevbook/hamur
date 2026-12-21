import { stat } from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import { targetDefines } from "../build/defines.ts"
import { loadEnv } from "../build/env.ts"
import { sourceDirs } from "../build/layers.ts"
import { CONFIG_FILE_NAMES } from "../config/file-names.ts"
import { openConfig, type OpenConfig } from "../config/load.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { moduleFiles } from "../kit/module.ts"
import { buildLogger } from "../log/index.ts"
import { IGNORE_FILE } from "../scan/ignore.ts"
import { devBunfigText } from "./bunfig.ts"
import { DEPENDENCY_FILES, dotenvFiles, type DevPlan, type RunnerOptions } from "./runner-protocol.ts"
import { CHANGED, fileStamps, type FileStamps } from "./stamps.ts"
import { usesDevCertificate } from "./tls.ts"

/** The `[serve.static] define` of the dev bunfig: what the dev client bundle inlines, read from `source` as the env. */
export async function devBunfigDefines(
  config: ResolvedConfig,
  source: Record<string, string | undefined>,
): Promise<Record<string, string>> {
  return targetDefines(config, await loadEnv(config, source), "client")
}

/** Folder → the names in it that restart the runner; without `config`, those known before it is read. */
function restartOn(options: RunnerOptions, rootDir: string, config?: ResolvedConfig): Record<string, string[]> {
  const names = new Map<string, Set<string>>()
  const add = (dir: string, ...files: string[]) => {
    const known = names.get(dir) ?? new Set<string>()
    for (const file of files) known.add(file)
    names.set(dir, known)
  }
  add(
    rootDir,
    ...(options.configFile === undefined ? CONFIG_FILE_NAMES : []),
    "bunfig.toml",
    IGNORE_FILE,
    ...DEPENDENCY_FILES,
  )
  for (const file of dotenvFiles(rootDir, options.dotenv, options.mode))
    if (dirname(file) === rootDir) add(rootDir, basename(file))
  if (options.configFile !== undefined) {
    const configFile = resolve(rootDir, options.configFile)
    add(dirname(configFile), basename(configFile))
  }
  if (config) {
    for (const layer of config.layers) add(layer.rootDir, ...CONFIG_FILE_NAMES, "bunfig.toml", IGNORE_FILE)
    for (const { srcDir } of sourceDirs(config)) add(srcDir, "env.ts")
  }
  return Object.fromEntries([...names].map(([dir, files]) => [dir, [...files]]))
}

const filesOf = (names: Record<string, string[]>): string[] =>
  Object.entries(names).flatMap(([dir, files]) => files.map((file) => join(dir, file)))

/** What a start knows of the files that restart it, taken before it evaluates the config. */
export interface StartFiles {
  startedAt: number
  files: FileStamps
}

export async function startFiles(options: RunnerOptions): Promise<StartFiles> {
  const rootDir = resolve(options.rootDir)
  const startedAt = Date.now()
  const known = [...filesOf(restartOn(options, rootDir)), ...dotenvFiles(rootDir, options.dotenv, options.mode)]
  return { startedAt, files: await fileStamps([...new Set(known)]) }
}

/** A dev start's config, read once: the plan is made of it, then the runner's context. */
export interface DevStart extends StartFiles {
  config: OpenConfig
}

const savedAfter = (file: string, time: number): Promise<boolean> =>
  stat(file).then(
    (info) => info.mtimeMs > time,
    () => false,
  )

/** Reads the config in this process, whose `process.env` then holds the variables of the dotenv files the defines read. */
export async function openDevConfig(options: RunnerOptions, { startedAt, files }: StartFiles): Promise<DevStart> {
  const rootDir = resolve(options.rootDir)
  const config = await openConfig({
    rootDir,
    dev: true,
    dotenv: options.dotenv,
    mode: options.mode,
    overrides: options.overrides,
    configFile: options.configFile,
    set: options.set,
    logLevel: options.logLevel,
    debug: options.debug,
    command: options.command,
  })
  // Only the config names its layers and modules, so their files are first seen after it read them.
  const named = [...filesOf(restartOn(options, rootDir, config.config)), ...moduleFiles(config.config.modules)]
  const late = await fileStamps(named.filter((file) => !Object.hasOwn(files, file)))
  for (const file of Object.keys(late)) if (await savedAfter(file, startedAt)) late[file] = CHANGED
  return { config, startedAt, files: { ...files, ...late } }
}

export async function devPlan(options: RunnerOptions, { config: { config }, files }: DevStart): Promise<DevPlan> {
  const rootDir = resolve(options.rootDir)
  const { devServer, server } = config
  return {
    buildDir: config.buildDir,
    bunfig: await devBunfigText(rootDir, await devBunfigDefines(config, process.env)),
    restartOn: restartOn(options, rootDir, config),
    files,
    baseURL: config.app.baseURL,
    host: options.host ?? devServer.host,
    port: options.port ?? devServer.port,
    open: devServer.open,
    mcp: devServer.mcp,
    https: options.https === true || !!devServer.https,
    certificate: usesDevCertificate(devServer.https, options.https),
    builtProtocols: server.http2 === true || server.http3 === true,
    ...(options.debug ? {} : { logLevel: buildLogger().level }),
  }
}
