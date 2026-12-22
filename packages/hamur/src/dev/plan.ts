import { resolve } from "node:path"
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
import type { DevPlan, RunnerOptions } from "./runner-protocol.ts"
import { addNames, fileStamps, knownNames, restartFiles, type FileStamps } from "./stamps.ts"
import { usesDevCertificate } from "./tls.ts"

/** The `[serve.static] define` of the dev bunfig: what the dev client bundle inlines, read from `source` as the env. */
export async function devBunfigDefines(
  config: ResolvedConfig,
  source: Record<string, string | undefined>,
): Promise<Record<string, string>> {
  return targetDefines(config, await loadEnv(config, source), "client")
}

function restartNames(options: RunnerOptions, rootDir: string, config: ResolvedConfig): Map<string, Set<string>> {
  const names = knownNames(options, rootDir)
  for (const layer of config.layers) addNames(names, layer.rootDir, [...CONFIG_FILE_NAMES, "bunfig.toml", IGNORE_FILE])
  for (const { srcDir } of sourceDirs(config)) addNames(names, srcDir, ["env.ts"])
  return names
}

/** A dev start's config, read once: the plan is made of it, then the runner's context. */
export interface DevStart {
  config: OpenConfig
  /** The files that restart the runner, as they were before it read them. */
  files: FileStamps
}

/**
 * Reads the config in this process, whose `process.env` then holds the variables of the dotenv files the defines read. `known` was
 * taken before this process started; a layer's or module's file it lacks was first named by this config, and is taken now.
 */
export async function openDevConfig(options: RunnerOptions, known: FileStamps): Promise<DevStart> {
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
  const named = [
    ...restartFiles(restartNames(options, rootDir, config.config), options, rootDir),
    ...moduleFiles(config.config.modules),
  ]
  const met = await fileStamps(named.filter((file) => !Object.hasOwn(known, file)))
  return { config, files: Object.fromEntries(named.map((file) => [file, known[file] ?? met[file]!])) }
}

export async function devPlan(options: RunnerOptions, { config: { config }, files }: DevStart): Promise<DevPlan> {
  const rootDir = resolve(options.rootDir)
  const { devServer, server } = config
  return {
    buildDir: config.buildDir,
    bunfig: await devBunfigText(rootDir, await devBunfigDefines(config, process.env)),
    restartOn: Object.fromEntries([...restartNames(options, rootDir, config)].map(([dir, names]) => [dir, [...names]])),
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
