import { createRequire } from "node:module"
import { homedir, release } from "node:os"
import { dirname, join } from "node:path"
import pkg from "../../../package.json" with { type: "json" }
import { loadInstalledModules } from "../../build/context.ts"
import { moduleLabel } from "../../kit/module.ts"
import { packageDir, versionWarnings } from "../../build/peers.ts"
import { loadConfig } from "../../config/load.ts"
import { layerName } from "../../config/layers.ts"
import { CliError, type Command } from "../types.ts"

async function adapterVersion(rootDir: string, framework: string): Promise<string | null> {
  try {
    const file = createRequire(`${rootDir}/package.json`).resolve(`@hamur/adapter-${framework}/package.json`)
    return ((await Bun.file(file).json()) as { version?: string }).version ?? null
  } catch {
    return null
  }
}

const LIBRARY_PACKAGES: Record<string, string> = {
  react: "react",
  vue: "vue",
  preact: "preact",
  svelte: "svelte",
  solid: "solid-js",
}

async function libraryPackage(
  rootDir: string,
  framework: string,
): Promise<{ name: string; version: string | null } | null> {
  const name = LIBRARY_PACKAGES[framework]
  if (!name) return null
  const dir = packageDir(name, rootDir)
  if (!dir) return { name, version: null }
  try {
    return {
      name,
      version: ((await Bun.file(join(dir, "package.json")).json()) as { version?: string }).version ?? null,
    }
  } catch {
    return { name, version: null }
  }
}

const CLIPBOARDS: string[][] = [["pbcopy"], ["wl-copy"], ["xclip", "-selection", "clipboard"], ["clip.exe"]]

async function copyToClipboard(text: string): Promise<boolean> {
  const argv = CLIPBOARDS.find(([command]) => Bun.which(command!))
  if (!argv) return false
  try {
    const proc = Bun.spawn(argv, { stdin: "pipe", stdout: "ignore", stderr: "ignore" })
    proc.stdin.write(text)
    await proc.stdin.end()
    return (await proc.exited) === 0
  } catch {
    return false
  }
}

/** Writes the home folder as `~` wherever it appears as a path, so a pasted report does not name the user. */
export function hideHome(text: string): string {
  const home = homedir()
  if (home.length < 2) return text
  const escaped = home.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return text.replace(new RegExp(escaped + "(?=[/\\\\\\s\"'),:;`]|$)", "g"), "~")
}

const LOCKFILES: Array<[file: string, manager: string]> = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
]

/** The nearest directory from `rootDir` upwards that holds a lockfile names the package manager. */
export async function packageManager(rootDir: string): Promise<string> {
  const found = await detectPackageManager(rootDir)
  return found.lockfile === null ? "unknown" : `${found.name} (${found.lockfile})`
}

async function detectPackageManager(rootDir: string): Promise<{ name: string; lockfile: string | null }> {
  for (let dir = rootDir; ; dir = dirname(dir)) {
    for (const [file, manager] of LOCKFILES)
      if (await Bun.file(join(dir, file)).exists()) return { name: manager, lockfile: file }
    if (dirname(dir) === dir) return { name: "unknown", lockfile: null }
  }
}

