import type { AppContext } from "hamur/app"
import type {
  BundledScript,
  ScriptDefaultOptions,
  ScriptInput,
  ScriptRegistryEntry,
  ScriptRegistryOptions,
  ScriptTrigger,
  UseScriptOptions,
  WarmupStrategy,
} from "../types.ts"
import { consentOf, listenConsent } from "./consent.ts"
import { devHook } from "./devtools.ts"
import { checkEntryInput } from "./input-schema.ts"
import { specOf, type TriggerSpec } from "./triggers.ts"
import { checkWarmup } from "./warmup.ts"
import { checkTrigger, createInstance, resolveScript, type ResolvedScript, type ScriptInstance } from "./script.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6322 } from "hamur/diagnostics/scripts/HAMUR_E6322"

const registries = new WeakMap<AppContext, Map<string, ScriptInstance<any>>>()

export interface Found<T> {
  instance: ScriptInstance<T>
  script: ResolvedScript
  trigger: ScriptTrigger
  warmup: false | WarmupStrategy
}

/** `defaultScriptOptions` and `debug`, which the generated app plugin sets for the app before any page renders. */
export interface ScriptsSettings {
  defaults: ScriptDefaultOptions
  debug: boolean
}

const settings = new WeakMap<AppContext, ScriptsSettings>()

export function configureScripts(app: AppContext, value: ScriptsSettings): void {
  settings.set(app, value)
}

const bundledTables = new WeakMap<AppContext, Readonly<Record<string, BundledScript>>>()

/** The table `#hamur/scripts/bundled`, which the first app plugin of a build with `scripts.bundle` sets for the app. */
export function setBundled(app: AppContext, table: Readonly<Record<string, BundledScript>>): void {
  bundledTables.set(app, table)
}

/**
 * One line per bundled URL that no configured script loads any more because the env gave one of them another URL; `sources` is
 * each name's bundled URL at build time, `current` each name's URL now (a dropped name is missing).
 */
export function movedBundles(
  sources: Readonly<Record<string, string>>,
  current: Readonly<Record<string, string>>,
): string[] {
  const loaded = new Set(Object.values(current))
  const moved = new Map<string, string>()
  for (const [name, url] of Object.entries(sources)) {
    const now = current[name]
    if (now !== undefined && now !== url && !loaded.has(url) && !moved.has(url)) moved.set(url, now)
  }
  return [...moved].map(
    ([url, now]) => `[scripts] ${url} is bundled but the configured script now loads ${now}; the remote URL is used`,
  )
}

const loadedByName = new WeakMap<AppContext, Record<string, ScriptInstance<any>>>()

/** The instances of `scripts.globals` and `scripts.registry` by name, which the generated app plugin started. */
export function setScripts(app: AppContext, instances: Record<string, ScriptInstance<any>>): void {
  loadedByName.set(app, instances)
}

/** What `useScripts()` shapes: empty without the generated app plugin. */
export function scriptsOf(app: AppContext): Readonly<Record<string, ScriptInstance<any>>> {
  return loadedByName.get(app) ?? {}
}

const withCrossorigin = (
  input: string | ScriptInput,
  crossorigin: ScriptDefaultOptions["crossorigin"],
): string | ScriptInput => {
  if (crossorigin === undefined) return input
  const given: ScriptInput = typeof input === "string" ? { src: input } : input
  return given.crossorigin === undefined ? { ...given, crossorigin } : given
}

/**
 * The one instance of `key ?? src` for the app (a request on the server, the session in the browser); a key with another
 * `src` throws. `defaultScriptOptions` fills what the call leaves out; with `debug` each status change of a new instance is logged.
 */
export function scriptOf<T>(app: AppContext, input: string | ScriptInput, options: UseScriptOptions<T> = {}): Found<T> {
  const { defaults, debug } = settings.get(app) ?? { defaults: {}, debug: false }
  const trigger = checkTrigger(options.trigger ?? defaults.trigger)
  const warmup = checkWarmup(options.warmupStrategy ?? defaults.warmupStrategy, trigger)
  const script = resolveScript(withCrossorigin(input, defaults.crossorigin), bundledTables.get(app))
  let instances = registries.get(app)
  if (!instances) registries.set(app, (instances = new Map()))
  const found = instances.get(script.key) as ScriptInstance<T> | undefined
  if (found) {
    if (found.src !== script.src)
      throw new DiagnosticError(HAMUR_E6322, {
        key: JSON.stringify(script.key),
        first: JSON.stringify(found.src),
        second: JSON.stringify(script.src),
      })
    return { instance: found, script, trigger, warmup }
  }
  const instance = createInstance<T>(app, script, trigger, options.use)
  instances.set(script.key, instance)
  devHook()?.track(app, instance, trigger)
  if (debug && typeof document !== "undefined") {
    let last = instance.status.get()
    instance.status.subscribe((status) => {
      console.info(`[scripts] ${script.key}: ${last} -> ${status}`)
      last = status
    })
  }
  return { instance, script, trigger, warmup }
}

/** What a server render of the html adapter leaves in `app.modulePayload.scripts`, so the app plugin starts each script after hydration. */
export interface RecordedScript {
  input: ScriptInput
  trigger: "client" | "server" | "manual" | TriggerSpec
}

/** html only: its page does not run again in the hydrating browser, so the server records each script with a named trigger. */
export function recordScript(
  app: AppContext,
  input: string | ScriptInput,
  script: ResolvedScript,
  trigger: ScriptTrigger,
): void {
  const named = typeof trigger === "string" ? trigger : specOf(trigger)
  if (named === undefined) return
  const recorded = (app.modulePayload.scripts ??= {}) as Record<string, RecordedScript>
  recorded[script.key] = { input: typeof input === "string" ? { src: input } : { ...input }, trigger: named }
}

const prepared = new WeakMap<AppContext, Set<string>>()

/**
 * What `useScript<Name>` hands `useScript`: the checked input's script (keyed by the entry's name), the entry's trigger
 * unless the call names one, and `use`. In the browser, once per key for the app: a consent trigger first pushes the entry's
 * consent default and follows the app's consent object, then the entry's `setup` runs.
 */
export function prepareEntry<I, T>(
  app: AppContext,
  entry: ScriptRegistryEntry<I, T>,
  input: unknown,
  options: ScriptRegistryOptions<T> = {},
): { input: ScriptInput; options: UseScriptOptions<T> } {
  const value = checkEntryInput(entry, input, `scripts: ${entry.name}`)
  const script = { key: entry.name, ...entry.script(value) }
  const trigger = options.trigger ?? entry.trigger
  if (typeof document !== "undefined") {
    let done = prepared.get(app)
    if (!done) prepared.set(app, (done = new Set()))
    if (!done.has(script.key)) {
      done.add(script.key)
      if (entry.consent && specOf(trigger)?.kind === "consent") {
        const mode = entry.consent(value)
        mode.default(window)
        listenConsent(consentOf(app), mode)
      }
      entry.setup?.(value, window)
    }
  }
  return { input: script, options: { ...options, trigger, use: () => entry.use(value) } }
}
