import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2408 } from "../shared/diagnostics/server/HAMUR_E2408.ts"
import { HAMUR_E2409 } from "../shared/diagnostics/server/HAMUR_E2409.ts"
import { HAMUR_E2410 } from "../shared/diagnostics/server/HAMUR_E2410.ts"
import { HAMUR_E2411 } from "../shared/diagnostics/server/HAMUR_E2411.ts"
import { HAMUR_E2412 } from "../shared/diagnostics/server/HAMUR_E2412.ts"
import { HAMUR_E2413 } from "../shared/diagnostics/server/HAMUR_E2413.ts"
import { HAMUR_E2414 } from "../shared/diagnostics/server/HAMUR_E2414.ts"
import { createError, isHamurError } from "../app/error.ts"
import type { Hooks } from "../hooks/index.ts"
import type { Logger } from "../log/index.ts"
import { trackPrerenderRun } from "../shared/prerender.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { detached } from "../presets/detached.ts"
import { validated } from "./body.ts"
import { currentRequestContext, requestStore, type RequestStore } from "./context.ts"
import { eventInternals, runtimeInfo, useLogger } from "./event.ts"
import { perOwner } from "./in-flight.ts"
import type { ServerHooks } from "./plugin.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { activeTrace, startSpan, type SpanAttributes } from "./telemetry/trace.ts"

/** What Hamur gives a task's `run` beside the payload. */
export interface TaskContext {
  name: string
  /** ms since the epoch, on a scheduled run only. */
  scheduledTime?: number
  /** The expression as written in `scheduledTasks`, on a scheduled run only. */
  cron?: string
  /** Aborts at drain on bun and node; never on serverless presets. */
  signal: AbortSignal
  waitUntil(promise: Promise<unknown>): void
  /** The server logger's child with `{ task: name }`. */
  log: Logger
}

/** A task; `P` is what a caller passes, `R` what `run` resolves to. */
export interface Task<P = undefined, R = unknown> {
  readonly description?: string
  readonly input?: StandardSchemaV1
  run(payload: never, ctx: TaskContext): unknown
  /** Types only: never set. */
  readonly "~types"?: { payload: P; result: R }
}

/** Task name → `TaskTypes` of its default export, filled by typegen. */
export interface HamurTasks {}

export type TaskTypes<T> = T extends { readonly "~types"?: infer Types } ? NonNullable<Types> : never
export type TaskName = keyof HamurTasks extends never ? string : keyof HamurTasks & string
export type TaskPayload<N> = N extends keyof HamurTasks
  ? HamurTasks[N] extends { payload: infer P }
    ? P
    : unknown
  : unknown
export type TaskResult<N> = N extends keyof HamurTasks
  ? HamurTasks[N] extends { result: infer R }
    ? R
    : unknown
  : unknown
export type TaskPayloadArgs<N> =
  undefined extends TaskPayload<N> ? [payload?: TaskPayload<N>] : [payload: TaskPayload<N>]

const KEYS = ["description", "input", "run"]

/** `In` is what a caller passes: the input type of `input`, else the payload `run` takes. */
export function defineTask<P = undefined, R = unknown, In = P>(task: {
  description?: string
  input?: StandardSchemaV1<In, P>
  run(payload: P, ctx: TaskContext): R | Promise<R>
}): Task<In, Awaited<R>> {
  for (const key of Object.keys(task)) {
    if (!KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E2408, { call: "defineTask", key: JSON.stringify(key), keys: KEYS.join(", ") })
  }
  if (task.input !== undefined && typeof task.input?.["~standard"]?.validate !== "function")
    throw new DiagnosticError(HAMUR_E2409, { subject: "input", or: "" })
  return task as unknown as Task<In, Awaited<R>>
}

/** A row of `#hamur/tasks`: the module loads at the task's first run. */
export interface TaskEntry {
  name: string
  description?: string
  load: () => Promise<{ default: Task<any, any> }>
}

/** What started a run; `task:error` only ever gets `schedule`, `start`, `enqueue` or `queue`, the runs nobody awaits. */
export type TaskTrigger = "run" | "http" | "schedule" | "start" | "enqueue" | "queue"

