import { attempt, type MaybePromise } from "../shared/ready.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2426, HAMUR_E2409 } from "../shared/diagnostics/texts/server.ts"
import { createError, isHamurError } from "../app/error.ts"
import { formToObject } from "../app/form.ts"
import { toRecord } from "../shared/entries.ts"
import { inputOf, eventInternals, type HamurEvent } from "./event.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"

export interface BodyOptions {
  /** Bytes; above it the request fails with 413. Defaults to `server.maxBodySize` (1 MiB). */
  maxBodySize?: number
}

export const tooLarge = () => createError({ status: 413, message: "Request body is too large" })

/** True when the request's `content-length` is above `limit`: the one check of a declared size, before a byte is read. */
export function declaresMore(event: HamurEvent, limit: number): boolean {
  return declaredAbove(inputOf(event).headers.get("content-length"), limit)
}

export const declaredAbove = (length: string | null, limit: number): boolean =>
  length !== null && Number(length) > limit

/** `limit` becomes the body limit of every later read through the event; a `content-length` above it fails at once with 413. */
export function assertBodySize(event: HamurEvent, limit: number): void {
  if (!Number.isInteger(limit) || limit < 1) throw new DiagnosticError(HAMUR_E2426, { got: limit })
  eventInternals(event).maxBodySize = limit
  if (declaresMore(event, limit)) throw tooLarge()
}

const incomplete = new WeakSet<object>()

/** A request body that ended before its declared length: the client left mid-upload. */
export function isIncompleteBody(error: unknown): boolean {
  return typeof error === "object" && error !== null && incomplete.has(error)
}

function notCompleted(cause: unknown): never {
  if (isHamurError(cause)) throw cause
  const error = createError({ status: 400, message: "Request body was not completed", cause })
  incomplete.add(error)
  throw error
}

export const untilComplete = <T>(read: Promise<T>): Promise<T> => read.catch(notCompleted)

/**
 * The request body as Hamur reads or forwards it. Past `limit` bytes it errors with 413, and at the request's
 * deadline with the 504; either way the source is cancelled, so nothing keeps consuming the upload.
 */
export function requestBody(event: HamurEvent, limit = Infinity): ReadableStream<Uint8Array> | null {
  const source = event.request.body
  const { deadline } = eventInternals(event)
  if (!source || (limit === Infinity && !deadline)) return source
  const reader = source.getReader()
  let total = 0
  let stopped = false
  let stop: (error: unknown) => void = () => {}
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stop = (error) => {
        if (stopped) return
        stopped = true
        controller.error(error)
        void reader.cancel(error).catch(() => {})
      }
      void deadline?.expired.catch(stop)
    },
    async pull(controller) {
      const { done, value } = await reader.read()
      if (stopped) return
      if (done) {
        stopped = true
        return controller.close()
      }
      total += value.byteLength
      if (total > limit) return stop(tooLarge())
      controller.enqueue(value)
    },
    cancel(reason) {
      stopped = true
      return reader.cancel(reason)
    },
  })
}

export const alreadyRead = () => new TypeError("the request body was already read")

/**
 * The request body as it arrives, never buffered, errored with 413 past `maxBodySize` and with the incomplete-body
 * 400 when the client leaves; cancelling it cancels the request body. The body can be read once.
 */
