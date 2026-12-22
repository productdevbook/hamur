import {
  $,
  Catch,
  type Component,
  type JSXChildren,
  type JSXOutput,
  type NoSerialize,
  type QRL,
  type Signal,
  Slot,
  component$,
  noSerialize,
  useComputed$,
  useConstant,
  useContext,
  useContextProvider,
  useServerData,
  useSignal,
  useStore,
  useTask$,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { publicError, routeBoundary } from "hamur/adapter"
import type { ClientContext, RenderContext, RenderEntry, RenderTree } from "hamur/adapter"
import { clearError as clearAppError, isHamurError, isRedirect, setResponseStatus } from "hamur/app"
import type { AppContext, ClearErrorOptions, ErrorPageProps } from "hamur/app"
import { clientContext } from "./client-context.ts"
import { HAMUR_BOUNDARY, HAMUR_ERROR, HAMUR_LEVEL, HAMUR_QWIK } from "./context.ts"
import { type Context, contextOf } from "./routing.tsx"
import { caughtBefore, isScriptFree, recordCaught } from "./script-free.ts"
import { type TreeStep, routeAt, treeAt } from "./store.ts"

/** `clearError` of `hamur/app` as a QRL: on a resumed page it starts the app's client first. */
export const clearError = $(async (options?: ClearErrorOptions) => {
  await clientContext()
  await clearAppError(options)
})

const shownFrom = new WeakMap<object, unknown>()

const messageOf = (value: unknown): string => {
  const message = (value as { message?: unknown } | null)?.message
  return typeof message === "string" ? message : String(value)
}

/** What a boundary shows for `error` on the server: the core's mask, as its error page shows it. */
export const shownError =
  (app: AppContext) =>
  (error: unknown): Error => {
    const shown = publicError(app, error)
    const result = shown instanceof Error ? shown : new Error(messageOf(shown))
    shownFrom.set(result, error)
    return result
  }

/**
 * The value that was thrown, from the error a `Catch` hands its `fallback$` or `onError$`: the server's shown error maps
 * back to it, and Qwik wraps a thrown value that is not an `Error` (a redirect) in one whose `cause` it is.
 */
export function thrownOf(error: unknown): unknown {
  if (typeof error === "object" && error !== null && shownFrom.has(error)) return shownFrom.get(error)
  if (error instanceof Error && error.cause !== undefined && !(error.cause instanceof Error)) {
    const cause = error.cause
    let text: string
    try {
      text = String(cause)
    } catch {
      return error
    }
    if (error.message === text) return cause
  }
  return error
}

type Caught =
  | { by: "level"; path: TreeStep[]; index: number; error: unknown }
  | { by: "element"; error: unknown }
  | { by: "root"; error: unknown }

const caughtIn = new WeakMap<object, Caught[]>()

/** Called by a boundary's `onError$`, which Qwik runs when it catches; on the server `ctx` is the render's, in the browser it is not given. */
function noteCaught(ctx: object | undefined, caught: Caught): void {
  if (!ctx) return
  const list = caughtIn.get(ctx)
  if (list) list.push(caught)
  else caughtIn.set(ctx, [caught])
}

/** The entries a render error at level `index` of the tree at `path` can reach, the level's own first, then the levels and trees above it. */
function entriesAbove(tree: RenderTree, path: readonly TreeStep[], index: number): RenderEntry[] {
  const trees: RenderTree[] = [tree]
  for (const step of path) {
    const slot = trees[trees.length - 1]!.components[step.index]?.outlets?.[step.name]
    if (!slot) break
    trees.push(slot)
  }
  const found: RenderEntry[] = []
  let at = index
  for (let depth = trees.length - 1; depth >= 0; depth--) {
    const components = trees[depth]!.components
    for (let level = Math.min(at, components.length - 1); level >= 0; level--) found.push(components[level]!)
    if (depth > 0) at = path[depth - 1]!.index
  }
  return found
}

function answer(ctx: RenderContext, error: unknown): void {
  const masked = publicError(ctx.app, error)
  const status = isHamurError(masked) ? masked.status : 500
  setResponseStatus(ctx.app, status, isHamurError(masked) ? masked.statusText : undefined)
  ctx.payload.status = status
}

/**
 * Settles what the boundaries caught before the first byte, as the status is still open: a route boundary answers with
 * its error's status, an `ErrorBoundary` with its error's, a `Catch` of the app's own with 500. Returns the error no
 * boundary shows (a redirect, a fatal error, one no route boundary covers), which the core answers with its error page.
 */
export function settleCaught(ctx: RenderContext, hasCaughtError: boolean): { error: unknown } | undefined {
  const list = caughtIn.get(ctx) ?? []
  caughtIn.delete(ctx)
  let uncaught: { error: unknown } | undefined
  for (const caught of list) {
    if (caught.by === "level") {
      const shown = entriesAbove(ctx.tree, caught.path, caught.index).some(
        (entry) => entry.boundary && routeBoundary(ctx, entry, caught.error),
      )
      if (!shown) uncaught ??= { error: caught.error }
    } else if (caught.by === "element" && !isRedirect(caught.error)) answer(ctx, caught.error)
    else uncaught ??= { error: caught.error }
  }
  if (hasCaughtError && !list.length) setResponseStatus(ctx.app, 500)
  return uncaught
}

/** The key of level `index` of the tree at `path`, the same in every render of the page. */
export const levelKey = (path: readonly TreeStep[], index: number): string =>
  [...path.map((step) => `${step.index}@${step.name}`), String(index)].join(".")

interface RouteBoundaryProps {
  path: TreeStep[]
  index: number
  error: unknown
  reset?: QRL<() => void>
}

/**
 * The render error a level caught, shown by the route boundary or not-found component covering it; any other is thrown on to the
 * boundary above. The level's `Catch`, which keeps showing its fallback for the same entry otherwise, is reset once the store
 * holds another tree: the one `clearError` loads, so the page renders with its fresh data.
 */
export const RouteBoundary = component$((props: RouteBoundaryProps) => {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  const app = useContext(HAMUR_QWIK)
  const scope = useStore<{ value?: ErrorPageProps; id?: string }>({}, { deep: false })
  useContextProvider(HAMUR_ERROR, scope)
  const loaded = useSignal(0)
  void loaded.value
  const entry = treeAt(app, props.path)?.components[props.index]
  const error = thrownOf(props.error)
  const caught = entry && routeBoundary(ctx as RenderContext | ClientContext, entry as RenderEntry, error)
  if (!caught) throw error
  scope.value = caught.error
  scope.id = caught.id
  const failed = useConstant(() => app.tree)
  const reset = props.reset
  useTask$(({ track }) => {
    if (track(() => app.tree) !== failed) void reset?.()
  })
  if (caught.component instanceof Promise) {
    void caught.component.then(() => loaded.value++)
    return null
  }
  const Boundary = caught.component as Component<Record<string, unknown>>
  return <Boundary error={caught.error} clearError={clearError} />
})

/** The props of an `ErrorBoundary`'s `fallback`: the error Qwik's `Catch` shows (masked on the server) and `reset`, a QRL. */
export interface ErrorBoundaryFallbackProps {
  error: Error & { digest?: string }
  reset: QRL<() => void>
}

export interface ErrorBoundaryProps {
  /** The `component$` shown in place of the children once one of them throws. */
  fallback: Component<ErrorBoundaryFallbackProps>
}

const resetNothing = $(() => {})

const ErrorBoundaryHost = component$((props: ErrorBoundaryProps & { content?: JSXChildren }) => {
  const served = useServerData<Context>("hamur")
  const parent = useContext(HAMUR_BOUNDARY, null)
  const own = useConstant(() => ({ key: `${parent?.key ?? "r"}.${parent ? parent.next++ : 0}`, next: 0 }))
  useContextProvider(HAMUR_BOUNDARY, own)
  const Fallback = props.fallback
  const key = own.key
  const before = isServer && served ? caughtBefore(served, key) : undefined
  if (before) return <Fallback error={shownError(served!.app)(before.error)} reset={resetNothing} />
  const server: NoSerialize<Context> = isServer ? noSerialize(served) : undefined
  return (
    <Catch
      onError$={$((error: Error) => {
        if (!server) return
        recordCaught(server, key, thrownOf(error))
        noteCaught(server, { by: "element", error: thrownOf(error) })
      })}
      fallback$={$((error: Error, reset: QRL<() => void>) => (
        <Fallback error={error} reset={reset} />
      ))}
    >
      {props.content ?? <Slot />}
    </Catch>
  )
})

/**
 * Shows `fallback` in place of its children when one of them throws in a render, a task or an event, on the server and in
 * the browser, through Qwik's `Catch`. On a page with no script it renders the fallback in place. A function over a
 * `component$`: on a page with no script the children are a prop, as Qwik renders a component's unclaimed children anyway
 * and a fallback rendered in place must not render the children that threw; elsewhere they are its slot, since a prop is
 * serialized and a plain function component among the children (`Await`) cannot be.
 */
export function ErrorBoundary(
  props: ErrorBoundaryProps & { children?: JSXChildren; key?: string | number | null },
): JSXOutput {
  const served = useServerData<Context>("hamur")
  const { children, ...rest } = props
  if (isServer && served && isScriptFree(served)) return <ErrorBoundaryHost {...rest} content={children} />
  return <ErrorBoundaryHost {...rest}>{children}</ErrorBoundaryHost>
}

/** The `Catch` of a level whose route has a boundary, keyed by the entry so another page starts with none caught: it notes the error on the server and shows `RouteBoundary`. */
export function levelCatch(
  served: Context | undefined,
  path: TreeStep[],
  index: number,
  key: string,
  entryKey: string,
  children: JSXChildren,
) {
  const server: NoSerialize<Context> = isServer ? noSerialize(served) : undefined
  return (
    <Catch
      key={entryKey}
      onError$={$((error: Error) => {
        if (!server) return
        recordCaught(server, key, thrownOf(error))
        noteCaught(server, { by: "level", path, index, error: thrownOf(error) })
      })}
      fallback$={$((error: Error, reset: QRL<() => void>) => (
        <RouteBoundary path={path} index={index} error={error} reset={reset} />
      ))}
    >
      {children}
    </Catch>
  )
}

/** The `Catch` around the app: a render error no boundary shows reaches the core's error page before the first byte, and is shown in place after it. */
export function rootCatch(served: Context | undefined, children: JSXChildren) {
  const server: NoSerialize<Context> = isServer ? noSerialize(served) : undefined
  return (
    <Catch
      onError$={$((error: Error) => noteCaught(server, { by: "root", error: thrownOf(error) }))}
      fallback$={$((error: Error) => (
        <p role="alert" data-hamur-error="">
          {error.message}
        </p>
      ))}
    >
      {children}
    </Catch>
  )
}

/** The error the component renders under: a route boundary's, or the error page's, a read-only signal; `undefined` elsewhere. */
export function useError(): Readonly<Signal<ErrorPageProps | undefined>> {
  const app = useContext(HAMUR_QWIK, null)
  const scope = useContext(HAMUR_ERROR, null)
  const level = useContext(HAMUR_LEVEL, null)
  return useComputed$(() => scope?.value ?? (app ? routeAt(app, level?.path ?? []).error : undefined))
}
