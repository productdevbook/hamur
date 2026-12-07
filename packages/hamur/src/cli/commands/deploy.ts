import { join, relative } from "node:path"
import { loadConfig } from "../../config/load.ts"
import type { PresetDeploy } from "../../presets/index.ts"
import { CliError, type Command } from "../types.ts"
import { buildWith } from "./build.ts"
import { builtPreset } from "./preview.ts"

/** The npm package whose binary is not named like the package, so `bunx` needs `--package`. */
const BUNX_PACKAGE: Record<string, string> = { swa: "@azure/static-web-apps-cli", netlify: "netlify-cli" }

const shellWord = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`)

/** The arguments of `deploy`, with the default `.output` replaced by the app's `outputDir`. */
export function deployArgs(deploy: PresetDeploy, preview: boolean, rootDir: string, outputDir: string): string[] {
  const output = relative(rootDir, outputDir) || "."
  return (preview ? deploy.preview : deploy.production).map((arg) =>
    output === ".output" ? arg : arg.replace(/^\.output(?=\/|$)/, output),
  )
}

export const bunxLine = (cli: string, args: string[]): string =>
  [BUNX_PACKAGE[cli] ? `bunx --package ${BUNX_PACKAGE[cli]} ${cli}` : `bunx ${cli}`, ...args.map(shellWord)].join(" ")

export const deploy: Command = {
  name: "deploy",
  summary: "Deploy the build with the platform's own CLI",
  usage:
    "hamur deploy [root] [--prebuilt] [--preview] [--dry-run] [--preset <id>] [--dotenv <file>] [--mode <name>] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: {
    prebuilt: { type: "boolean" },
    preview: { type: "boolean" },
    "dry-run": { type: "boolean" },
    preset: { type: "string" },
    dotenv: { type: "string" },
    mode: { type: "string" },
    debug: { type: "boolean" },
  },
  async run(ctx) {
    const { root, values, out } = ctx
    process.env.NODE_ENV = "production"
    const dryRun = values["dry-run"] === true
    const prebuilt = values.prebuilt === true
    if (!prebuilt && !dryRun) {
      const code = await buildWith(ctx)
      if (code) return code
    }
    const config = await loadConfig({
      rootDir: root,
      dev: false,
      dotenv: values.dotenv as string | undefined,
      mode: values.mode as string | undefined,
      ...ctx.config,
      ...(values.preset && !prebuilt ? { overrides: { preset: values.preset as string } } : {}),
    })
    const infoFile = join(config.outputDir, "hamur.json")
    const readInfo = prebuilt || !dryRun
    const info = readInfo
      ? await Bun.file(infoFile)
          .json()
          .catch(() => undefined)
      : undefined
    if (prebuilt && info === undefined)
      throw new CliError("HAMUR_E0118", `Nothing to deploy: ${infoFile} does not exist. Run \`hamur build\` first`)
    if (Array.isArray(info?.routeFilter))
      throw new CliError(
        "HAMUR_E0119",
        `${relative(config.rootDir, config.outputDir) || "."} was built with --routes ${JSON.stringify(info.routeFilter.join(","))}; build again without --routes before deploying`,
      )
    const preset = await builtPreset(info, config)
    if (!preset.deploy) {
      const name = typeof info?.alias === "string" ? info.alias : (preset.alias ?? preset.name)
      throw new CliError("HAMUR_E0120", `The "${name}" preset has no deploy command; see the deploy page for ${name}`)
    }
    const { cli } = preset.deploy
    const args = deployArgs(preset.deploy, values.preview === true, config.rootDir, config.outputDir)
    const line = [cli, ...args.map(shellWord)].join(" ")
    if (dryRun) {
      out.line(line)
      return 0
    }
    const bin = Bun.which(cli)
    if (!bin) throw new CliError("HAMUR_E0121", `${cli} not found on PATH; install it or run: ${bunxLine(cli, args)}`)
    out.line(`Deploying with: ${line}`)
    const child = Bun.spawn([bin, ...args], {
      cwd: config.rootDir,
      stdin: "inherit",
      stdout: out.childStdout,
      stderr: "inherit",
    })
    const forward = (signal: NodeJS.Signals) => () => child.kill(signal)
    const onInt = forward("SIGINT")
    const onTerm = forward("SIGTERM")
    process.on("SIGINT", onInt)
    process.on("SIGTERM", onTerm)
    try {
      return await child.exited
    } finally {
      process.off("SIGINT", onInt)
      process.off("SIGTERM", onTerm)
    }
  },
}