export function readBodyStream(event: HamurEvent, options: BodyOptions = {}): ReadableStream<Uint8Array<ArrayBuffer>> {
  const state = eventInternals(event)
  if (state.rawBody || state.bodyUse) throw alreadyRead()
  state.bodyUse = "stream"
  const limit = options.maxBodySize ?? state.maxBodySize
  if (declaresMore(event, limit)) {
    void event.request.body?.cancel().catch(() => {})
    return new ReadableStream<Uint8Array<ArrayBuffer>>({ start: (controller) => controller.error(tooLarge()) })
  }
  const source = requestBody(event, limit)
  if (!source) return new ReadableStream<Uint8Array<ArrayBuffer>>({ start: (controller) => controller.close() })
  const reader = source.getReader()
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      try {
        const { done, value } = await untilComplete(reader.read())
        if (done) controller.close()
        else controller.enqueue(value as Uint8Array<ArrayBuffer>)
      } catch (error) {
        controller.error(error)
      }
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

function collect(event: HamurEvent, limit: number, length: string | null): Promise<Uint8Array | undefined> {
  const { request } = event
  // HTTP framing ends the body at its declared length; reading it whole skips a JS stream, which costs more than a small request.
  // Under a deadline the stream is read instead, so the deadline can cancel it.
  if (
    length !== null &&
    /^\d+$/.test(length) &&
    !request.headers.has("transfer-encoding") &&
    !eventInternals(event).deadline
  )
    return request.arrayBuffer().then((buffer) => {
      if (buffer.byteLength > limit) throw tooLarge()
      return buffer.byteLength === 0 ? undefined : new Uint8Array(buffer)
    }, notCompleted)
  return collectStream(event, limit)
}

async function collectStream(event: HamurEvent, limit: number): Promise<Uint8Array | undefined> {
  const body = requestBody(event, limit)
  if (!body) return undefined
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await untilComplete(reader.read())
    if (done) break
    total += value.byteLength
    chunks.push(value)
  }
  if (total === 0) return undefined
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/** The body bytes, `undefined` when empty; read once per event, so later reads of any kind reuse them. */
export async function readBodyBytes(event: HamurEvent, options: BodyOptions = {}): Promise<Uint8Array | undefined> {
  return await bodyBytes(event, options.maxBodySize)
}

/** `readBodyBytes` without a promise of its own: what it refuses before it reads, it throws at once. */
export function bodyBytes(
  event: HamurEvent,
  maxBodySize?: number,
  sentLength?: string | null,
): Promise<Uint8Array | undefined> {
  const state = eventInternals(event)
  const limit = maxBodySize ?? state.maxBodySize
  if (state.rawBody)
    return state.rawBody.then((raw) => {
      if (raw && raw.byteLength > limit) throw tooLarge()
      return raw
    })
  if (state.bodyUse) throw alreadyRead()
  const length = sentLength === undefined ? inputOf(event).headers.get("content-length") : sentLength
  // refused before reading, so a later call with a larger limit can still read the body
  if (declaredAbove(length, limit)) throw tooLarge()
  return (state.rawBody = collect(event, limit, length))
}

function mediaType(event: HamurEvent): string {
  return (inputOf(event).headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()
}

const isForm = (type: string) => type === "multipart/form-data" || type === "application/x-www-form-urlencoded"

async function parseForm(event: HamurEvent, raw: Uint8Array | undefined): Promise<FormData> {
  const type = inputOf(event).headers.get("content-type")!
  try {
    return await new Response(raw as BodyInit | undefined, { headers: { "content-type": type } }).formData()
  } catch (cause) {
    throw createError({ status: 400, message: "Invalid form data", cause })
  }
}

/** The body as `FormData` for `multipart/form-data` and `x-www-form-urlencoded`; other types fail with 415. */
export async function readFormData(event: HamurEvent, options: BodyOptions = {}): Promise<FormData> {
  if (!isForm(mediaType(event)))
    throw createError({ status: 415, message: "Expected multipart/form-data or application/x-www-form-urlencoded" })
  return parseForm(event, await readBodyBytes(event, options))
}

/**
 * JSON → value, forms → object (files as `File`, repeated names as arrays), anything else → string;
 * empty → `undefined`; 400 on bad JSON; 413 above the limit.
 */
export async function readBody<T = unknown>(event: HamurEvent, options: BodyOptions = {}): Promise<T | undefined> {
  const raw = await readBodyBytes(event, options)
  if (!raw) return undefined
  const type = mediaType(event)
  if (isForm(type)) return toRecord(await parseForm(event, raw)) as T
  const text = new TextDecoder().decode(raw)
  if (type === "application/json" || type.endsWith("+json")) {
    try {
      return JSON.parse(text) as T
    } catch (cause) {
      throw createError({ status: 400, message: "Invalid JSON body", cause })
    }
  }
  return text as T
}

/** A Standard Schema, or a function that returns the value, `true`/`undefined` (keep the value read), `false` or throws. */
export type Validate = StandardSchemaV1 | ((value: unknown) => unknown)

/** A check that only says yes or no: `false` is a 400, `true` and `undefined` keep the value read. */
export type ValueCheck = (value: unknown) => boolean | undefined | void | Promise<boolean | undefined | void>

const isDev = (import.meta as { dev?: boolean }).dev === true

/** A `HamurError` answers as it is, `TypeError` and `RangeError` keep their message, anything else is masked outside dev and logged. */
function fails(cause: unknown, event: HamurEvent | undefined): Error {
  if (isHamurError(cause)) return cause
  const message = cause instanceof Error ? cause.message : String(cause)
  if (cause instanceof Error && (cause.constructor === TypeError || cause.constructor === RangeError))
    return createError({ status: 400, message, cause })
  if (isDev) return createError({ status: 400, message, cause })
  event?.log.child({ name: "hamur" }).warn(cause, "A validator threw; answered 400 Validation failed")
  return createError({ status: 400, message: "Validation failed", cause })
}

export async function validated(value: unknown, validate: Validate, event?: HamurEvent): Promise<unknown> {
  return validateValue(value, validate, event)
}

export function validateValue(value: unknown, validate: Validate, event?: HamurEvent): MaybePromise<unknown> {
  const failed = (cause: unknown): never => {
    throw fails(cause, event)
  }
  if (typeof validate === "function") {
    return attempt(
      () => validate(value),
      (result) => {
        if (result === false) throw createError({ status: 400, message: "Validation failed" })
        return result === true || result === undefined ? value : result
      },
      failed,
    )
  }
  const standard = (validate as StandardSchemaV1 | undefined)?.["~standard"]
  if (!standard || typeof standard.validate !== "function")
    throw new DiagnosticError(HAMUR_E2409, { subject: "validate", or: " or a function" })
  return attempt(
    () => standard.validate(value),
    (result) => {
      if (result.issues)
        throw createError({ status: 400, message: "Validation failed", data: { issues: result.issues } })
      return result.value
    },
    failed,
  )
}

/** `validate` is a Standard Schema or a function; a function's throw becomes a 400 with its message, `false` a 400, `true` or `undefined` the value read. */
export function readValidatedBody<T>(
  event: HamurEvent,
  validate: StandardSchemaV1<unknown, T>,
  options?: BodyOptions,
): Promise<T>
export function readValidatedBody(event: HamurEvent, validate: ValueCheck, options?: BodyOptions): Promise<unknown>
export function readValidatedBody<T>(
  event: HamurEvent,
  validate: (value: unknown) => T | Promise<T>,
  options?: BodyOptions,
): Promise<T>
export async function readValidatedBody(
  event: HamurEvent,
  validate: Validate,
  options: BodyOptions = {},
): Promise<unknown> {
  return validated(await readBody(event, options), validate, event)
}

/** The form decoded by `formToObject` (`a.b`, `a[0]`, repeated names, `n:` and `b:`), then validated as `readValidatedBody` does. */
export async function readValidatedForm<T>(
  event: HamurEvent,
  schema: StandardSchemaV1<unknown, T>,
  options: BodyOptions = {},
): Promise<T> {
  return validated(formToObject(await readFormData(event, options)), schema, event) as Promise<T>
}
