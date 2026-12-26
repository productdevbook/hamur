import { wholeApp } from "../app/whole-app.ts"
import type { AppContext } from "../app/app.ts"
import { callAppError } from "../app/client-error.ts"
import { toPageError } from "../app/error.ts"
import { dependsOnOf, pluginNameOf, pluginsRan, runAppPlugins, type AppPluginRecord } from "../app/plugin.ts"
import { inMiddleware, isRedirect, startTarget } from "../app/redirect.ts"

/**
 * Runs the island plugins `files` names on the islands' app, each once per app, with each plugin a loaded one names in
 * `dependsOn`; every other record is passed without `load`, as a plugin of the other side is. `app:created` is called with the
 * first plugins that run on the app only. A plugin that throws is `app:error` with source `plugin`, and the islands still hydrate;
 * one that redirects replaces the document.
 */
export async function runIslandPlugins(
  plugins: AppPluginRecord[],
  app: AppContext,
  files: readonly string[],
): Promise<void> {
  try {
    const before = pluginsRan(app)
    const done = new Set(before.flatMap(({ file }) => (file ? [file] : [])))
    const runnable = plugins.filter((record) => record.load && record.file && !done.has(record.file))
    const chosen = new Map<AppPluginRecord, unknown>()
    const named = new Map<AppPluginRecord, string>()
    const add = async (records: AppPluginRecord[]) => {
      const loaded = await Promise.all(records.map((record) => record.load!()))
      records.forEach((record, index) => {
        chosen.set(record, loaded[index]!.default)
        named.set(record, pluginNameOf(record, loaded[index]!.default))
      })
    }
    await add(runnable.filter((record) => files.includes(record.file!)))
    let scanned: Map<AppPluginRecord, string> | undefined
    for (;;) {
      const have = new Set([...named.values(), ...before.map(({ name }) => name)])
      const wanted = new Set([...chosen.values()].flatMap(dependsOnOf).filter((name) => !have.has(name)))
      if (!wanted.size) break
      const left = runnable.filter((record) => !chosen.has(record))
      let next = left.filter((record) => wanted.has(record.name))
      if (!next.length) {
        if (!scanned) {
          const loaded = await Promise.all(left.map((record) => record.load!()))
          scanned = new Map(left.map((record, index) => [record, pluginNameOf(record, loaded[index]!.default)]))
        }
        next = left.filter((record) => wanted.has(scanned!.get(record)!))
      }
      if (!next.length) break
      await add(next)
    }
    if (!chosen.size) return
    const kept = plugins.map((record) =>
      chosen.has(record)
        ? record
        : { name: before.find(({ file }) => file !== undefined && file === record.file)?.name ?? record.name },
    )
    // A plugin's `navigateTo` throws its redirect, as in the client entry of a full page.
    await inMiddleware(() => runAppPlugins(kept, wholeApp(app), before.length === 0))
  } catch (raw) {
    let error = raw
    if (isRedirect(raw))
      try {
        const { href } = location
        return location.replace(startTarget(raw, [], app.config.runtimeApp?.baseURL ?? "/", new URL(href)))
      } catch (refused) {
        error = refused
      }
    callAppError(app, toPageError(error), "plugin")
  }
}
