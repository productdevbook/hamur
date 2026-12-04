import {
  Errored,
  createComponent,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  flush,
  omit,
  onCleanup,
  untrack,
  useContext,
} from "solid-js"
import type { Accessor, Component, Setter } from "solid-js"
import { clientFallbackIds } from "../client-fallback.ts"
import { dynamic, hydrate as hydrateRoot, render as renderRoot } from "@solidjs/web"
import type { JSX } from "@solidjs/web"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext, ServerComponentView } from "hamur/adapter"
import {
  fetchServerComponent,
  reportClientError,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
} from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import { AppContext, Root, appState } from "../context.ts"
import { devHydration, type HydrationWatch } from "./hydration.ts"
import { trustTemplates } from "./trusted.ts"
import type { AppState } from "../context.ts"

export { installKeepAlive } from "../context.ts"

let setState: Setter<AppState> | undefined
let remount: (() => void) | undefined
let remounting: { error?: { thrown: unknown } } | undefined
let starting: Promise<void> | undefined
let hydrationWatch: HydrationWatch | undefined

export const hydrationCanBeAborted = true

const ServerComponentElement = dynamic(() => "hamur-component", { static: true }) as Component<Record<string, unknown>>

/**
 * The root boundary, an `Errored` around `Root` that the server renders too (`guardedRoot`), so the hydration
 * keys agree. A failure reports once and renders nothing; the next state tries the page again.
 */
function guarded(ctx: ClientContext, state: Accessor<AppState>): JSX.Element {
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) => {
      const thrown = untrack(error)
      // The dev hot runtime reloads when its remount fails.
      if (remounting) {
        remounting.error ??= { thrown }
        return undefined
      }
      hydrationWatch?.failed(thrown)
      // Reported and reset after the flush that failed: the error page's update would otherwise flush inside it.
      queueMicrotask(() => reportClientError(ctx.app, thrown, { render: true }))
      createEffect(
        state,
        (current, previous) => {
          if (current !== previous) queueMicrotask(reset)
        },
        { defer: true },
      )
      return undefined
    },
    get children() {
      return createComponent(Root, { state })
    },
  })
}

function start(ctx: ClientContext, attach: (fn: () => JSX.Element, node: Element) => () => void): void {
  trustTemplates()
  const [state, set] = createSignal(appState(ctx))
  setState = set
  ;(ctx.app as AppState["app"]).error?.subscribe?.(() => set((current) => ({ ...current })))
  const node = ctx.root
  const mountRoot = (attachRoot: typeof attach) => {
    const dispose = attachRoot(() => guarded(ctx, state), node)
    remount = () => {
      dispose()
      node.textContent = ""
      remounting = {}
      try {
        mountRoot((fn, target) => renderRoot(fn, target))
        const failed = remounting.error
        if (failed) throw failed.thrown
      } finally {
        remounting = undefined
      }
    }
  }
  mountRoot(attach)
}

/** Disposes the root and renders it again with the same app state; the dev hot runtime calls it after a swap. */
export function remountRoot(): void {
  remount?.()
}

export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  for (const portal of document.querySelectorAll("[data-hamur-portal]")) portal.remove()
  for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
    clientFallbackIds.add(String(id))
  hydrationWatch = devHydration.watch?.(ctx.root)
  start(ctx, (fn, node) => hydrateRoot(fn, node))
  hydrationWatch?.done(() => remount?.())
}

export async function mount(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  start(ctx, (fn, node) => renderRoot(fn, node))
}

/** Solid batches a write until the microtask; the contract has the page in the DOM when `update` returns. */
export function update(ctx: ClientContext): void | Promise<void> {
  if (!setState && starting) return starting.then(() => update(ctx))
  if (!setState) throw new Error("update() called before hydrate() or mount()")
  setState(appState(ctx))
  flush()
}

export { clientComponent } from "../client-component.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): Component<Record<string, unknown>> {
  return (props) => {
    const app = useContext(AppContext)!().app
    const uid = createUniqueId()
    const text = createMemo(() =>
      serverComponentProps(name, { ...omit(props, "children") }, props.children !== undefined),
    )
    const taken = takeServerHTML(app, uid, name)
    const [view, setView] = createSignal<ServerComponentView["html"]>(taken ?? "")
    const [failed, setFailed] = createSignal<{ error: unknown }>()
    let requested: string | undefined = taken === undefined ? undefined : ""
    let head: HeadEntry | undefined
    onCleanup(() => head?.dispose())
    createEffect(text, (current) => {
      if (requested === "") requested = current
      if (current === requested) return
      const controller = new AbortController()
      fetchServerComponent(app, name, current, controller.signal).then(
        (next) => {
          if (controller.signal.aborted) return
          head?.dispose()
          head = next.head ? app.head.push(next.head) : undefined
          requested = current
          setView(() => next.html)
        },
        (error: unknown) => {
          if (!controller.signal.aborted) setFailed({ error })
        },
      )
      return () => controller.abort()
    })
    return createMemo(() => {
      const thrown = failed()
      if (thrown) throw thrown.error
      return createComponent(ServerComponentElement, {
        name,
        uid,
        ...serverComponentAttributes(name),
        get innerHTML() {
          return view()
        },
      })
    }) as unknown as JSX.Element
  }
}
