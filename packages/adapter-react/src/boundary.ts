import { createContext } from "react"
import { createError } from "hamur/app"
import type { RenderEntry } from "hamur/adapter"

export interface BoundaryRegistry {
  /** Ids of the server boundaries whose children are being rendered, innermost last. */
  stack: string[]
  failed: Map<string, unknown>
  /** What each failed boundary's children threw, before the app masked it. */
  thrown: Map<string, unknown>
  /** `ClientFallback` boundaries rendered for this request, by id, with their `onSsrError`. */
  fallbacks: Map<string, ((error: unknown) => unknown) | undefined>
  /** Ids of every server boundary rendered for this request. */
  ids: Set<string>
  /** Ids of the route boundaries that are showing their fallback, and of the boundary entries: an error below them reaches no boundary above. */
  guarded: Set<string>
  /** The entry of each route boundary rendered for this request, by id. */
  entries: Map<string, RenderEntry>
}

/** What the server streams for a boundary that failed after the shell: the client shows its fallback with this error. */
export interface BoundaryState {
  name: string
  message: string
  status?: number
  statusText?: string
  data?: unknown
  fatal?: true
}

export const BoundaryRegistryContext = createContext<BoundaryRegistry | null>(null)

/** The id of the innermost server boundary, provided around its children. */
export const BoundaryIdContext = createContext<string | null>(null)

export function createRegistry(): BoundaryRegistry {
  return {
    stack: [],
    failed: new Map(),
    thrown: new Map(),
    fallbacks: new Map(),
    ids: new Set(),
    guarded: new Set(),
    entries: new Map(),
  }
}

/**
 * The boundary a render error belongs to: the innermost one still open, else the one around the task React retried
 * (a child that suspended and failed later). React's server renderer restores a retried task's context before it
 * renders it and keeps each context's current value on the context object, where `onError` can read it.
 */
export function owner(registry: BoundaryRegistry): string | undefined {
  return registry.stack.pop() ?? retriedOwner(registry)
}

/** An internal React field: anything but the id of a boundary of this request leaves the error to the client, as before. */
function retriedOwner(registry: BoundaryRegistry): string | undefined {
  let value: unknown
  try {
    value = Reflect.get(BoundaryIdContext, "_currentValue")
  } catch {
    return undefined
  }
  return typeof value === "string" && registry.ids.has(value) ? value : undefined
}

/** With no boundary found the error is left to the caller, unmasked. */
export function capture(registry: BoundaryRegistry, error: unknown, mask: (error: unknown) => unknown): void {
  const id = owner(registry)
  if (id === undefined || registry.guarded.has(id)) return
  registry.failed.set(id, mask(error))
  registry.thrown.set(id, error)
}

export function leave(registry: BoundaryRegistry, id: string): void {
  const index = registry.stack.lastIndexOf(id)
  if (index !== -1) registry.stack.length = index
}

export function boundaryState(error: unknown): BoundaryState {
  if (!(error instanceof Error)) return { name: "Error", message: String(error) }
  const { status, statusText, data, fatal } = error as Error & {
    status?: unknown
    statusText?: unknown
    data?: unknown
    fatal?: unknown
  }
  const state: BoundaryState = { name: error.name, message: error.message }
  if (typeof status === "number") state.status = status
  if (typeof statusText === "string") state.statusText = statusText
  if (data !== undefined) state.data = data
  if (fatal === true) state.fatal = true
  return state
}

export const BOUNDARY_ATTRIBUTE = "data-hamur-boundary"

/** The digest React streams for a Suspense boundary that failed inside the server boundary `id`. */
export const boundaryDigest = (id: string) => `hamur-boundary:${id}`

/** What an `Await` given a held value throws while the build renders a shell, so React writes its fallback for the client to render. */
export const HELD = new Error("The value is held for the shell")

/** The digest of a boundary that showed a held value's fallback: the client renders it, and that is no error. */
export const HELD_DIGEST = "hamur-held"

/** Client: the states the server streamed, by boundary id, until the boundary that hydrates with that id takes them. */
export const streamedStates = new Map<string, BoundaryState>()

/** Marks the states of the boundaries whose fallback is in the server HTML. */
export const FAILED_BOUNDARY_ATTRIBUTE = "data-hamur-boundary-failed"

/** Client: the states of the boundaries that failed in the server HTML, by id: they hydrate their fallback, not their children. */
export const failedStates = new Map<string, BoundaryState>()

/** The error a streamed state stands for: a `HamurError` when it had a status, so the client's boundary sees the status the server masked it to. */
export const stateError = ({ name, message, status, statusText, data, fatal }: BoundaryState): Error =>
  status === undefined
    ? Object.assign(new Error(message), { name })
    : createError({
        status,
        message,
        ...(statusText ? { statusText } : {}),
        ...(data !== undefined ? { data } : {}),
        ...(fatal ? { fatal } : {}),
      })

/** Client: digests of the boundaries that showed a streamed state, whose React recoverable error is already handled. */
export const shownDigests = new Set<string>()

/** Client: the ids of the `ClientFallback` boundaries whose children the server could not render; they render them fresh once. */
export const clientFallbackIds = new Set<string>()
