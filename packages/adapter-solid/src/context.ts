import type { Accessor, Component } from "solid-js"
import {
  Errored,
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  mapArray,
  merge,
  onCleanup,
  untrack,
  useContext,
} from "solid-js"
import type { JSX } from "@solidjs/web"
import { Dynamic, dynamic, isServer } from "@solidjs/web"
import type { ClearErrorOptions, ErrorPageProps } from "hamur/app"
import { createError } from "hamur/app"
import type { ClientContext, KeptUnit, RenderContext, RenderEntry, RouterApi, RouterSource } from "hamur/adapter"
import {
  DiagnosticError,
  createRouterApi,
  noteOutlet,
  routeBoundary,
  activation,
  detach,
  setHidden,
} from "hamur/adapter"
import { HAMUR_E4302 } from "./diagnostics/HAMUR_E4302.ts"
import type { AppState } from "./contexts.ts"
import {
  AppContext,
  LevelContext,
  OutletValueContext,
  ActivationContext,
  ErrorScope,
  routeValue,
  rootState,
} from "./contexts.ts"
import { redirectOf, originalOf, markRethrown, isRethrown } from "./errors.ts"

export * from "./contexts.ts"
export { originalOf, redirectOf, serializableError } from "./errors.ts"
export { islandState } from "./island-state.ts"

export function routerOf(
  navigator: unknown,
  baseURL = "/",
  page?: Omit<RouterSource, "navigator" | "baseURL">,
): RouterApi {
  return createRouterApi({ ...page, navigator, baseURL })
}

export function appState(
  ctx: Pick<RenderContext | ClientContext, "route" | "tree" | "payload" | "app" | "head" | "href"> & {
    navigator?: unknown
    baseURL?: string
  },
): AppState {
  return { ...rootState(ctx, routerOf(ctx.navigator, ctx.baseURL, ctx)), head: ctx.head }
}

function Level(props: { state: Accessor<AppState>; index: number }) {
  const entry = () => props.state().components[props.index]
  const last = createMemo(() => props.index >= props.state().components.length - 1)
  return createComponent(LevelContext, {
    value: {
      state: props.state,
      get index() {
        return props.index
      },
    },
    get children() {
      return createComponent(
        Dynamic as Component<Record<string, unknown>>,
        merge(() => entry()?.props ?? {}, {
          get component() {
            return entry()?.component
          },
          get children() {
            return last()
              ? entry()?.props?.children
              : createComponent(Nest, {
                  state: props.state,
                  get index() {
                    return props.index + 1
                  },
                })
          },
        }),
      )
    },
  })
}

export type Props = { state: Accessor<AppState>; index: number }

type EntryOf = () => RenderEntry | undefined

/** What a route boundary renders, in the same nesting whether it came from a catch or from the tree. */
function Body(
  props: Props,
  component: Component<Record<string, unknown>>,
  error: ErrorPageProps,
  componentProps: Record<string, unknown>,
  boundary?: string,
) {
  return createComponent(ErrorScope, {
    value: error,
    get children() {
      return createComponent(LevelContext, {
        value: {
          state: props.state,
          get index() {
            return props.index
          },
          boundary,
        },
        get children() {
          return createComponent(Errored, {
            fallback: (thrown: Accessor<unknown>) => {
              throw markRethrown(untrack(thrown))
            },
            get children() {
              return createComponent(component, componentProps)
            },
          })
        },
      })
    },
  })
}

function Caught(props: Props, entry: EntryOf, error: unknown): JSX.Element {
  if (isRethrown(error)) throw error
  const redirect = redirectOf(error)
  if (redirect) throw redirect
  const state = untrack(props.state)
  const caught = routeBoundary(state.context, entry()!, originalOf(error))
  if (!caught) throw error
  if (caught.component instanceof Promise) {
    const [loaded, load] = createSignal(false)
    void caught.component.then(() => load(true))
    return createMemo(() =>
      loaded() ? untrack(() => Caught(props, entry, error)) : undefined,
    ) as unknown as JSX.Element
  }
  const clearError = (options?: ClearErrorOptions) => state.app.error?.clear(options) ?? Promise.resolve()
  return Body(
    props,
    caught.component as Component<Record<string, unknown>>,
    caught.error,
    { error: caught.error, clearError },
    caught.id,
  )
}

/** A route boundary: a render error below this level shows the boundary component in its place until the entry changes. */
function Guarded(props: Props, entry: EntryOf) {
  let shown: (() => void) | undefined
  // Beside the boundary, not in its fallback, the watch outlives each reset; transparent, it takes no hydration key.
  if (!isServer)
    createEffect(
      entry,
      (current, previous) => {
        if (current === previous || !shown) return
        queueMicrotask(shown)
        shown = undefined
      },
      { defer: true, transparent: true },
    )
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) => {
      shown = reset
      return Caught(props, entry, untrack(error))
    },
    get children() {
      return Level(props)
    },
  })
}

