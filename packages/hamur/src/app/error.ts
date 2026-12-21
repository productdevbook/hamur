import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { warnOnce } from "../shared/deprecate.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"
import type { Serialized } from "./serialized.ts"
import type { Handler } from "./server-function.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3023 } from "../shared/diagnostics/client/HAMUR_E3023.ts"
import { HAMUR_W3017 } from "../shared/diagnostics/client/HAMUR_W3017.ts"

export interface ErrorPageProps {
  status: number
  statusText?: string
  message: string
  data?: unknown
  /** The page route the URL of the error matches (its leaf, also when a layout or middleware threw); absent when none does. */
  route?: string
  /** The path that failed, below `app.baseURL` and without it. */
  url: string
  /** Only in dev. */
  stack?: string
  /** The diagnostic code of an error the app's code or config caused. */
  code?: string
}

export interface ClearErrorOptions {
  redirect?: string
}

/** The client's error state: `get`/`subscribe` for `useError()`, `show` and `clear`. */
export interface ErrorStore {
  get(): ErrorPageProps | undefined
  subscribe(listener: () => void): () => void
  show(error: unknown): void
  clear(options?: ClearErrorOptions): Promise<void>
}

export interface CreateErrorOptions<D = unknown> {
  status?: number
  statusText?: string
  message?: string
  data?: D
  fatal?: boolean
  cause?: unknown
  /** Removed: write `status`. */
  statusCode?: never
  /** Removed: write `statusText`. */
  statusMessage?: never
}

const BRAND = Symbol.for("hamur.error")
const CODE = /^HAMUR_[EW]\d{4}$/

const STATUS_TEXT: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  408: "Request Timeout",
  409: "Conflict",
  410: "Gone",
  415: "Unsupported Media Type",
  418: "I'm a teapot",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
}

/** The HTTP/1.1 reason phrase of a status in the table above, else `""`. */
export function reasonPhrase(status: number): string {
  return STATUS_TEXT[status] ?? ""
}

/** A `FetchError`'s message as the route answered it: the `message` or `statusMessage` of its error body, else the status text; never the method or URL. */
export function answeredMessage(status: number, body: unknown): string {
  const { message, statusMessage } = (typeof body === "object" && body !== null ? body : {}) as {
    message?: unknown
    statusMessage?: unknown
  }
  return typeof message === "string" && message
    ? message
    : typeof statusMessage === "string" && statusMessage
      ? statusMessage
      : statusText(status)
}

/** An error answer's `message` and `data`: a body as `errorJson` writes it (`{ status, message, data? }`) gives its own `data`; any other body is the `data`. */
export function answeredError(status: number, body: unknown): { message: string; data: unknown } {
  const { status: own, message } = (typeof body === "object" && body !== null ? body : {}) as {
    status?: unknown
    message?: unknown
  }
  return {
    message: answeredMessage(status, body),
    data: typeof own === "number" && typeof message === "string" ? (body as { data?: unknown }).data : body,
  }
}

export function statusText(status: number): string {
  return STATUS_TEXT[status] ?? (status >= 500 ? "Internal Server Error" : "Error")
}

function errorStatus(status: unknown): number {
  return typeof status === "number" && Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500
}

/** The 400 to 599 `status`, else `statusCode`, of a thrown value that is not a `HamurError`; `undefined` for any other value. */
export function foreignStatus(value: unknown): number | undefined {
  if (typeof value !== "object" || value === null || isHamurError(value)) return undefined
  const { status, statusCode } = value as { status?: unknown; statusCode?: unknown }
  const found = typeof status === "number" ? status : statusCode
  return typeof found === "number" && errorStatus(found) === found ? found : undefined
}

/** A same-origin `FetchError`: what another route of the app answered. */
export function isLocalFetchError(value: unknown): boolean {
  if (!(value instanceof Error) || value.name !== "FetchError") return false
  const { url } = value as { url?: unknown }
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//")
}

const foreign = new WeakSet<HamurError>()

/** Marks an error whose status is another library's or server's: a component may read it, no answer takes it. */
export function markForeign(error: HamurError): HamurError {
  if (error.status !== 500) foreign.add(error)
  return error
}

/** The error an answer or an error page shows for `error`, made from `thrown`: a 500 in place of a foreign status. */
export function answerError(error: HamurError, thrown: unknown): HamurError {
  if (!foreign.has(error)) return error
  return new HamurError({
    ...(error.message === statusText(error.status) ? {} : { message: error.message }),
    data: error.data,
    fatal: error.fatal,
    cause: thrown,
  })
}

export function toPageError(thrown: unknown): HamurError {
  return answerError(toHamurError(thrown), thrown)
}

export class HamurError<D = unknown> extends Error {
  readonly status: number
  readonly statusText: string
  readonly data: D | undefined
  readonly fatal: boolean
  declare readonly code?: string
  readonly [BRAND] = true

  constructor(options: CreateErrorOptions<D> = {}) {
    const { data, fatal = false, cause, status: given, statusText: text } = options
    if (import.meta.deprecations !== false) {
      if (options.statusCode !== undefined)
        warnOnce(
          "error:statusCode",
          `[hamur] ${diagnostic(HAMUR_W3017, { option: "statusCode", replacement: "status" })}`,
        )
      if (options.statusMessage !== undefined)
        warnOnce(
          "error:statusMessage",
          `[hamur] ${diagnostic(HAMUR_W3017, { option: "statusMessage", replacement: "statusText" })}`,
        )
    }
    if (text !== undefined && /[\r\n]/.test(text)) throw new DiagnosticError(HAMUR_E3023, {})
    const code = errorStatus(given ?? 500)
    const resolved = text ?? statusText(code)
    super(options.message ?? resolved, cause === undefined ? undefined : { cause })
    this.name = "HamurError"
    this.status = code
    this.statusText = resolved
    this.data = data
    this.fatal = fatal
  }

