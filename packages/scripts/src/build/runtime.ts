import { isAbsolute } from "node:path"
import {
  DiagnosticError,
  addAppPlugin,
  addTemplate,
  addTypeTemplate,
  createResolver,
  updateRuntimeConfig,
  type HamurContext,
} from "hamur/kit"
import { checkRegistry, type ResolvedScriptsOptions } from "../options.ts"
import type { ScriptRegistryEntry } from "../types.ts"
import type { BundleState } from "./bundle.ts"
import { BUILT_IN, entryFile } from "./registry.ts"
import { typesTemplate } from "./types.ts"

const relativeFrom = (name: string, from: string): Error =>
  new DiagnosticError(
    "HAMUR_E6311",
    `scripts:registry: entries[${JSON.stringify(name)}].from ${JSON.stringify(from)} must be an absolute path or a package specifier`,
  )

const isEntry = (value: unknown): value is ScriptRegistryEntry => {
  const entry = value as Partial<ScriptRegistryEntry> | null
  return (
    typeof entry === "object" &&
    entry !== null &&
    typeof entry.name === "string" &&
    typeof entry.schema?.["~standard"]?.validate === "function" &&
    typeof entry.script === "function" &&
    typeof entry.use === "function" &&
    Array.isArray(entry.hosts) &&
    ["client", "server", "manual"].includes(entry.trigger as string)
  )
}

/**
 * The client app plugin that tells the triggers the app mounted and starts what an html render
 * recorded; for `scripts.registry` and `scripts.globals`, their inputs in `runtimeConfig.public.scripts`, `#hamur/scripts/registry`
 * (the configured entries' own files, so the client holds no other vendor), `#hamur/scripts/options` (each global's trigger,
 * `defaultScriptOptions`, `debug` in `hamur dev`) and the app plugin that loads them on every page.
 * `scripts:registry` runs once in `modules:done` with the built-in entries by name; an entry it adds is imported from its `from`.
 * With `scripts.bundle` in a build, `#hamur/scripts/bundled` holds the table `setupBundle` fills, and the first app plugin hands it to the app;
 * `#hamur/scripts/options` holds the bundled URL of each name, which the app plugin of the two lists compares with the env's.
 * Returns the entries by name, complete once `modules:done` ran.
 */
export function setupRuntime(
  options: ResolvedScriptsOptions,
  hamur: HamurContext,
  bundled: BundleState,
): Record<string, ScriptRegistryEntry> {
  const resolver = createResolver(import.meta.url)
  if (options.bundle.length && !hamur.options.dev) {
    addTemplate({
      filename: "scripts/bundled",
      getContents: () => `export default ${JSON.stringify(bundled.table)};\n`,
    })
    addAppPlugin({ src: resolver.resolve("../runtime/bundled-plugin.ts"), mode: "all" })
  }
  const builtIn: Record<string, ScriptRegistryEntry> = Object.fromEntries(BUILT_IN.map((entry) => [entry.name, entry]))
  const names = Object.keys(options.registry)
  const globals = Object.keys(options.globals)
  checkRegistry(
    options.registry,
    builtIn,
    names.filter((name) => Object.hasOwn(builtIn, name)),
    options.globals,
  )
  const entries: Record<string, ScriptRegistryEntry> = { ...builtIn }
  hamur.hooks.hook("modules:done", async () => {
    await hamur.hooks.callHook("scripts:registry", entries)
    for (const [name, entry] of Object.entries(entries)) {
      if (!isEntry(entry))
        throw new DiagnosticError(
          "HAMUR_E6309",
          `scripts:registry: entries[${JSON.stringify(name)}] must be a registry entry { name, schema, script, use, trigger, hosts }`,
        )
    }
    checkRegistry(options.registry, entries, Object.keys(options.registry), options.globals)
    for (const name of names) {
      const { from } = entries[name]!
      if (entries[name] === builtIn[name]) continue
      if (typeof from !== "string" || from === "")
        throw new DiagnosticError(
          "HAMUR_E6310",
          `scripts.registry.${name} names an entry added by scripts:registry without from; set from to the module that default-exports it, which the client imports`,
        )
      if (/^\.\.?\//.test(from)) throw relativeFrom(name, from)
    }
  })
  addTypeTemplate({
    filename: "scripts.d.ts",
    getContents: () =>
      typesTemplate(
        names.filter((name) => Object.hasOwn(builtIn, name) && entries[name] === builtIn[name]),
        [...names.filter((name) => entries[name] !== builtIn[name]), ...globals],
      ),
  })
  const debug = options.debug && hamur.options.dev
  if (names.length || globals.length || Object.keys(options.defaultScriptOptions).length || debug)
    setupConfigured(options, names, globals, debug, entries, builtIn, bundled)
  // After the configured plugin, so the html scripts it starts get defaultScriptOptions as the server did.
  addAppPlugin({ src: resolver.resolve("../runtime/plugin.ts"), mode: "client" })
  if (hamur.options.framework === "html")
    addAppPlugin({ src: resolver.resolve("../runtime/html-facades.ts"), mode: "client" })
  return entries
}

function setupConfigured(
  options: ResolvedScriptsOptions,
  names: string[],
  globals: string[],
  debug: boolean,
  entries: Record<string, ScriptRegistryEntry>,
  builtIn: Record<string, ScriptRegistryEntry>,
  bundled: BundleState,
): void {
  const resolver = createResolver(import.meta.url)
  const scripts: Record<string, unknown> = {}
  if (names.length)
    scripts.registry = Object.fromEntries(names.map((name) => [name, { ...(options.registry[name]!.input as object) }]))
  if (globals.length)
    scripts.globals = Object.fromEntries(globals.map((name) => [name, { ...options.globals[name]!.input }]))
  if (names.length || globals.length) updateRuntimeConfig({ public: { scripts } })
  addTemplate({
    filename: "scripts/registry",
    getContents: (_hamur, module) => {
      const fileOf = (name: string) => {
        const file = entries[name] === builtIn[name] ? entryFile(name) : entries[name]!.from!
        return isAbsolute(file) ? module.importPath(file) : file
      }
      const imports = names.map((name, index) => `import entry${index} from ${JSON.stringify(fileOf(name))};`)
      const rows = names.map(
        (name, index) =>
          `  ${JSON.stringify(name)}: [entry${index}, ${JSON.stringify(options.registry[name]!.trigger ?? entries[name]!.trigger)}],`,
      )
      return `${imports.join("\n")}\nexport default {\n${rows.join("\n")}\n};\n`
    },
  })
  addTemplate({
    filename: "scripts/options",
    getContents: () =>
      `export default ${JSON.stringify({ globals: Object.fromEntries(globals.map((name) => [name, options.globals[name]!.trigger ?? null])), defaults: options.defaultScriptOptions, debug, bundled: bundled.sources })};\n`,
  })
  addAppPlugin({ src: resolver.resolve("../runtime/registry-plugin.ts"), mode: "all" })
}
