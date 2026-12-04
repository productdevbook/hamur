import type { HamurDevEvents } from "hamur"
import { $fetch, definePlugin, onDevEvent, refreshData, type AppContext } from "hamur/app"
import { DEV_ROUTE } from "../build/dev-route.ts"
import { forgetSearch } from "../adapters/search.ts"
import { forgetChunk } from "./client.ts"

/** An async-data key holds a collection when the name is one of its words: `blog`, `blog:/hello`, `blog-post`. */
export const holdsCollection = (key: string, name: string): boolean => key.split(/[^A-Za-z0-9]+/).includes(name)

/** Re-runs the loads that queried one of `names` (each records `content:<name>`), and refreshes the mounted async-data entries whose key holds one, as `router.refresh()` does for each. */
export function refreshCollections(
  app: AppContext,
  names: readonly string[],
  refresh: typeof refreshData = refreshData,
): void {
  void refresh(names.map((name) => `content:${name}`))
  for (const key of app.asyncData.hookedKeys())
    if (names.some((name) => holdsCollection(key, name))) void app.asyncData.refreshHook(key)?.()
}

type Failure = HamurDevEvents["content:error"]

/** The overlay error of a content failure: its message names the file and the field, and no stack frame applies. */
function failureError(failure: Failure): Error {
  const error = new Error(failure.message)
  error.name = "ContentError"
  error.stack = ""
  return error
}

/**
 * `hamur dev`: `content:update` drops the collection's chunk and search index and refreshes its loads and
 * async data; `content:error` opens the overlay, and `content:fixed` of a file the page showed reloads it. The errors
 * still standing are read once at start, so a reload with a file still broken shows the overlay again.
 */
export default definePlugin((app) => {
  const failed = new Set<string>()
  const keyOf = (failure: { collection: string; file: string }) => `${failure.collection}\0${failure.file}`
  const show = (failure: Failure) => {
    failed.add(keyOf(failure))
    reportError(failureError(failure))
  }
  const changed = new Set<string>()
  onDevEvent("content:update", ({ collection }) => {
    forgetChunk(collection)
    forgetSearch(collection)
    // One save can change several entries; their events arrive one after another and refresh once.
    if (!changed.size)
      setTimeout(() => {
        const names = [...changed]
        changed.clear()
        refreshCollections(app, names)
      })
    changed.add(collection)
  })
  onDevEvent("content:error", show)
  onDevEvent("content:fixed", (fixed) => {
    if (failed.delete(keyOf(fixed))) location.reload()
  })
  $fetch<Failure[]>(`${DEV_ROUTE}/errors.json`, { retry: 0 }).then(
    (failures) => failures.forEach(show),
    () => {},
  )
})
