/// <reference path="../env.d.ts" />
import { definePlugin, type AppContext } from "hamur/app"
import options from "#hamur/scripts/options"
import registry from "#hamur/scripts/registry"
import { globalInput } from "./globals.ts"
import { configureScripts, movedBundles, prepareEntry, scriptOf, setScripts, type Found } from "./registry.ts"
import { serverHead, type ScriptInstance } from "./script.ts"
import { warmupHead } from "./warmup.ts"

const warned = new Set<string>()

function begin(app: AppContext, found: Found<any>, begun: Set<ScriptInstance<any>>): void {
  if (begun.has(found.instance)) return
  begun.add(found.instance)
  if (typeof document !== "undefined") {
    found.instance.start(found.trigger)
    return
  }
  if (found.trigger === "server") app.head.push(serverHead(found.script), { server: true })
  const head = warmupHead(app, found.script, found.warmup)
  if (head) app.head.push(head, { server: true })
}

/**
 * Sets `defaultScriptOptions` and `debug` for the app, then loads each `scripts.registry` entry and each
 * `scripts.globals` script on every page with what `runtimeConfig.public.scripts` holds after the env overrides; `false` there
 * drops one. The server writes a `"server"` tag and the warmup link in the head; `useScripts()` returns the instances by name. Once per process,
 * the server warns about a bundled URL the env moved away from.
 */
export default definePlugin((app) => {
  configureScripts(app, { defaults: options.defaults, debug: options.debug })
  const config = (app.config.public.scripts ?? {}) as {
    registry?: Record<string, unknown>
    globals?: Record<string, unknown>
  }
  const inputs = config.registry ?? {}
  const loaded: Record<string, ScriptInstance<any>> = {}
  const begun = new Set<ScriptInstance<any>>()
  const current: Record<string, string> = {}
  for (const [name, [entry, trigger]] of Object.entries(registry)) {
    const input = inputs[name]
    if (input === false || input === undefined) continue
    const prepared = prepareEntry(app, entry, input, { trigger })
    current[name] = prepared.input.src
    const found = scriptOf(app, prepared.input, prepared.options)
    begin(app, found, begun)
    loaded[name] = found.instance
  }
  for (const [name, trigger] of Object.entries(options.globals)) {
    const input = globalInput(name, config.globals?.[name])
    if (!input) continue
    current[name] = input.src
    const found = scriptOf(app, input, trigger === null ? {} : { trigger })
    begin(app, found, begun)
    loaded[name] = found.instance
  }
  setScripts(app, loaded)
  if (typeof document !== "undefined") return
  for (const message of movedBundles(options.bundled, current)) {
    if (warned.has(message)) continue
    warned.add(message)
    console.warn(message)
  }
})