export const info: Command = {
  name: "info",
  summary: "Print environment and resolved paths",
  usage: "hamur info [root] [--json] [--markdown] [--copy] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: {
    json: { type: "boolean" },
    markdown: { type: "boolean" },
    copy: { type: "boolean" },
    debug: { type: "boolean" },
  },
  async run({ root, values, config: flags, out }) {
    const json = values.json === true
    const copy = values.copy === true
    const markdown = values.markdown === true || copy
    if (json && markdown) throw new CliError("HAMUR_E0138", "--json cannot be combined with --markdown or --copy")
    const config = await loadConfig({ rootDir: root, ...flags })
    let modules: Array<{ name: string; version?: string }>
    let adapters: Array<{ name: string; from: string }> = []
    try {
      ;({ modules, adapters } = await loadInstalledModules(root, flags))
    } catch {
      modules = config.modules.map((entry) => ({ name: moduleLabel(entry) }))
    }
    const registered = adapters.find((adapter) => adapter.name === config.framework)
    const { configFile } = config
    const manager = await detectPackageManager(config.rootDir)
    const adapterPackageVersion = registered ? null : await adapterVersion(config.rootDir, config.framework)
    const warnings = versionWarnings(config.rootDir)
    const future = Object.entries(config.future).filter(([, on]) => on)
    const paths = {
      rootDir: config.rootDir,
      srcDir: config.srcDir,
      serverDir: config.serverDir,
      publicDir: config.publicDir,
      buildDir: config.buildDir,
      outputDir: config.outputDir,
      cacheDir: config.cacheDir,
    }
    if (json) {
      out(
        JSON.stringify({
          hamur: pkg.version,
          bun: Bun.version,
          node: process.versions.node,
          os: { platform: process.platform, arch: process.arch, release: release() },
          packageManager: manager,
          framework: config.framework,
          adapter: registered
            ? { name: registered.from, version: null }
            : { name: "@hamur/adapter-" + config.framework, version: adapterPackageVersion },
          library: await libraryPackage(config.rootDir, config.framework),
          preset: config.preset,
          experimental: Object.entries(config.experimental)
            .filter(([, on]) => on)
            .map(([name]) => name),
          future: future.map(([name]) => name),
          modules: modules.map(({ name, version }) => ({ name, version: version ?? null })),
          layers: config.layers.map((layer) => ({ name: layerName(layer), rootDir: layer.rootDir })),
          rc: config.rcFiles,
          config: configFile ?? null,
          paths,
          warnings,
        }),
      )
      return
    }
    const lines: Array<[string, string]> = [
      ["Hamur", pkg.version],
      ["Bun", Bun.version],
      ["Node", process.versions.node],
      ["Package manager", await packageManager(config.rootDir)],
      ["OS", `${process.platform} ${process.arch} ${release()}`],
      [
        "Library",
        registered
          ? `${config.framework} (${registered.from}, added by addAdapter)`
          : `${config.framework} (@hamur/adapter-${config.framework} ${adapterPackageVersion ?? "not installed"})`,
      ],
      ["Preset", config.preset],
      ["Config", configFile ?? "none"],
      ["rootDir", paths.rootDir],
      ["srcDir", paths.srcDir],
      ["serverDir", paths.serverDir],
      ["publicDir", paths.publicDir],
      ["buildDir", paths.buildDir],
      ["outputDir", paths.outputDir],
    ]
    const width = Math.max(...lines.map(([k]) => k.length))
    const text: string[] = lines.map(([key, value]) => `${key.padEnd(width)}  ${value}`)
    text.push("Modules:")
    for (const { name, version } of modules) text.push(`  ${version === undefined ? name : `${name} ${version}`}`)
    if (!modules.length) text.push("  none")
    text.push("Layers:")
    for (const layer of config.layers) text.push(`  ${layerName(layer)} (${layer.rootDir})`)
    if (!config.layers.length) text.push("  none")
    text.push("rc:")
    for (const file of config.rcFiles) text.push("  " + file)
    if (!config.rcFiles.length) text.push("  none")
    if (future.length) {
      text.push("Future flags:")
      for (const [name] of future) text.push(`  ${name}`)
    }
    if (warnings.length) {
      text.push("Warnings:")
      for (const line of warnings) text.push("  " + line)
    }
    if (!markdown) {
      for (const line of text) out(line)
      return
    }
    const report = hideHome(["```text", "Hamur info", ...text, "```"].join("\n"))
    out(report)
    if (!copy) return
    out(
      (await copyToClipboard(report)) ? "Copied to the clipboard" : "No clipboard command found; copy the block above",
    )
  },
}
