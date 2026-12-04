import type { HamurEvent } from "./event.ts"

export type ErrorPhase =
  | "request"
  | "middleware"
  | "route"
  | "loader"
  | "function"
  | "render"
  | "error-page"
  | "stream"
  | "websocket"
  | "graphql"
  | "cache"
  | "background"
  | "after"
  | "hook"
  | "user"

/** The third argument of the server `error` hook. */
export interface ErrorContext {
  phase: ErrorPhase
  /** The matched server route pattern or page route path. */
  route?: string
  requestId: string
  traceId?: string
  spanId?: string
  /** What the client got (or would get) under the masking rules. */
  masked: { status: number; message: string }
  /** `false`: no answer carries this error (`waitUntil`, a stream, a hook, a socket). */
  handled: boolean
  /** The tags `captureError` was given. */
  tags?: Record<string, string>
}

export interface ErrorReportOptions {
  /** Default `true`. */
  handled?: boolean
  /** The answer the client got, when it is not the one this error would give. */
  masked?: ErrorContext["masked"]
  tags?: Record<string, string>
}

/** What the handler shares with its events to report an error: logs it once, then runs the `error` hooks. */
export type ErrorReporter = (
  error: unknown,
  event: HamurEvent,
  phase: ErrorPhase,
  options?: ErrorReportOptions,
) => Promise<void>