/** How a run starts beside its name and payload; `waitUntil` is the platform's (a Workers `scheduled` or `queue` invocation). */
export interface TaskRunOptions {
  trigger: TaskTrigger
  scheduledTime?: number
  cron?: string
  waitUntil?: (promise: Promise<unknown>) => void
}

/** `tasks.queue` as the runtime reads it; `binding` on cloudflare only, where `enqueue` sends to it. */
export interface TaskQueueOptions {
  binding?: string
}

interface TaskTable {
  tasks: Map<string, TaskEntry>
  baseURL: string
  runtime: string
  queue?: TaskQueueOptions
  /** The build-time server of the prerender: `enqueue` runs are awaited before the prerender ends, and a delay is refused. */
  prerender?: boolean
  ready: () => Promise<void>
  /** True while the server plugins run and the caller is one of them. */
  inPlugin: () => boolean
  hooks?: Hooks<ServerHooks>
}

let table: TaskTable = {
  tasks: new Map(),
  baseURL: "/",
  runtime: "unknown",
  ready: () => Promise.resolve(),
  inPlugin: () => false,
}
let drain = new AbortController()
/** The runs a `runTask` joins: this process's, one request's on Workers. */
const pendingOf = perOwner(() => new Map<string, Promise<unknown>>())
const background = new Set<Promise<unknown>>()

/** Called by the app handler with `#hamur/tasks`, its `ready` and its hooks; the handler created last is the one `runTask` reaches. */
export function setTasks(
  tasks: readonly TaskEntry[],
  options: {
    baseURL?: string
    runtime?: string
    queue?: TaskQueueOptions
    prerender?: boolean
    ready?: () => Promise<void>
    inPlugin?: () => boolean
    hooks?: Hooks<ServerHooks>
  } = {},
): void {
  table = {
    tasks: new Map(tasks.map((task) => [task.name, task])),
    baseURL: options.baseURL ?? "/",
    runtime: options.runtime ?? "unknown",
    ...(options.queue ? { queue: options.queue } : {}),
    ...(options.prerender ? { prerender: true } : {}),
    ready: options.ready ?? (() => Promise.resolve()),
    inPlugin: options.inPlugin ?? (() => false),
    hooks: options.hooks,
  }
  if (drain.signal.aborted) drain = new AbortController()
}

/** The tasks of the handler created last, with their descriptions. */
export function listTasks(): TaskEntry[] {
  return [...table.tasks.values()]
}

/** At drain every task's `signal` aborts and the work handed to the process's `waitUntil` is awaited (the drain bounds it to 10 s). */
export async function closeTasks(): Promise<void> {
  drain.abort()
  dropDelayed()
  await Promise.allSettled([...background])
}

function processWaitUntil(log: Logger): (promise: Promise<unknown>) => void {
  return (promise) => {
    const kept = Promise.resolve(promise).catch((error) => log.error(error))
    background.add(kept)
    void kept.finally(() => background.delete(kept))
  }
}

/** The payload as the run will see it, copied at the call, its text and the join key (with the schedule's `cron`, so `ctx.cron` is the one that fired); none of the three when the serializer cannot write it. */
function snapshot(name: string, payload: unknown, cron?: string): { payload: unknown; text?: string; key?: string } {
  let text: string
  try {
    text = stringify(payload, "input")
  } catch {
    return { payload }
  }
  return { payload: parse(text), text, key: `${name}\0${text}${cron === undefined ? "" : `\0${cron}`}` }
}

/** One run as `hamur dev`'s devtools see it, sent whole at each change of status. */
export interface TaskRunRecord {
  id: string
  name: string
  trigger: TaskTrigger
  status: "pending" | "running" | "done" | "failed" | "cancelled"
  /** Epoch ms of the call, the scheduled firing or the message's arrival. */
  createdAt: number
  /** Pending only: epoch ms the delay ends. */
  startsAt?: number
  /** Epoch ms `execute` began, before `ready()` and the task module's load. */
  startedAt?: number
  /** Ms from `startedAt` to settling, one decimal. */
  duration?: number
  cron?: string
  /** The serializer's text of the payload, cut at 4096 characters. */
  payload?: string
  /** UTF-8 bytes of the whole payload text; 0 when the serializer cannot write it. */
  payloadSize: number
  /** Status `done`: the serializer's text of the result, cut at 4096 characters. */
  result?: string
  error?: { message: string; status?: number; stack?: string }
}

