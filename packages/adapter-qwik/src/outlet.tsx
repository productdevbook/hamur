import { $, type Component, component$, useContext, useContextProvider } from "@qwik.dev/core"
import { clearError } from "hamur/app"
import type { ClearErrorOptions } from "hamur/app"
import { clientContext } from "./client-context.ts"
import { HAMUR_LEVEL, HAMUR_QWIK } from "./context.ts"

/** The `clearError` an error page or boundary gets: a QRL, which waits for the app's client to start on a resumed page before it clears. */
const clearErrorQrl = $(async (options?: ClearErrorOptions) => {
  await clientContext()
  await clearError(options)
})

/** Renders level `index` of the store's tree, keyed by its `key` or id so a changed entry mounts again and a kept one is not rendered again. */
export const Level = component$((props: { index: number }) => {
  const app = useContext(HAMUR_QWIK)
  useContextProvider(HAMUR_LEVEL, { index: props.index })
  const entry = app.tree[props.index]
  if (!entry) return null
  const Entry = entry.component as Component<Record<string, unknown>>
  const entryProps = entry.clears ? { ...entry.props, clearError: clearErrorQrl } : entry.props
  return <Entry key={entry.key ?? entry.id} {...entryProps} />
})

/** Renders the next level of the tree: the layout's page, or the parent page's child. */
export const Outlet = component$(() => {
  const level = useContext(HAMUR_LEVEL)
  return <Level index={level.index + 1} />
})
