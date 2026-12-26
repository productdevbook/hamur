import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2409, HAMUR_E2408, HAMUR_E2415, HAMUR_E2416, HAMUR_E2417 } from "../shared/diagnostics/texts/server.ts"
import type { Logger } from "../log/index.ts"
import { useLogger } from "./event.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { backgroundWaitUntil, enqueue, type Task, type TaskContext, type TaskName } from "./task.ts"

/** What `run` of a listener gets beside the payload. */
export interface ListenerContext {
  /** The listener's name: its path below `server/listeners/` with `/` as `:`. */
  listener: string
  /** The server logger's child with `{ listener: name }`. */
  log: Logger
  waitUntil(promise: Promise<unknown>): void
}

/** The default export of `server/events.ts`; types only beyond `events`. */
export interface AppEvents<E extends Record<string, StandardSchemaV1> = Record<string, StandardSchemaV1>> {
  readonly events: E
}

/** The payload types of the events of one `defineAppEvents`, by name. */
export type AppEventPayloads<A extends AppEvents> = {
  [K in keyof A["events"] & string]: StandardSchemaV1.InferOutput<A["events"][K]>
}

/** What `emitAppEvent` takes for the events of one `defineAppEvents`, by name. */
export type AppEventInputs<A extends AppEvents> = {
  [K in keyof A["events"] & string]: StandardSchemaV1.InferInput<A["events"][K]>
}

/** Event name → payload type, filled by typegen. */
export interface HamurAppEvents {}

/** Event name → input type of its schema, filled by typegen. */
export interface HamurAppEventInputs {}

export type AppEventName = keyof HamurAppEvents extends never ? string : keyof HamurAppEvents & string
export type AppEventPayload<N> = N extends keyof HamurAppEvents ? HamurAppEvents[N] : unknown
/** The input type of the event's schema; its payload type where the schema does not say what it takes. */
export type AppEventInput<N> = N extends keyof HamurAppEventInputs
  ? unknown extends HamurAppEventInputs[N]
    ? AppEventPayload<N>
    : HamurAppEventInputs[N]
  : AppEventPayload<N>

/** The default export of a file of `server/listeners/**`. */
export interface Listener<N extends string = string> {
  readonly on: N
  readonly queue?: boolean
  run(payload: never, ctx: ListenerContext): unknown
}

const LISTENER_KEYS = ["on", "queue", "run"]

/** Declares the app's events, one Standard Schema each; the build reads the names, so the keys are written out. */
export function defineAppEvents<E extends Record<string, StandardSchemaV1>>(events: E): AppEvents<E> {
  for (const [name, schema] of Object.entries(events)) {
    if (typeof schema?.["~standard"]?.validate !== "function")
      throw new DiagnosticError(HAMUR_E2409, { subject: `the schema of app event ${JSON.stringify(name)}`, or: "" })
  }
  return { events }
}

/** A listener of one app event; with `queue: true` it runs as the task `listener:<name>` after `emitAppEvent` resolved its synchronous listeners. */
export function defineListener<N extends AppEventName>(listener: {
  on: N
  queue?: boolean
  run(payload: AppEventPayload<N>, ctx: ListenerContext): unknown | Promise<unknown>
}): Listener<N> {
  for (const key of Object.keys(listener)) {
    if (!LISTENER_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E2408, {
        call: "defineListener",
        key: JSON.stringify(key),
        keys: LISTENER_KEYS.join(", "),
      })
  }
  if (typeof listener.on !== "string") throw new DiagnosticError(HAMUR_E2415, { key: "on", rule: "an app event name" })
  if (typeof listener.run !== "function") throw new DiagnosticError(HAMUR_E2415, { key: "run", rule: "a function" })
  return listener as unknown as Listener<N>
}

/** What `#hamur/tasks` hands to `setAppEvents`: the modules load at the first `emitAppEvent`. */
export interface AppEventsTable {
  events: Array<() => Promise<{ default: AppEvents }>>
  listeners: Array<{ name: string; on: string; queue: boolean; load: () => Promise<{ default: Listener }> }>
}

let table: AppEventsTable = { events: [], listeners: [] }
let schemas: Promise<Map<string, StandardSchemaV1>> | undefined

/** Called by `#hamur/tasks` at load; the table of the module loaded last is the one `emitAppEvent` reaches. */
export function setAppEvents(next: AppEventsTable): void {
  table = next
  schemas = undefined
}

function loadSchemas(): Promise<Map<string, StandardSchemaV1>> {
  return (schemas ??= Promise.all(table.events.map((load) => load())).then((modules) => {
    const all = new Map<string, StandardSchemaV1>()
    for (const { default: declared } of modules)
      for (const [name, schema] of Object.entries(declared.events)) if (!all.has(name)) all.set(name, schema)
    return all
  }))
}

/** The task a queued listener's file is: `ctx.name` is `listener:<name>`. */
export function listenerTask(listener: Listener): Task<unknown, unknown> {
  return {
    run: (payload: unknown, ctx: TaskContext) =>
      (listener.run as (payload: unknown, ctx: ListenerContext) => unknown)(payload, {
        listener: ctx.name.slice("listener:".length),
        log: ctx.log,
        waitUntil: ctx.waitUntil,
      }),
  } as Task<unknown, unknown>
}

function at(path: StandardSchemaV1.Issue["path"]): string {
  return (path ?? []).map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".")
}

/**
 * Validates the payload, runs the synchronous listeners of the event together and waits for all of them, then
 * enqueues each queued listener as the task `listener:<name>`. When a synchronous listener threw, it rejects after all
 * settled, with that error or an `AggregateError` of them, and enqueues nothing.
 */
export function emitAppEvent<N extends AppEventName>(name: N, payload: AppEventPayload<N>): Promise<void>
export function emitAppEvent<N extends AppEventName>(name: N, payload: AppEventInput<N>): Promise<void>
export async function emitAppEvent(name: string, payload: unknown): Promise<void> {
  const label = `emitAppEvent(${JSON.stringify(name)})`
  const schema = (await loadSchemas()).get(name)
  if (!schema) throw new DiagnosticError(HAMUR_E2416, { label })
  const result = await schema["~standard"].validate(payload)
  if (result.issues) {
    const issue = result.issues[0]!
    const where = at(issue.path)
    throw new DiagnosticError(HAMUR_E2417, { label, reason: issue.message, where: where ? ` at ${where}` : "" })
  }
  const value = result.value
  const log = useLogger()
  const waitUntil = backgroundWaitUntil(log)
  const listeners = table.listeners.filter((listener) => listener.on === name)
  const settled = await Promise.allSettled(
    listeners
      .filter((listener) => !listener.queue)
      .map(async ({ name: listener, load }) =>
        ((await load()).default.run as (payload: unknown, ctx: ListenerContext) => unknown)(value, {
          listener,
          log: log.child({ listener }),
          waitUntil,
        }),
      ),
  )
  const errors = settled.flatMap((run) => (run.status === "rejected" ? [run.reason] : []))
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, `${label}: ${errors.length} listeners threw`)
  await Promise.all(
    listeners
      .filter((listener) => listener.queue)
      .map(({ name: listener }) => enqueue(`listener:${listener}` as TaskName, value as never)),
  )
}