const TEXT_LIMIT = 4096
let onRun: ((run: TaskRunRecord) => void) | undefined

/** `hamur dev`'s worker: the one listener of the process, given a fresh record at every change of a run's status; without one no record is made. */
export function watchTaskRuns(listener: ((run: TaskRunRecord) => void) | undefined): void {
  onRun = listener
}

function emit(record: TaskRunRecord | undefined): void {
  const listener = onRun
  if (!record || !listener) return
  try {
    listener({ ...record })
  } catch (error) {
    useLogger().child({ name: "hamur" }).error(error)
  }
}

function newRecord(
  id: string,
  name: string,
  options: TaskRunOptions,
  text: string | undefined,
  status: TaskRunRecord["status"],
): TaskRunRecord {
  return {
    id,
    name,
    trigger: options.trigger,
    status,
    createdAt: options.trigger === "schedule" ? (options.scheduledTime ?? Date.now()) : Date.now(),
    ...(options.trigger === "schedule" && options.cron !== undefined ? { cron: options.cron } : {}),
    ...(text === undefined ? {} : { payload: text.slice(0, TEXT_LIMIT) }),
    payloadSize: text === undefined ? 0 : new TextEncoder().encode(text).byteLength,
  }
}

function errorOf(error: unknown): NonNullable<TaskRunRecord["error"]> {
  return {
    message: error instanceof Error ? error.message : String(error),
    ...(isHamurError(error) ? { status: error.status } : {}),
    ...(error instanceof Error && error.stack ? { stack: error.stack } : {}),
  }
}

function resultText(result: unknown): { result?: string } {
  if (result === undefined || !onRun) return {}
  try {
    return { result: stringify(result, "result").slice(0, TEXT_LIMIT) }
  } catch {
    return {}
  }
}

async function recorded(record: TaskRunRecord, run: () => Promise<unknown>): Promise<unknown> {
  delete record.startsAt
  record.status = "running"
  record.startedAt = Date.now()
  emit(record)
  const start = performance.now()
  const duration = () => Math.round((performance.now() - start) * 10) / 10
  try {
    const result = await run()
    Object.assign(record, { status: "done", duration: duration(), ...resultText(result) })
    emit(record)
    return result
  } catch (error) {
    Object.assign(record, { status: "failed", duration: duration(), error: errorOf(error) })
    emit(record)
    throw error
  }
}

/** Runs `fn` outside the request: `useEvent()` and an in-process handler call name the task; the trace stays. */
function outsideRequest<R>(
  name: string,
  chain: readonly string[],
  waitUntil: ((promise: Promise<unknown>) => void) | undefined,
  fn: (store: RequestStore) => Promise<R>,
): Promise<R> {
  const store = { task: name, taskKeys: chain, ...(waitUntil ? { taskWaitUntil: waitUntil } : {}) } as RequestStore
  const trace = activeTrace()
  if (trace) store.trace = trace
  const context = currentRequestContext()
  return context ? context.run(store, () => fn(store)) : fn(store)
}

