import type { ComponentChildren } from "preact"
import { Component, createElement } from "preact"
import { Suspense } from "preact/compat"
import { useContext, useId, useLayoutEffect, useState as useLocalState } from "preact/hooks"
import type { ErrorBoundaryFallbackProps } from "hamur/adapter"
import { publicError, clientFallback, clientFallbackIds } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { AppContextContext } from "../contexts.ts"

const isServer = typeof window === "undefined"

export interface ErrorBoundaryProps {
  fallback: (props: ErrorBoundaryFallbackProps) => ComponentChildren
  children?: ComponentChildren
}

interface BoundaryRecord {
  name: string
  message: string
}

const recordError = ({ name, message }: BoundaryRecord) => Object.assign(new Error(message), { name })

/** Gives its boundary an id and the app; on the client a boundary that failed in the server HTML hydrates the fallback with the server's error. */
function BoundaryChildren({ boundary, children }: { boundary: ErrorBoundary; children?: ComponentChildren }) {
  const key = `$boundary:${useId()}`
  const app = useContext(AppContextContext)
  boundary.key = key
  boundary.app = app
  const seeded = isServer ? undefined : app?.state?.get<BoundaryRecord>(key)
  useLayoutEffect(() => {
    if (!seeded) return
    app!.state.set(key, undefined)
    boundary.setState({ failed: true, error: recordError(seeded) })
  }, [])
  return seeded ? boundary.props.fallback({ error: recordError(seeded), reset: boundary.reset }) : children
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }
  key: string | undefined
  app: AppContext | null = null

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  reset = () => this.setState({ failed: false, error: undefined })

  render() {
    if (!this.state.failed) return createElement(BoundaryChildren, { boundary: this, children: this.props.children })
    if (isServer && this.app) {
      const error = (this.state.error = publicError(this.app, this.state.error))
      if (this.key && error instanceof Error)
        this.app.state?.set(this.key, { name: error.name, message: error.message })
    }
    return this.props.fallback({ error: this.state.error, reset: this.reset })
  }
}

export interface ClientFallbackProps {
  fallback?: ComponentChildren
  keepFallback?: boolean
  onSsrError?: (error: unknown) => unknown
  children?: ComponentChildren
}

/** Gives its boundary an id and the app; on the client a boundary the server rendered as its fallback hydrates it, then renders the children fresh. */
function FallbackChildren({ boundary, children }: { boundary: ClientFallback; children?: ComponentChildren }) {
  const id = useId()
  boundary.id = id
  boundary.app = useContext(AppContextContext)
  const [rendered] = useLocalState(() => !isServer && clientFallbackIds.has(id))
  const [fresh, setFresh] = useLocalState(false)
  useLayoutEffect(() => {
    if (!rendered) return
    clientFallbackIds.delete(id)
    setFresh(true)
  }, [])
  if (rendered && !fresh) return boundary.props.fallback ?? null
  return rendered && boundary.props.keepFallback
    ? createElement(Suspense, { fallback: boundary.props.fallback ?? null }, children)
    : children
}

/** A throw in `children` during SSR renders `fallback` in the HTML; the browser renders `children` again from scratch. */
export class ClientFallback extends Component<ClientFallbackProps, { failed: boolean; error: unknown }> {
  state = { failed: false, error: undefined as unknown }
  id: string | undefined
  app: AppContext | null = null

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  render() {
    if (!this.state.failed) return createElement(FallbackChildren, { boundary: this, children: this.props.children })
    if (isServer && this.app && this.id) clientFallback(this.app, this.id, this.state.error, this.props.onSsrError)
    return this.props.fallback ?? null
  }
}