/**
 * The boundary entry of a tree whose load failed. It sits in the markup that the server writes for a render error, so
 * hydration finds the same boundary: its child throws, and its fallback is the entry, in the nesting `Caught` renders.
 */
function Shown(props: Props, entry: EntryOf) {
  const shown = untrack(entry)!
  const error = shown.props?.error as ErrorPageProps
  return createComponent(Errored, {
    fallback: () => Body(props, shown.component as Component<Record<string, unknown>>, error, shown.props ?? {}),
    get children(): never {
      throw createError({ status: error.status, message: error.message })
    },
  })
}

/** What holds the kept units beside the entry at `index`: the entry above it, or the tree for its first entry. */
function holderOf(state: AppState, index: number): { kept?: KeptUnit[] } | undefined {
  if (index > 0) return state.components[index - 1]
  return state.tree && state.components === state.tree.components ? state.tree : undefined
}

let keptOutlet: ((props: Props) => JSX.Element) | undefined

/** The core's keep-alive feature loads the outlet (`Adapter.keepAliveOutlet`) and hands it to `installKeepAlive` before the first tree that holds kept units; it takes what it needs from the object it is built with, so its chunk imports nothing from the base. */
export function installKeepAlive(module: typeof import("./keepalive.ts")): void {
  keptOutlet ??= module.createKeptOutlet({
    createComponent,
    createEffect,
    createMemo,
    mapArray,
    onCleanup,
    untrack,
    useContext,
    dynamic,
    ActivationContext,
    AppContext,
    activation,
    detach,
    setHidden,
    routeValue,
    holderOf,
    Nest,
  })
}

function KeptOutlet(props: Props): JSX.Element {
  if (!keptOutlet)
    throw new Error("A tree with kept pages was rendered before the keep-alive part of the Solid adapter was installed")
  return keptOutlet(props)
}

function Nest(props: Props & { bare?: boolean }): JSX.Element {
  if (!props.bare) {
    const keeping = createMemo(() => holderOf(props.state(), props.index)?.kept !== undefined)
    return createMemo(() =>
      keeping() ? untrack(() => KeptOutlet(props)) : untrack(() => Plain(props)),
    ) as unknown as JSX.Element
  }
  return Plain(props)
}

function Plain(props: Props): JSX.Element {
  const entry: EntryOf = () => props.state().components[props.index]
  const mode = createMemo(() => (entry()?.boundary ? "catch" : entry()?.caught ? "show" : "plain"))
  const key = createMemo(() => entry()?.key)
  return createMemo(() => {
    const current = mode()
    key()
    return untrack(() =>
      current === "catch" ? Guarded(props, entry) : current === "show" ? Shown(props, entry) : Level(props),
    )
  }) as unknown as JSX.Element
}

const isDev = (import.meta as { dev?: boolean }).dev === true

const warnedSlots = new Set<string>()

export function Outlet(props: { context?: unknown; name?: string } = {}): unknown {
  const level = useContext(LevelContext)
  if (!level) throw new DiagnosticError(HAMUR_E4302, { name: "Outlet" })
  const above = useContext(OutletValueContext)
  const owner = () => level.state().components[level.index]
  if (isDev && props.name === undefined) noteOutlet(untrack(owner)?.id)
  const last = createMemo(() => level.index >= level.state().components.length - 1)
  const slot = createMemo(() => {
    const name = props.name
    if (name === undefined) return undefined
    const tree = owner()?.outlets?.[name]
    if (isDev && !tree && !warnedSlots.has(`${owner()?.id}:${name}`)) {
      warnedSlots.add(`${owner()?.id}:${name}`)
      console.warn(`Outlet name "${name}" has no slot in ${owner()?.id}`)
    }
    return tree
  })
  const slotState = createMemo((): AppState => {
    const page = level.state()
    const own = slot()
    if (!own?.route) return { ...page, components: own?.components ?? [] }
    const { state, key, navigationType } = page.route
    return {
      ...page,
      components: own.components,
      route: routeValue({ ...page.context, route: { ...own.route, state, key, navigationType }, tree: own }),
    }
  })
  return createComponent(OutletValueContext, {
    value: () => (props.context !== undefined ? props.context : above?.()),
    get children() {
      return createMemo(() => {
        if (props.name !== undefined)
          return slot()?.components.length ? createComponent(Nest, { state: slotState, index: 0 }) : undefined
        return last()
          ? undefined
          : createComponent(Nest, {
              state: level.state,
              get index() {
                return level.index + 1
              },
            })
      }) as unknown as JSX.Element
    },
  })
}

export function Root(props: { state: Accessor<AppState> }) {
  return createComponent(AppContext, {
    value: props.state,
    get children() {
      return createComponent(Nest, { state: props.state, index: 0 })
    },
  })
}