async function execute(
  entry: TaskEntry,
  payload: unknown,
  options: TaskRunOptions,
  waitUntil: ((promise: Promise<unknown>) => void) | undefined,
  chain: readonly string[],
): Promise<unknown> {
  return outsideRequest(entry.name, chain, waitUntil, async (store) => {
    await table.ready()
    const task = (await entry.load()).default
    const log = useLogger().child({ task: entry.name })
    const ctx: TaskContext = {
      name: entry.name,
      ...(options.scheduledTime !== undefined ? { scheduledTime: options.scheduledTime } : {}),
      ...(options.cron !== undefined ? { cron: options.cron } : {}),
      signal: drain.signal,
      waitUntil: waitUntil ?? processWaitUntil(log),
      log,
    }
    const run = async () =>
      (task.run as (payload: unknown, ctx: TaskContext) => unknown)(
        task.input ? await validated(payload, task.input) : payload,
        ctx,
      )
    const trace = store.trace
    if (!trace?.span) return run()
    const attributes: SpanAttributes = { "hamur.task.name": entry.name, "hamur.task.trigger": options.trigger }
    const span = startSpan(trace, `task ${entry.name}`, "internal", attributes)
    store.trace = { ...trace, spanId: span.spanId, span }
    try {
      return await run()
    } catch (error) {
      span.recordException(error)
      throw error
    } finally {
      span.end()
    }
  })
}

const notFound = (name: string) => createError({ status: 404, message: `Task ${JSON.stringify(name)} not found` })

/** `runTask` with the options of a trigger: a call while a run of the same name and payload is pending joins it; an `enqueue` or queue run never joins and waits for the plugins instead of refusing. */
export function runTaskWith(name: string, payload: unknown, options: TaskRunOptions): Promise<unknown> {
  return begin(name, payload, options)
}

/** `pending` is the record an in-process `enqueue` made at its call; a refusal settles it as `failed`, since its run already shows. */
function begin(name: string, payload: unknown, options: TaskRunOptions, pending?: TaskRunRecord): Promise<unknown> {
  const refuse = (error: Error) => {
    if (pending) {
      delete pending.startsAt
      Object.assign(pending, { status: "failed", error: errorOf(error) })
      emit(pending)
    }
    return Promise.reject(error)
  }
  const entry = table.tasks.get(name)
  if (!entry) return refuse(notFound(name))
  const enqueued = options.trigger === "enqueue" || options.trigger === "queue"
  if (!enqueued && table.inPlugin())
    return refuse(
      new Error(
        `runTask(${JSON.stringify(name)}) was called in a server plugin; a task runs after every plugin, so a plugin that awaits it never finishes. List the task in tasks.runOnStart, or call runTask from a hook`,
      ),
    )
  const copy = snapshot(name, payload, options.cron)
  const store = requestStore()
  const chain = store?.taskKeys ?? []
  const key = !enqueued && copy.key !== undefined && !chain.includes(copy.key) ? copy.key : undefined
  const joinable = key === undefined ? undefined : pendingOf()
  const joined = key === undefined ? undefined : joinable?.get(key)
  if (joined) return joined
  const event = store?.event
  const waitUntil = event && eventInternals(event).platformWaitUntil ? event.waitUntil : options.waitUntil
  const record = pending ?? (onRun ? newRecord(crypto.randomUUID(), name, options, copy.text, "running") : undefined)
  const run = () =>
    execute(entry, copy.payload, options, waitUntil, copy.key === undefined ? chain : [...chain, copy.key])
  const started = Promise.resolve().then(() => (record ? recorded(record, run) : run()))
  if (key === undefined || !joinable) return started
  const shared = started.finally(() => {
    if (joinable.get(key) === shared) joinable.delete(key)
  })
  joinable.set(key, shared)
  return shared
}

/** Runs a task and resolves to what its `run` returned. */
export function runTask<N extends TaskName>(name: N, ...payload: TaskPayloadArgs<N>): Promise<TaskResult<N>> {
  return begin(name, payload[0], { trigger: "run" }) as Promise<TaskResult<N>>
}

/** One scheduled time of an expression, its tasks in list order one after another with payload `undefined`; never rejects, and the drain awaits it. */
export function runScheduled(
  cron: string,
  tasks: readonly string[],
  scheduledTime: number,
  waitUntil?: (promise: Promise<unknown>) => void,
): Promise<void> {
  const run = (async () => {
    for (const name of tasks)
      await startTask(name, undefined, {
        trigger: "schedule",
        scheduledTime,
        cron,
        ...(waitUntil ? { waitUntil } : {}),
      })
  })()
  background.add(run)
  void run.finally(() => background.delete(run))
  return run
}

