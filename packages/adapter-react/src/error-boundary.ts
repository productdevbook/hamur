import {
  Component,
  Fragment,
  Suspense,
  createElement,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react"
import type { ErrorBoundaryFallbackProps, RenderEntry } from "hamur/adapter"
import {
  BoundaryIdContext,
  BoundaryRegistryContext,
  boundaryDigest,
  clientFallbackIds,
  failedStates,
  leave,
  shownDigests,
  stateError,
  streamedStates,
} from "./boundary.ts"
import type { BoundaryRegistry, BoundaryState } from "./boundary.ts"

export interface ErrorBoundaryProps {
  fallback: (props: ErrorBoundaryFallbackProps) => ReactNode
  children?: ReactNode
}

function BoundaryEnd({ registry, id }: { registry?: BoundaryRegistry; id?: string }): ReactNode {
  if (registry && id) leave(registry, id)
  return null
}

const noop = () => {}

/** Errors a route boundary's own render threw, which no route boundary above may catch. */
export const rethrown = new WeakSet<object>()

/** Marks an error that comes up from its children and throws it again to the next boundary. */
export class Guard extends Component<{ children?: ReactNode }, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }

  static getDerivedStateFromError(error: unknown) {
    if (typeof error === "object" && error !== null) rethrown.add(error)
    return { failed: true, error }
  }

  render(): ReactNode {
    if (this.state.failed) throw this.state.error
    return this.props.children
  }
}

/** The render of a boundary entry: no route boundary above catches what it throws. React's server renderer sees the id as guarded. */
export function Unrescued({ children }: { children?: ReactNode }): ReactNode {
  const id = useId()
  const registry = useContext(BoundaryRegistryContext)
  if (registry) {
    registry.ids.add(id)
    registry.guarded.add(id)
    registry.stack.push(id)
  }
  const inner = createElement(
    BoundaryIdContext.Provider,
    { value: id },
    createElement(Fragment, null, children, createElement(BoundaryEnd, registry ? { registry, id } : {})),
  )
  return registry ? inner : createElement(Guard, null, inner)
}

/** React's server renderer never runs a class boundary: the entry renders again with the boundary that failed showing its fallback. */
function ServerBoundary({
  registry,
  fallback,
  route,
  children,
}: { registry: BoundaryRegistry; route?: RenderEntry } & ErrorBoundaryProps): ReactNode {
  const id = useId()
  registry.ids.add(id)
  if (route) registry.entries.set(id, route)
  if (registry.failed.has(id)) {
    if (!route) return fallback({ error: registry.failed.get(id), reset: noop })
    registry.guarded.add(id)
    registry.stack.push(id)
    return createElement(
      BoundaryIdContext.Provider,
      { value: id },
      createElement(
        Fragment,
        null,
        fallback({ error: registry.failed.get(id), reset: noop }),
        createElement(BoundaryEnd, { registry, id }),
      ),
    )
  }
  registry.stack.push(id)
  return createElement(
    BoundaryIdContext.Provider,
    { value: id },
    createElement(Fragment, null, children, createElement(BoundaryEnd, { registry, id })),
  )
}

/**
 * Hydrates the fallback the server rendered for a boundary that failed there, with the server's error, once the chunk of a route boundary's component loaded; otherwise the
 * children the server sent, then the fallback for an error the server streamed after the shell.
 */
function ClientBoundary({
  show,
  fallback,
  route,
  children,
}: { show: (state: BoundaryState) => void; route?: RenderEntry } & ErrorBoundaryProps): ReactNode {
  const id = useId()
  const failed = failedStates.get(id)
  useLayoutEffect(() => {
    if (failed) {
      failedStates.delete(id)
      return show(failed)
    }
    const state = streamedStates.get(id)
    if (!state) return
    streamedStates.delete(id)
    shownDigests.add(boundaryDigest(id))
    show(state)
  }, [])
  if (failed) {
    const view = fallback({ error: stateError(failed), reset: noop })
    if (route && view instanceof Promise) throw view
    return view
  }
  return createElement(
    BoundaryIdContext.Provider,
    { value: id },
    createElement(Fragment, null, children, createElement(BoundaryEnd, null)),
  )
}

