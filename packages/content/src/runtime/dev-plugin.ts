import type { HamurDevEvents } from "hamur"
import { $fetch, definePlugin, onDevEvent, refreshData } from "hamur/app"
import { DEV_ROUTE } from "../build/dev-route.ts"
import { forgetSearch } from "../adapters/search.ts"
import { forgetChunk } from "./client.ts"

type Failure = HamurDevEvents["content:error"]

/** The overlay error of a content failure: its message names the file and the field, and no stack frame applies. */
function failureError(failure: Failure): Error {
  const error = new Error(failure.message)
  error.name = "ContentError"
  error.stack = ""
  return error
}

/**
 * `hamur dev`: `content:update` drops the collection's chunk and search index and is one `router.refresh()`;
 * `content:error` opens the overlay, and `content:fixed` of a file the page showed reloads it. The errors
 * still standing are read once at start, so a reload with a file still broken shows the overlay again.
 */
export default definePlugin(() => {
  const failed = new Set<string>()
  const keyOf = (failure: { collection: string; file: string }) => `${failure.collection}\0${failure.file}`
  const show = (failure: Failure) => {
    failed.add(keyOf(failure))
    reportError(failureError(failure))
  }
  let refreshing = false
  onDevEvent("content:update", ({ collection }) => {
    forgetChunk(collection)
    forgetSearch(collection)
    // One save can change several entries; their events arrive one after another and refresh once.
    if (refreshing) return
    refreshing = true
    setTimeout(() => {
      refreshing = false
      void refreshData()
    })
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