const reported = new WeakSet<Promise<unknown>>()

/** A run nobody awaits; a failure is logged with `{ task, trigger }` and passed to `task:error` once per run, however many triggers joined it, and the returned promise never rejects. */
export function startTask(name: string, payload: unknown, options: TaskRunOptions): Promise<void> {
  return settleTask(name, payload, options).then(() => {})
}

export function settleTask(name: string, payload: unknown, options: TaskRunOptions): Promise<boolean> {
  return settled(begin(name, payload, options), name, options).then((failure) => failure === undefined)
}

/** Resolves to what a failed run threw, after it was logged and passed to `task:error`, else `undefined`. */
function settled(
  run: Promise<unknown>,
  name: string,
  options: TaskRunOptions,
): Promise<{ error: unknown } | undefined> {
  const { hooks } = table
  if (reported.has(run))
    return run.then(
      () => undefined,
      (error: unknown) => ({ error }),
    )
  reported.add(run)
  return run.then(
    () => undefined,
    async (error: unknown) => {
      useLogger().error(error, error instanceof Error ? error.message : String(error), {
        task: name,
        trigger: options.trigger,
      })
      const info = {
        name,
        trigger: options.trigger,
        ...(options.scheduledTime !== undefined ? { scheduledTime: options.scheduledTime } : {}),
      }
      await hooks
        ?.callHook("task:error", error, info)
        .catch((hookError) => useLogger().child({ name: "hamur" }).error(hookError))
      return { error }
    },
  )
}

/** A queued run is no part of the code that queued it: of that code's async contexts it keeps the request's only. */
function outsideCaller<R>(fn: () => R): R {
  const context = currentRequestContext()
  const store = requestStore()
  return detached(() => (context && store ? context.run(store, fn) : fn()))
}

/** One run of a `db` queue row, with `trigger: "queue"`; resolves to what it threw (logged and passed to `task:error`), else `undefined`. */
export function attemptQueued(message: QueueMessage): Promise<{ error: unknown } | undefined> {
  const options: TaskRunOptions = { trigger: "queue" }
  let run: Promise<unknown>
  try {
    run = outsideCaller(() => begin(message.task, parse(message.payload), options))
  } catch (error) {
    run = Promise.reject(error)
  }
  return settled(run, message.task, options)
}

/** Resolves once the server plugins of the handler created last ran; a run waits for them too. */
export function tasksReady(): Promise<void> {
  return table.ready()
}

/** `tasks.runOnStart`, each in order with payload `undefined`; a failure is logged and reaches `task:error`, and the next one runs. */
export async function runOnStart(names: readonly string[]): Promise<void> {
  for (const name of names) await startTask(name, undefined, { trigger: "start" })
}

/** What a value JSON writes and reads back unchanged holds; a `toJSON` value (a `Date`) counts, as JSON writes it. */
export function jsonHolds(value: unknown, parents: object[] = []): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value !== "object" || parents.includes(value)) return false
  if (typeof (value as { toJSON?: unknown }).toJSON === "function") return true
  const inner = [...parents, value]
  if (Array.isArray(value)) return value.every((item) => jsonHolds(item, inner))
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  return Object.values(value).every((item) => item === undefined || jsonHolds(item, inner))
}

