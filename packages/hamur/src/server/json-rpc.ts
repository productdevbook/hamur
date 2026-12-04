import { isActionFailure, issuePath } from "../app/action.ts"
import { createError, isHamurError, statusText } from "../app/error.ts"
import type { Handler } from "../app/server-function.ts"
import { checkJsonValue } from "../runtime/function-route.ts"
import { readBodyBytes } from "./body.ts"
import { withEvent } from "./context.ts"
import { eventInternals, reportError, type HamurEvent } from "./event.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { clearMemo } from "./memo.ts"
import { renewSessions } from "./session.ts"
import { taintCheck } from "./taint.ts"
import { peerEvent, peerSignal, type WebSocketHooks, type WebSocketOptions, type WebSocketPeer } from "./websocket.ts"

/** The `jsonRpc` key of `defineHandler`. */
export interface JsonRpcOptions {
  /** Each a handler made with `defineHandler`, without `route`, `raw`, `websocket`, `batch` or `jsonRpc`; a call's `params` is its input. */
  methods: Record<string, Handler<any, any>>
  /** The most requests one batch may hold; default 50. */
  maxBatchSize?: number
}

export const MAX_BATCH_SIZE = 50

export const PARSE_ERROR = -32700
export const INVALID_REQUEST = -32600
export const METHOD_NOT_FOUND = -32601
export const INVALID_PARAMS = -32602
export const INTERNAL_ERROR = -32603
const SERVER_ERROR = -32000

const isDev = (import.meta as { dev?: boolean }).dev === true
const JSON_TYPE = "application/json"

export type JsonRpcId = string | number | null

export interface JsonRpcError {
  code: number
  message: string
  data?: unknown
}

export type JsonRpcOutcome = { result: unknown } | { error: JsonRpcError }

/** One answer of JSON-RPC 2.0. */
export type JsonRpcAnswer = { jsonrpc: "2.0"; id: JsonRpcId } & JsonRpcOutcome

/** Runs one method in process; it resolves to the outcome and never rejects. */
export type JsonRpcCall = (fn: Handler<unknown, unknown>, params: unknown, event: HamurEvent) => Promise<JsonRpcOutcome>

export interface JsonRpcEndpoint {
  /** The answer to one request or batch, already parsed; `undefined` when every request was a notification. */
  answer(body: unknown, event: HamurEvent): Promise<JsonRpcAnswer | JsonRpcAnswer[] | undefined>
  /** The same for the text of a body or frame; text that is not JSON answers `-32700`. */
  answerText(text: string, event: HamurEvent): Promise<JsonRpcAnswer | JsonRpcAnswer[] | undefined>
}

/** One JSON-RPC 2.0 message as read: a request, a notification, a response, or neither (`id` when it carried a valid one). */
export type JsonRpcMessage =
  | { kind: "request"; id: JsonRpcId; method: string; params?: object }
  | { kind: "notification"; method: string; params?: object }
  | { kind: "response"; id: JsonRpcId }
  | { kind: "invalid"; id?: JsonRpcId }

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const failure = (id: JsonRpcId, code: number, message: string): JsonRpcAnswer => ({
  jsonrpc: "2.0",
  error: { code, message },
  id,
})
const isId = (value: unknown): value is JsonRpcId =>
  value === null || typeof value === "string" || typeof value === "number"
const isParams = (value: unknown): value is object => typeof value === "object" && value !== null

/** The kind of one parsed message, the validation both JSON-RPC routes and MCP endpoints use. */
export function readJsonRpcMessage(value: unknown): JsonRpcMessage {
  if (!isParams(value) || Array.isArray(value)) return { kind: "invalid" }
  const { jsonrpc, method, params, id } = value as Record<string, unknown>
  const notification = !Object.hasOwn(value, "id")
  const known = !notification && isId(id) ? { id } : {}
  if (
    jsonrpc === "2.0" &&
    method === undefined &&
    !notification &&
    isId(id) &&
    Object.hasOwn(value, "result") !== Object.hasOwn(value, "error")
  )
    return { kind: "response", id }
  if (
    jsonrpc !== "2.0" ||
    typeof method !== "string" ||
    (!notification && !isId(id)) ||
    (Object.hasOwn(value, "params") && !isParams(params))
  )
    return { kind: "invalid", ...known }
  const given = Object.hasOwn(value, "params") ? { params: params as object } : {}
  return notification
    ? { kind: "notification", method, ...given }
    : { kind: "request", id: id as JsonRpcId, method, ...given }
}

/** What a method's throw answers; `invalidParams` when its `input` refused `params`, `shown` the masked error when the app made one. */
export function methodError(raw: unknown, shown: unknown, invalidParams: boolean): JsonRpcError {
  if (invalidParams && isHamurError(raw)) {
    const issues = (raw.data as { issues?: readonly StandardSchemaV1.Issue[] } | undefined)?.issues
    return {
      code: INVALID_PARAMS,
      message: "Invalid params",
      data: {
        issues: issues
          ? issues.map(({ path, message }) => ({ path: issuePath(path), message }))
          : [{ path: [], message: raw.message }],
      },
    }
  }
  if (isActionFailure(raw))
    return { code: SERVER_ERROR, message: statusText(raw.status), data: { status: raw.status, data: raw.data } }
  if (isHamurError(raw)) {
    const error = isHamurError(shown) ? shown : raw
    return { code: SERVER_ERROR, message: error.message, data: { status: error.status, data: error.data } }
  }
  return { code: INTERNAL_ERROR, message: isDev ? errorMessage(raw) : "Internal error" }
}