export interface ResettingProps extends ErrorBoundaryProps {
  resetOn?: unknown
  route?: RenderEntry
}

export interface Held {
  failed: boolean
  error: unknown
  resetOn: unknown
}

/** A route boundary shows its fallback, nothing while that is a promise, until the entry it wraps is another object, which every navigation and update builds. */
export class RouteBoundaryBase extends Component<ResettingProps, Held> {
  static contextType = BoundaryRegistryContext
  declare context: BoundaryRegistry | null

  state: Held = { failed: false, error: undefined, resetOn: undefined }

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  static getDerivedStateFromProps(props: ResettingProps, state: Held) {
    return props.resetOn !== state.resetOn ? { failed: false, error: undefined, resetOn: props.resetOn } : null
  }

  reset = () => this.setState({ failed: false, error: undefined })

  show = (state: BoundaryState) => this.setState({ failed: true, error: stateError(state) })

  render(): ReactNode {
    if (this.state.failed) {
      const view = this.props.fallback({ error: this.state.error, reset: this.reset })
      if (!this.props.route || !(view instanceof Promise)) return view
      void view.then(() => this.forceUpdate())
      return null
    }
    if (this.context)
      return createElement(ServerBoundary, {
        registry: this.context,
        fallback: this.props.fallback,
        route: this.props.route,
        children: this.props.children,
      })
    return createElement(ClientBoundary, {
      show: this.show,
      fallback: this.props.fallback,
      route: this.props.route,
      children: this.props.children,
    })
  }
}

export class ErrorBoundary extends RouteBoundaryBase {
  declare props: Readonly<ErrorBoundaryProps>
}

export interface ClientFallbackProps {
  fallback?: ReactNode
  keepFallback?: boolean
  onSsrError?: (error: unknown) => unknown
  children?: ReactNode
}

function ServerFallback({
  registry,
  fallback,
  onSsrError,
  children,
}: { registry: BoundaryRegistry } & ClientFallbackProps): ReactNode {
  const id = useId()
  registry.ids.add(id)
  registry.fallbacks.set(id, onSsrError)
  if (registry.failed.has(id)) return fallback ?? null
  registry.stack.push(id)
  return createElement(
    BoundaryIdContext.Provider,
    { value: id },
    createElement(Fragment, null, children, createElement(BoundaryEnd, { registry, id })),
  )
}

/** Hydrates the fallback the server rendered, then renders the children fresh; a boundary the server rendered whole hydrates its children. */
function BrowserFallback({ fallback, keepFallback, children }: ClientFallbackProps): ReactNode {
  const id = useId()
  const [rendered] = useState(() => clientFallbackIds.has(id))
  const [fresh, setFresh] = useState(false)
  useLayoutEffect(() => {
    if (rendered) {
      clientFallbackIds.delete(id)
      setFresh(true)
    } else if (streamedStates.delete(id)) shownDigests.add(boundaryDigest(id))
  }, [])
  if (rendered && !fresh) return fallback ?? null
  const inner = createElement(
    BoundaryIdContext.Provider,
    { value: id },
    createElement(Fragment, null, children, createElement(BoundaryEnd, null)),
  )
  return rendered && keepFallback ? createElement(Suspense, { fallback: fallback ?? null }, inner) : inner
}

/** A throw in `children` during SSR renders `fallback` in the HTML; the browser renders `children` again from scratch. */
export function ClientFallback(props: ClientFallbackProps): ReactNode {
  const registry = useContext(BoundaryRegistryContext)
  return registry ? createElement(ServerFallback, { ...props, registry }) : createElement(BrowserFallback, props)
}