/** The Workers binding `subject` names is missing outside the deployed worker; inside a task the message points at `tasks.http`. */
export function outsideWorker(subject: string): Promise<never> {
  const task = requestStore()?.task
  const base = table.baseURL.replace(/\/*$/, "/")
  const hint = task === undefined ? "" : `; run the task there through tasks.http (POST ${base}_hamur/tasks/${task})`
  return Promise.reject(new Error(`${subject}, which exists only in the deployed worker${hint}`))
}

/** Cloudflare Queues' message limit in bytes and delay limit in seconds. */
const MESSAGE_LIMIT = 131_072
const MAX_DELAY = 43_200
/** Presets whose function stops soon after its answer, so a timer there is a run that may never happen. */
const FUNCTION_PRESETS = new Set(["cloudflare", "vercel", "netlify"])
const QUEUE_PRESETS = new Set(["cloudflare", "vercel"])

/** What a queue carries; `payload` is the serializer's text. */
export interface QueueMessage {
  task: string
  payload: string
}

interface QueueBinding {
  send(message: QueueMessage, options: { contentType: "json"; delaySeconds: number }): Promise<unknown>
}

/** In-process runs waiting for their delay, by record id; the drain or `cancelTaskRun` drops them. */
const delayed = new Map<string, { timer: ReturnType<typeof setTimeout>; drop: (message?: string) => void }>()

function dropDelayed(): void {
  const count = delayed.size
  if (!count) return
  const message = `${count} enqueued task ${count === 1 ? "run was" : "runs were"} dropped at shutdown (enqueue is not durable on the ${table.runtime} preset)`
  const runs = [...delayed.values()]
  delayed.clear()
  for (const run of runs) {
    clearTimeout(run.timer)
    run.drop(message)
  }
  useLogger().child({ name: "hamur" }).warn(message)
}

/** Drops the pending in-process `enqueue` run `id` before it starts; `false` when no run with that id is pending. */
export function cancelTaskRun(id: string): boolean {
  const run = delayed.get(id)
  if (!run) return false
  delayed.delete(id)
  clearTimeout(run.timer)
  run.drop()
  return true
}

/** Resolves `true` after `seconds`, or `false` when the drain or a cancel dropped it first; `record` is then emitted `cancelled`. */
function later(id: string, seconds: number, record: TaskRunRecord | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    delayed.set(id, {
      timer: setTimeout(() => {
        delayed.delete(id)
        resolve(true)
      }, seconds * 1000),
      drop: (message) => {
        resolve(false)
        if (!record) return
        delete record.startsAt
        Object.assign(record, { status: "cancelled", ...(message === undefined ? {} : { error: { message } }) })
        emit(record)
      },
    })
  })
}

/** In-process `enqueue` runs from the call until they settle; `hamur dev` keeps a retired generation while there are any. */
let inFlight = 0
let onBusy: ((busy: boolean) => void) | undefined

/** `hamur dev`'s worker: told `true` when the first in-process `enqueue` run of this process is pending, `false` when the last one settled. */
export function watchEnqueued(listener: (busy: boolean) => void): void {
  onBusy = listener
}

function counted(run: Promise<unknown>): Promise<unknown> {
  if (inFlight++ === 0) onBusy?.(true)
  return run.finally(() => {
    if (--inFlight === 0) onBusy?.(false)
  })
}

/** The request's Workers `env`, else `cloudflare:workers`' (a `queue` or `scheduled` invocation), imported through a specifier the bundler leaves alone. */
async function workersEnv(): Promise<Record<string, unknown>> {
  const event = requestStore()?.event
  const env = event && runtimeInfo(event).env
  if (env) return env
  const specifier = "cloudflare:workers"
  try {
    return ((await import(specifier)) as { env: Record<string, unknown> }).env
  } catch {
    return {}
  }
}

function checkSize(message: QueueMessage): void {
  const size = new TextEncoder().encode(JSON.stringify(message)).byteLength
  if (size > MESSAGE_LIMIT) throw new DiagnosticError(HAMUR_E2410, { kb: Math.ceil(size / 1024) })
}

async function send(binding: string, message: QueueMessage, delay: number): Promise<void> {
  const queue = (await workersEnv())[binding] as QueueBinding | undefined
  if (typeof queue?.send !== "function") throw new DiagnosticError(HAMUR_E2411, { binding: JSON.stringify(binding) })
  await queue.send(message, { contentType: "json", delaySeconds: delay })
}

export type QueueSender = (message: QueueMessage, delay: number) => Promise<void>

let queueSender: QueueSender | undefined

/** The vercel entry with `tasks.queue` publishes `enqueue`'s messages, and the `db` driver inserts them on bun and node; the prerender still runs them in process. */
export function setQueueSender(send: QueueSender | undefined): void {
  queueSender = send
}

