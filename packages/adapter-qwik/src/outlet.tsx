import { type Component, component$, useContext, useContextProvider } from "@qwik.dev/core"
import { HAMUR_LEVEL, HAMUR_QWIK } from "./context.ts"

/** Renders level `index` of the store's tree, keyed by its `key` or id so a changed entry mounts again and a kept one is not rendered again. */
export const Level = component$((props: { index: number }) => {
  const app = useContext(HAMUR_QWIK)
  useContextProvider(HAMUR_LEVEL, { index: props.index })
  const entry = app.tree[props.index]
  if (!entry) return null
  const Entry = entry.component as Component<Record<string, unknown>>
  return <Entry key={entry.key ?? entry.id} {...entry.props} />
})

/** Renders the next level of the tree: the layout's page, or the parent page's child. */
export const Outlet = component$(() => {
  const level = useContext(HAMUR_LEVEL)
  return <Level index={level.index + 1} />
})
