import {
  StrictMode,
  createElement,
  startTransition,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createRoot, hydrateRoot } from "react-dom/client"
import type { Root, RootOptions } from "react-dom/client"
import { setAdapterInstance } from "hamur/adapter"
import type { ClientContext } from "hamur/adapter"
import {
  fetchServerComponent,
  reportClientError,
  serverComponentAttributes,
  serverComponentProps,
  takeServerHTML,
} from "hamur/adapter"
import type { ServerComponentView } from "hamur/adapter"
import type { HeadEntry } from "hamur/app"
import {
  BOUNDARY_ATTRIBUTE,
  FAILED_BOUNDARY_ATTRIBUTE,
  HELD_DIGEST,
  clientFallbackIds,
  failedStates,
  shownDigests,
  streamedStates,
} from "../boundary.ts"
import { AppContextContext, buildElement } from "../context.ts"
import { devHydration, type HydrationWatch } from "./hydration.ts"

export { installKeepAlive } from "../context.ts"

let root: Root | undefined
let starting: Promise<void> | undefined
let hydrating = false
const painting: Array<() => void> = []

export const hydrationCanBeAborted = true

/** A commit shows the newest tree, so it also ends every update rendered before it; an uncaught error ends them all. */
function painted(done?: () => void): void {
  hydrating = false
  const upTo = done ? painting.indexOf(done) : painting.length - 1
  for (const resolve of painting.splice(0, upTo + 1)) resolve()
}

function readStreamedStates(container: Element): void {
  for (const [attribute, states] of [
    [BOUNDARY_ATTRIBUTE, streamedStates],
    [FAILED_BOUNDARY_ATTRIBUTE, failedStates],
  ] as const) {
    for (const script of container.querySelectorAll(`script[${attribute}]`)) {
      for (const [id, state] of Object.entries(JSON.parse(script.textContent ?? "{}"))) states.set(id, state as never)
      script.remove()
    }
  }
}

/** React has unmounted the root after an uncaught error; a recoverable one leaves the page. An error an app boundary caught is logged by React in dev only. */
function rootOptions(ctx: ClientContext, settled?: () => void, watch?: HydrationWatch): RootOptions {
  return {
    ...(import.meta.react?.identifierPrefix === undefined
      ? {}
      : { identifierPrefix: import.meta.react.identifierPrefix }),
    ...(import.meta.dev ? {} : { onCaughtError: () => {} }),
    onUncaughtError: (error) => {
      settled?.()
      painted()
      reportClientError(ctx.app, error, { render: true })
    },
    onRecoverableError: (error, info) => {
      // React reports each Suspense boundary the server could not finish; one inside a boundary that showed the server's error is handled.
      const digest = (error as { digest?: unknown } | null)?.digest
      if (digest === HELD_DIGEST || (typeof digest === "string" && shownDigests.has(digest))) return
      // A mismatch shows in the hydration panel instead of the error overlay; app:error still gets it.
      if (!watch?.failed(error, info.componentStack)) reportError(error)
      reportClientError(ctx.app, error, { render: false })
    },
  }
}

// One child and no useId, so the ids of the tree below match the server's; every render keeps it so the tree is not remounted.
function Committed({ onCommit, children }: { onCommit?: () => void; children?: ReactNode }): ReactNode {
  useEffect(() => onCommit?.(), [onCommit])
  return children
}

const element = (ctx: ClientContext, onCommit?: () => void) => {
  const tree = createElement(Committed, { onCommit }, buildElement(ctx))
  return import.meta.react?.strictMode ? createElement(StrictMode, null, tree) : tree
}

/** Resolves once the hydrated tree commits, or fails, so `start` ends hydration (`app:mounted`) after the components ran. */
export async function hydrate(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  return new Promise((resolve) => {
    hydrating = true
    readStreamedStates(ctx.root)
    for (const id of Array.isArray(ctx.payload.clientFallback) ? ctx.payload.clientFallback : [])
      clientFallbackIds.add(String(id))
    const hydrated = () => {
      hydrating = false
      resolve()
    }
    const options = rootOptions(ctx, hydrated, devHydration.watch?.(ctx.root))
    // React yields to the browser only while it renders a transition.
    startTransition(() => {
      root = hydrateRoot(ctx.root, element(ctx, hydrated), options)
    })
  })
}

export async function mount(ctx: ClientContext): Promise<void> {
  await (starting = setAdapterInstance(ctx.app, null))
  root = createRoot(ctx.root, rootOptions(ctx))
  root.render(element(ctx))
}

/** Resolves once React commits the new tree: a page that suspends without a boundary keeps the old one on screen until then. */
export function update(ctx: ClientContext): Promise<void> {
  if (!root && starting) return starting.then(() => update(ctx))
  if (!root) throw new Error("update() called before hydrate() or mount()")
  const target = root
  return new Promise((resolve) => {
    painting.push(resolve)
    const render = () => target.render(element(ctx, () => painted(resolve)))
    // An update of a higher priority than the hydration would drop the server's HTML.
    if (hydrating) startTransition(render)
    else render()
  })
}

export { clientComponent } from "../client-component.ts"

/** The client side of a server-only component: the server HTML, never hydrated; a new props text fetches it anew. */
export function serverComponent(name: string): (props: Record<string, unknown>) => ReactNode {
  function ServerComponent(props: Record<string, unknown>): ReactNode {
    const app = useContext(AppContextContext)!
    const uid = useId()
    const text = serverComponentProps(name, props, props.children !== undefined)
    const [shown, setShown] = useState<{ text?: string; view: ServerComponentView; error?: unknown }>(() => {
      const html = takeServerHTML(app, uid, name)
      return html === undefined ? { view: { html: "" } } : { text, view: { html } }
    })
    const head = useRef<HeadEntry | undefined>(undefined)
    useEffect(() => () => head.current?.dispose(), [])
    useEffect(() => {
      if (shown.text === text) return
      const controller = new AbortController()
      fetchServerComponent(app, name, text, controller.signal)
        .then((view) => {
          if (controller.signal.aborted) return
          head.current?.dispose()
          head.current = view.head ? app.head.push(view.head) : undefined
          setShown({ text, view })
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setShown((last) => ({ ...last, error }))
        })
      return () => controller.abort()
    }, [text])
    if (shown.error !== undefined) throw shown.error
    return createElement("hamur-component", {
      name,
      uid,
      ...serverComponentAttributes(name),
      suppressHydrationWarning: true,
      dangerouslySetInnerHTML: { __html: shown.view.html as string },
    })
  }
  ServerComponent.displayName = `${name}.server`
  return ServerComponent
}