  toJSON(): Omit<ErrorPageProps, "url"> {
    const json: Omit<ErrorPageProps, "url"> = { status: this.status, message: this.message }
    if (this.statusText !== statusText(this.status)) json.statusText = this.statusText
    if (this.data !== undefined) json.data = this.data
    if (this.code !== undefined) json.code = this.code
    return json
  }
}

export function createError<D = unknown>(options: CreateErrorOptions<D> | string = {}): HamurError<D> {
  return new HamurError<D>(typeof options === "string" ? { message: options } : options)
}

/** A `HamurError` with the diagnostic code of an error the app's code or config caused; `hamur/app` does not export it. */
export function codedError(code: DiagnosticCode, options: CreateErrorOptions): HamurError {
  return withCode(new HamurError(options), code)
}

function withCode(error: HamurError, code: unknown): HamurError {
  if (typeof code === "string" && CODE.test(code))
    Object.defineProperty(error, "code", { value: code, enumerable: true })
  return error
}

export function notFound(message?: string): never {
  throw createError(message === undefined ? { status: 404 } : { status: 404, message })
}

export function forbidden(message?: string): never {
  throw createError(message === undefined ? { status: 403 } : { status: 403, message })
}

export function unauthorized(message?: string): never {
  throw createError(message === undefined ? { status: 401 } : { status: 401, message })
}

type DeclaredData<H, S extends number> =
  H extends Handler<any, any, any, any, infer E>
    ? S extends keyof E
      ? E[S] extends StandardSchemaV1
        ? Serialized<StandardSchemaV1.InferOutput<E[S]>>
        : unknown
      : unknown
    : unknown
/** A `HamurError` of status `S` with the `data` the handler's `errors` declares for it, `unknown` for a status it does not declare. */
export type DeclaredError<H, S extends number> = S extends unknown
  ? HamurError<DeclaredData<H, S>> & { readonly status: S }
  : never

export function isHamurError(value: unknown): value is HamurError
export function isHamurError<S extends number>(value: unknown, status: S): value is HamurError & { readonly status: S }
export function isHamurError<S extends number, H extends Handler<any, any, any, any, any>>(
  value: unknown,
  status: S,
  handler: H,
): value is DeclaredError<H, S>
export function isHamurError(value: unknown, status?: number, handler?: unknown): boolean {
  if (!(value instanceof Error) || (value as { [BRAND]?: boolean })[BRAND] !== true) return false
  // `list.find(isHamurError)` passes (value, index, list): the index is not a status
  return status === undefined || Array.isArray(handler) || (value as HamurError).status === status
}

/** Keeps a `HamurError`; an `Error` (also one revived from the payload) keeps its message, `status`, `data` and a `true` `fatal`. */
export function toHamurError(value: unknown): HamurError {
  if (isHamurError(value)) return value
  if (value instanceof Error) {
    const {
      status,
      data,
      fatal,
      url,
      statusText: text,
      code: own,
    } = value as Error & {
      status?: unknown
      data?: unknown
      fatal?: unknown
      url?: unknown
      statusText?: unknown
      code?: unknown
    }
    const code = typeof status === "number" ? status : 500
    const answered =
      value.name === "FetchError" && typeof url === "string"
        ? answeredError(code, data)
        : { message: value.message, data }
    const custom =
      value.name !== "FetchError" && typeof text === "string" && text && !/[\r\n]/.test(text) ? text : undefined
    const error = new HamurError({
      status: code,
      ...(custom ? { statusText: custom } : {}),
      message: answered.message,
      data: answered.data,
      fatal: fatal === true,
      cause: value,
    })
    if (value.name === "HamurError") return withCode(error, own)
    return isLocalFetchError(value) ? error : markForeign(error)
  }
  if (typeof value === "string") return createError(value)
  if (typeof value === "object" && value !== null && typeof (value as ErrorPageProps).status === "number") {
    const props = value as ErrorPageProps
    const text = typeof props.statusText === "string" && !/[\r\n]/.test(props.statusText) ? props.statusText : undefined
    return withCode(
      new HamurError({
        status: props.status,
        ...(text ? { statusText: text } : {}),
        message: props.message,
        data: props.data,
        fatal: (value as { fatal?: unknown }).fatal === true,
      }),
      props.code,
    )
  }
  return createError({ status: 500, cause: value })
}

const DOCUMENT_ERROR = Symbol.for("hamur.documentError")

/** The store of an island error page: the payload's error, which nothing shows or takes away in place. */
export function documentErrorStore(error: ErrorPageProps, clear: ErrorStore["clear"]): ErrorStore {
  return { [DOCUMENT_ERROR]: true, get: () => error, subscribe: () => () => {}, show: () => {}, clear } as ErrorStore
}

/** The error of a `documentErrorStore`, `undefined` for any other store. */
export const documentErrorOf = (store: object | undefined): ErrorPageProps | undefined =>
  store && DOCUMENT_ERROR in store ? (store as unknown as ErrorStore).get() : undefined

let activeStore: ErrorStore | undefined

export function setErrorStore(store: ErrorStore | undefined): void {
  activeStore = store
}

/** Client: renders the error page without changing the URL. Server: throws, so the error page answers. */
export function showError(error: unknown): void {
  if (!activeStore) throw toHamurError(error)
  activeStore.show(error)
}

/** Client: clears the error and navigates to `redirect`, or renders the current URL again. Server: nothing. */
export function clearError(options?: ClearErrorOptions): Promise<void> {
  return activeStore ? activeStore.clear(options) : Promise.resolve()
}
