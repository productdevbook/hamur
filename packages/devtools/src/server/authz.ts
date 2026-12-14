import { explainAs, watchDecisions, type AuthzDecisionRecord } from "hamur/server/internal"
import type { HamurEvent } from "hamur/server"
import { answer, answerUnknown, failure, literal, postDevtoolsEvent, readBody, wrongMethod } from "./storage.ts"

export type { AuthzDecisionRecord }

/** A check with its place in the order this process made them. */
export type DecisionRow = AuthzDecisionRecord & { seq: number }

/** The checks the dev server keeps. */
export const DECISIONS_MAX = 200
/** How long the checks of one burst wait before they go to the panel in one push. */
export const PUSH_DELAY_MS = 100

/** The newest `size` checks and the push of what is new, at most once per `delay` ms. */
export function createDecisionFeed(
  post: (decisions: DecisionRow[]) => void,
  size = DECISIONS_MAX,
  delay = PUSH_DELAY_MS,
) {
  const kept: DecisionRow[] = []
  let fresh: DecisionRow[] = []
  let count = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    if (!fresh.length) return
    const batch = fresh
    fresh = []
    post(batch)
  }
  return {
    add(record: AuthzDecisionRecord) {
      const row = { ...record, seq: ++count }
      kept.push(row)
      if (kept.length > size) kept.shift()
      fresh.push(row)
      timer ??= setTimeout(flush, delay)
    },
    /** Newest first. */
    list: (): DecisionRow[] => [...kept].reverse(),
    flush,
  }
}

const feed = createDecisionFeed((decisions) => postDevtoolsEvent("devtools:authz", { decisions }))
let stop: (() => void) | undefined

/** Records every check of this process from now on; stopped by `unwatchDecisions`. */
export function watchAuthz(): void {
  stop ??= watchDecisions(feed.add)
}

export function unwatchDecisions(): void {
  stop?.()
  stop = undefined
  feed.flush()
}

/** `GET api/authz/decisions`: the last 200 checks of this process, newest first. */
export function answerDecisions(request: Request, list = feed.list): Response {
  if (!literal(request, "authz/decisions")) return answerUnknown(request)
  if (request.method !== "GET") return wrongMethod("authz/decisions", "GET")
  return answer({ decisions: list() })
}

const NAME = String.raw`[A-Za-z_][A-Za-z0-9_]*`
const UID = new RegExp(String.raw`^(${NAME}(?:::${NAME})*)::("(?:[^"\\]|\\.)*")$`)

/** An entity written as `User::"7"`, or the sentence that says what it must be. */
export function parseUid(part: "principal" | "resource", value: unknown): { type: string; id: string } | string {
  const found = typeof value === "string" ? UID.exec(value.trim()) : null
  if (found)
    try {
      const id: unknown = JSON.parse(found[2]!)
      if (typeof id === "string") return { type: found[1]!, id }
    } catch {}
  return `The ${part} must be an entity such as User::"7" (got ${JSON.stringify(value) ?? "undefined"})`
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** `POST api/authz/explain` with `{ principal, action, resource, context? }`: the `explain` for that request. */
export async function answerExplain(
  request: Request,
  event: HamurEvent,
  explain: typeof explainAs = explainAs,
): Promise<Response> {
  if (!literal(request, "authz/explain")) return answerUnknown(request)
  if (request.method !== "POST") return wrongMethod("authz/explain", "POST")
  const body = await readBody(request)
  if (body instanceof Response) return body
  if (!isObject(body)) return failure("The body must be a JSON object { principal, action, resource, context? }", 400)
  const principal = parseUid("principal", body.principal)
  if (typeof principal === "string") return failure(principal, 400)
  const { action } = body
  if (typeof action !== "string" || action === "") return failure("The action must be a non-empty string", 400)
  const resource = parseUid("resource", body.resource)
  if (typeof resource === "string") return failure(resource, 400)
  if (body.context !== undefined && body.context !== null && !isObject(body.context))
    return failure("The context must be a JSON object", 400)
  const context = isObject(body.context) ? body.context : undefined
  try {
    return answer(await explain(event, principal, action, resource, context))
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : String(error),
      error instanceof TypeError || (error as { text?: unknown }).text?.toString().endsWith(" is not a Cedar value")
        ? 400
        : 500,
    )
  }
}
