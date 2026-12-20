import { createContext } from "../../build/context.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const SUBCOMMANDS = ["init", "migrate", "pull", "export", "import"]
const NEEDS = () => diagnostic("HAMUR_E0102", { command: "cms", package: "@hamur/cms" })

type RunCmsCommand = (
  args: {
    command: string
    format?: string
    file?: string
    to?: string
    site?: string
    token?: string
    collection?: string
    map?: string[]
    path?: string[]
    dryRun?: boolean
    allTenants?: boolean
    out(line: string): void
  },
  hamur: unknown,
) => Promise<number>

/** The module's command; the core resolves the context and hands it to `runCmsCommand` of `@hamur/cms/cli`. */
export const cms = defineCommand({
  name: "cms",
  summary: "Run the commands of @hamur/cms",
  usage:
    "hamur cms <init|migrate|pull|export> [root] [--prod] [--mode <name>] [--all-tenants] [--to <file> --site <url> --token <token>] [--debug], hamur cms import <wxr|markdown|archive> <file|folder> [root] [--to <url> --token <token>] [--collection <name>] [--map <type|folder>=<collection>] [--path <collection>=<path>] [--dry-run]",
  positional: "root",
  positionals: 4,
  subcommands: SUBCOMMANDS,
  rootOf: (positionals) => positionals[positionals[0] === "import" ? 3 : 1],
  loadsConfig: true,
  options: {
    prod: { type: "boolean" },
    mode: { type: "string" },
    to: { type: "string" },
    site: { type: "string" },
    token: { type: "string" },
    collection: { type: "string" },
    map: { type: "string", multiple: true },
    path: { type: "string", multiple: true },
    "dry-run": { type: "boolean" },
    "all-tenants": { type: "boolean" },
  },
  async run({ positionals, values, debug, config, out }) {
    const [command = "", ...rest] = positionals
    if (!SUBCOMMANDS.includes(command))
      throw new CliError(
        "HAMUR_E0073",
        diagnostic("HAMUR_E0073", {
          group: "cms",
          sub: command ? ` ${command}` : "",
          commands: "init, migrate, pull, export or import",
        }),
      )
    const isImport = command === "import"
    const [format, file] = isImport ? rest.splice(0, 2) : ([] as string[])
    if (rest.length > 1) throw new CliError("HAMUR_E0068", diagnostic("HAMUR_E0068", { argument: rest[1]! }))
    const prod = values.prod === true
    const hamur = await createContext({
      rootDir: rest[0] ?? ".",
      dev: !prod,
      mode: values.mode ?? (prod ? "production" : undefined),
      debug,
      ...config,
    })
    try {
      let entry: string
      try {
        entry = Bun.resolveSync("@hamur/cms/cli", hamur.options.rootDir)
      } catch {
        throw new CliError("HAMUR_E0102", NEEDS())
      }
      const { runCmsCommand } = (await import(entry)) as { runCmsCommand: RunCmsCommand }
      const { to, site, token, collection, map, path } = values
      const given = {
        ...(to === undefined ? {} : { to }),
        ...(site === undefined ? {} : { site }),
        ...(token === undefined ? {} : { token }),
        ...(format === undefined ? {} : { format }),
        ...(file === undefined ? {} : { file }),
        ...(collection === undefined ? {} : { collection }),
        ...(map === undefined ? {} : { map }),
        ...(path === undefined ? {} : { path }),
        ...(values["dry-run"] === true ? { dryRun: true } : {}),
        ...(values["all-tenants"] === true ? { allTenants: true } : {}),
      }
      return await runCmsCommand({ command, ...given, out: out.line }, hamur)
    } finally {
      await hamur.hooks.callHook("close")
    }
  },
})
