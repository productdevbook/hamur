import { $, type Component, component$, useContext, useContextProvider, useStore } from "@qwik.dev/core"
import { isDev } from "@qwik.dev/core/build"
import { noteOutlet } from "hamur/adapter"
import { clearError } from "hamur/app"
import type { ClearErrorOptions } from "hamur/app"
import { clientContext } from "./client-context.ts"
import { HAMUR_LEVEL, HAMUR_OUTLET_CONTEXT, HAMUR_QWIK } from "./context.ts"
import { type TreeStep, slotOf, treeAt } from "./store.ts"

/** The `clearError` an error page or boundary gets: a QRL, which waits for the app's client to start on a resumed page before it clears. */
const clearErrorQrl = $(async (options?: ClearErrorOptions) => {
  await clientContext()
  await clearError(options)
})

const samePath = (a: readonly TreeStep[], b: readonly TreeStep[]): boolean =>
  a.length === b.length && a.every((step, at) => step.index === b[at]!.index && step.name === b[at]!.name)

/** Renders level `index` of the tree at `path`, keyed by its `key` or id so a changed entry mounts again and a kept one is not rendered again. */
export const Level = component$((props: { index: number; path: TreeStep[] }) => {
  const app = useContext(HAMUR_QWIK)
  const level = useStore({ index: props.index, path: props.path }, { deep: false })
  if (level.index !== props.index) level.index = props.index
  if (!samePath(level.path, props.path)) level.path = props.path
  useContextProvider(HAMUR_LEVEL, level)
  const entry = treeAt(app, props.path)?.components[props.index]
  if (!entry) return null
  const Entry = entry.component as Component<Record<string, unknown>>
  const entryProps = entry.clears ? { ...entry.props, clearError: clearErrorQrl } : entry.props
  return <Entry key={entry.key ?? entry.id} {...entryProps} />
})

export interface OutletProps {
  /** The slot whose tree renders here: a folder `@<name>` beside the page. */
  name?: string
  /** What `useOutletContext()` returns below this outlet. */
  context?: unknown
}

const warnedSlots = new Set<string>()

/** Renders the next level of the tree (the layout's page, or the parent page's child), or with `name` the first level of that slot's tree. */
export const Outlet = component$((props: OutletProps) => {
  const app = useContext(HAMUR_QWIK)
  const level = useContext(HAMUR_LEVEL)
  const parent = useContext(HAMUR_OUTLET_CONTEXT, null)
  const outlet = useStore<{ value: unknown }>({ value: props.context }, { deep: false })
  useContextProvider(HAMUR_OUTLET_CONTEXT, outlet)
  outlet.value = props.context !== undefined ? props.context : parent?.value
  const owner = treeAt(app, level.path)?.components[level.index]
  const { name } = props
  if (name === undefined) {
    if (isDev) noteOutlet(owner?.id)
    return <Level index={level.index + 1} path={level.path} />
  }
  if (!slotOf(owner, name)) {
    const key = `${owner?.id}:${name}`
    if (isDev && !warnedSlots.has(key)) {
      warnedSlots.add(key)
      console.warn(`Outlet name "${name}" has no slot in ${owner?.id}`)
    }
    return null
  }
  return <Level index={0} path={[...level.path, { index: level.index, name }]} />
})