/** JSON-RPC 2.0 over `methods`; the calls of a batch run together and answer in request order, notifications left out. */
export function jsonRpcEndpoint(
  methods: ReadonlyMap<string, Handler<unknown, unknown>>,
  maxBatchSize: number,
  call: JsonRpcCall,
): JsonRpcEndpoint {
  const checked = async (answer: JsonRpcAnswer, label: string, event: HamurEvent): Promise<JsonRpcAnswer> => {
    try {
      if ("result" in answer) checkJsonValue(answer.result, "result", label, taintCheck(event, isDev))
      else if (answer.error.data !== undefined)
        checkJsonValue(answer.error.data, "error.data", label, taintCheck(event, isDev))
      return answer
    } catch (error) {
      await reportError(event, error, "function")
      return failure(answer.id, INTERNAL_ERROR, isDev ? errorMessage(error) : "Internal error")
    }
  }
  const one = async (request: unknown, event: HamurEvent): Promise<JsonRpcAnswer | undefined> => {
    const message = readJsonRpcMessage(request)
    if (message.kind === "invalid" || message.kind === "response")
      return failure(message.id ?? null, INVALID_REQUEST, "Invalid Request")
    const { method, params } = message
    const fn = methods.get(method)
    const outcome: JsonRpcOutcome = fn
      ? await call(fn, params, event)
      : { error: { code: METHOD_NOT_FOUND, message: "Method not found" } }
    if (message.kind === "notification") return undefined
    const answer: JsonRpcAnswer = { jsonrpc: "2.0", ...outcome, id: message.id }
    if ("result" in answer && answer.result === undefined) answer.result = null
    return checked(answer, fn?.label ?? `jsonRpc method ${JSON.stringify(method)}`, event)
  }
  const answer = async (body: unknown, event: HamurEvent): Promise<JsonRpcAnswer | JsonRpcAnswer[] | undefined> => {
    if (!Array.isArray(body)) return one(body, event)
    if (body.length === 0 || body.length > maxBatchSize) return failure(null, INVALID_REQUEST, "Invalid Request")
    const answers = (await Promise.all(body.map((request) => one(request, event)))).filter(
      (entry) => entry !== undefined,
    )
    return answers.length ? answers : undefined
  }
  return {
    answer,
    answerText(text, event) {
      let body: unknown
      try {
        body = JSON.parse(text)
      } catch {
        return Promise.resolve(failure(null, PARSE_ERROR, "Parse error"))
      }
      return answer(body, event)
    },
  }
}

/** The body under the request's limit as UTF-8; bytes that are not UTF-8 give `""`, which no JSON parser takes. */
export async function readBodyText(event: HamurEvent): Promise<string> {
  const bytes = await readBodyBytes(event)
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes ?? new Uint8Array())
  } catch {
    return ""
  }
}

/** The `POST` of a JSON-RPC route: 415 for another content type, the body limit of the request, `200` with the answer or `204` when nothing is answered; the event's headers are added by the route's answer. */
export async function answerJsonRpc(event: HamurEvent, endpoint: JsonRpcEndpoint): Promise<Response> {
  const { request } = event
  if (request.method !== "POST") {
    event.response.headers.set("allow", "POST")
    throw createError({ status: 405 })
  }
  if ((request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase() !== JSON_TYPE) {
    event.response.headers.set("accept-post", JSON_TYPE)
    throw createError({ status: 415 })
  }
  const answer = await endpoint.answerText(await readBodyText(event), event)
  if (answer === undefined) return new Response(null, { status: 204 })
  return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": JSON_TYPE } })
}

/**
 * `hooks` with a `message` that answers each text frame on the same peer; a binary frame answers `-32600`. With
 * `schema` the frame arrives parsed and the answer is sent as a value. Each frame is one request to its methods: it runs
 * in the request context of the upgrade event, whose memo is cleared before and after it and whose sessions are read again.
 */
export function jsonRpcSocket(
  hooks: WebSocketHooks & WebSocketOptions,
  endpoint: JsonRpcEndpoint,
): WebSocketHooks & WebSocketOptions {
  const json = hooks.schema !== undefined
  return {
    ...hooks,
    async message(peer: WebSocketPeer, message: unknown) {
      const event = peerEvent(peer)!
      eventInternals(event).socketSignal ??= peerSignal(peer)
      clearMemo(event)
      await renewSessions(event)
      try {
        const answer = await withEvent(event, () =>
          json
            ? endpoint.answer(message, event)
            : typeof message === "string"
              ? endpoint.answerText(message, event)
              : Promise.resolve(failure(null, INVALID_REQUEST, "Invalid Request")),
        )
        if (answer !== undefined)
          (peer as unknown as WebSocketPeer<unknown>).send(json ? answer : JSON.stringify(answer))
      } finally {
        clearMemo(event)
      }
    },
  }
}
