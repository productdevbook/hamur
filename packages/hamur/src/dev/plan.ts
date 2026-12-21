import { basename, dirname, resolve } from "node:path"
import { targetDefines } from "../build/defines.ts"
import { loadEnv } from "../build/env.ts"
import { sourceDirs } from "../build/layers.ts"
import { CONFIG_FILE_NAMES } from "../config/file-names.ts"
import { loadConfig } from "../config/load.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { buildLogger } from "../log/index.ts"
import { devBunfigText } from "./bunfig.ts"
import { DEPENDENCY_FILES, dotenvFiles, type DevPlan, type RunnerOptions } from "./runner-protocol.ts"
import { usesDevCertificate } from "./tls.ts"

/** The `[serve.static] define` of the dev bunfig: what the dev client bundle inlines, read from `source` as the env. */
export async function devBunfigDefines(
  config: ResolvedConfig,
  source: Record<string, string | undefined>,
): Promise<Record<string, string>> {
  return targetDefines(config, await loadEnv(config, source), "client")
}

function restartOn(config: ResolvedConfig, options: RunnerOptions, rootDir: string): Record<string, string[]> {
  const names = new Map<string, Set<string>>()
  const add = (dir: string, ...files: string[]) => {
    const known = names.get(dir) ?? new Set<string>()
    for (const file of files) known.add(file)
    names.set(dir, known)
  }
  add(rootDir, ...(options.configFile === undefined ? CONFIG_FILE_NAMES : []), "bunfig.toml", ...DEPENDENCY_FILES)
  for (const file of dotenvFiles(rootDir, options.dotenv, options.mode))
    if (dirname(file) === rootDir) add(rootDir, basename(file))
  for (const layer of config.layers) add(layer.rootDir, ...CONFIG_FILE_NAMES, "bunfig.toml")
  for (const { srcDir } of sourceDirs(config)) add(srcDir, "env.ts")
  if (options.configFile !== undefined) {
    const configFile = resolve(rootDir, options.configFile)
    add(dirname(configFile), basename(configFile))
  }
  return Object.fromEntries([...names].map(([dir, files]) => [dir, [...files]]))
}

/** Loads the config in this process, whose `process.env` then holds the variables of the dotenv files the defines read. */
export async function devPlan(options: RunnerOptions): Promise<DevPlan> {
  const rootDir = resolve(options.rootDir)
  const config = await loadConfig({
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
  const { devServer, server } = config
  return {
    buildDir: config.buildDir,
    bunfig: await devBunfigText(rootDir, await devBunfigDefines(config, process.env)),
    restartOn: restartOn(config, options, rootDir),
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