/** Why `delay` cannot be kept in process here, or `undefined` where a timer is kept. */
function delayRefusal(runtime: string): string | undefined {
  if (table.prerender) return "is refused during the prerender: the build ends before the run would start"
  if (!FUNCTION_PRESETS.has(runtime)) return undefined
  return `needs a queue on the ${runtime} preset: a function stops after its answer${QUEUE_PRESETS.has(runtime) ? "; set tasks.queue" : ""}`
}

/** The platform's `waitUntil` of the request or of the task run this call is in; none on bun and node. */
function platformWaitUntil(): ((promise: Promise<unknown>) => void) | undefined {
  const store = requestStore()
  const event = store?.event
  return event && eventInternals(event).platformWaitUntil ? event.waitUntil : store?.taskWaitUntil
}

/** The `waitUntil` of a call that runs outside a task: the platform's of the request or task run it is in, else the process's list. */
export function backgroundWaitUntil(log: Logger): (promise: Promise<unknown>) => void {
  return platformWaitUntil() ?? processWaitUntil(log)
}

/** What `enqueue` refuses about a call, checked now; the function it returns hands the run to the queue. A caller with several runs prepares each before the first is queued. */
export function prepareEnqueue<N extends TaskName>(
  name: N,
  payload: TaskPayload<N>,
  options: { delay?: number } = {},
): () => Promise<void> {
  const delay = options.delay ?? 0
  if (!(typeof delay === "number" && Number.isInteger(delay) && delay >= 0 && delay <= MAX_DELAY)) {
    throw new DiagnosticError(HAMUR_E2412, {
      max: MAX_DELAY,
      got: typeof delay === "number" ? delay : JSON.stringify(delay),
    })
  }
  if (!table.tasks.has(name)) throw notFound(name)
  const text = stringify(payload, "payload")
  const { runtime, queue } = table
  const message: QueueMessage = { task: name, payload: text }
  const binding = runtime === "cloudflare" && !table.prerender ? queue?.binding : undefined
  if (binding) {
    checkSize(message)
    return () => send(binding, message, delay)
  }
  const sender = table.prerender ? undefined : queueSender
  if (sender) return () => sender(message, delay)
  const refusal = delay > 0 ? delayRefusal(runtime) : undefined
  if (refusal) throw new DiagnosticError(HAMUR_E2413, { problem: refusal })
  return async () => runInProcess(name, text, delay)
}

function runInProcess(name: string, text: string, delay: number): void {
  const { runtime } = table
  const waitUntil = platformWaitUntil()
  if (!waitUntil && !table.prerender && drain.signal.aborted) {
    const refused = new DiagnosticError(HAMUR_E2414, { name: JSON.stringify(name), runtime })
    useLogger().child({ name: "hamur" }).warn(refused.message)
    throw refused
  }
  const runOptions: TaskRunOptions = { trigger: "enqueue", ...(waitUntil ? { waitUntil } : {}) }
  const id = crypto.randomUUID()
  const record = onRun ? newRecord(id, name, runOptions, text, "pending") : undefined
  if (record) record.startsAt = record.createdAt + delay * 1000
  emit(record)
  const run = outsideCaller(() =>
    counted(
      later(id, delay, record).then((due) =>
        due ? settled(begin(name, parse(text), runOptions, record), name, runOptions) : undefined,
      ),
    ),
  )
  if (table.prerender) trackPrerenderRun(run)
  else (waitUntil ?? processWaitUntil(useLogger()))(run)
}

/**
 * Hands a run of a task to a queue and resolves when the queue took it. On cloudflare with `tasks.queue` that is the
 * producer binding, on vercel with it Vercel Queues, on bun and node with `{ driver: "db" }` a row of the queue table; elsewhere the run happens in this process through the platform's `waitUntil` after `delay` seconds, which
 * is not durable: a restart loses it. Each call is a run of its own; in process it never joins another run.
 */
export async function enqueue<N extends TaskName>(
  name: N,
  payload: TaskPayload<N>,
  options: { delay?: number } = {},
): Promise<void> {
  return prepareEnqueue(name, payload, options)()
}
