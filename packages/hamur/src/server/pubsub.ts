import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2441, HAMUR_E2442 } from "../shared/diagnostics/texts/server.ts"
import { expireMemoryCaches } from "./cache-generation.ts"
import { applyCacheInvalidation, setCacheBroadcast, type CacheInvalidation } from "./cache.ts"
import { reportError, useLogger } from "./event.ts"
import { MAX_MEMBERS, presenceReady, receivePresence, setPresenceRelay, type PresenceMember } from "./presence.ts"
import { isRedisUrl } from "./storage/resp.ts"
import { checkTopic, deliverLocal, setTopicRelay, type WebSocketData } from "./websocket.ts"

/** What the pub/sub driver calls: Bun's `RedisClient` has this shape. */
export interface PubsubClient {
  readonly connected: boolean
  connect(): Promise<void>
  ping(): Promise<unknown>
  publish(channel: string, message: string): Promise<unknown>
  subscribe(channel: string, listener: (message: string, channel: string) => void): Promise<unknown>
  unsubscribe(channel: string): Promise<unknown>
  close(): void
}

/** Makes a client of `url` that neither reconnects nor queues commands on its own; `closed` is called when its connection ends. */
export type PubsubConnect = (url: string, closed: (error?: Error) => void) => PubsubClient

export interface PubsubOptions {
  url: string
  channelPrefix: string
  connect: PubsubConnect
  /** Subscriber probe interval in milliseconds. Tests use a shorter interval. */
  heartbeat?: number
  /** Runs `retry` after `ms`; returns the canceller. Tests pass their own. */
  delay?: (ms: number, retry: () => void) => () => void
}

export interface Pubsub {
  /** The random id of this instance, which its messages carry as `i`. */
  readonly id: string
  /** Resolves once both connections are up and the channels are subscribed; at once when they are. */
  ready(): Promise<void>
  /** Stops the retries, closes both connections and leaves `publish` and the cache local again. */
  close(): void
}

/** The codes `applyCacheInvalidation` throws for a tag, mode or path another instance sent malformed. */
const MALFORMED_CALL: ReadonlySet<string> = new Set([
  "HAMUR_E2390",
  "HAMUR_E2391",
  "HAMUR_E2392",
  "HAMUR_E2393",
  "HAMUR_E2407",
  "HAMUR_E2458",
])

/** The first retry after a lost connection; each next one waits twice as long, up to `MAX_RETRY`. */
const FIRST_RETRY = 100
const MAX_RETRY = 5000
/** A publish the driver has not taken by then resolves anyway, so a stalled connection never holds a request. */
const SEND_TIMEOUT = 1000
const HEARTBEAT = 15_000
/** Charge the promise, timer and client bookkeeping even for an empty message. */
const PUBLISH_OVERHEAD = 4096
const MAX_PENDING_BYTES = 128 * 1024 * 1024
/** The largest topic payload carried between instances, in bytes (text as UTF-8): Bun's own largest WebSocket message, 16 MiB. */
export const MAX_PAYLOAD = 16 * 1024 * 1024
/** The longest message read or sent, in characters: a payload at `MAX_PAYLOAD` as base64, plus room for the envelope, so parsing stays bounded. */
export const MAX_MESSAGE = Math.ceil(MAX_PAYLOAD / 3) * 4 + 64 * 1024

const utf8 = new TextEncoder()

/** The URL `server.pubsub` connects to, `url` else `REDIS_URL`; neither set fails the start. */
export function pubsubUrl(config: { url?: string }, env: Record<string, string | undefined>): string {
  const url = config.url ?? env.REDIS_URL
  if (!url) throw new DiagnosticError(HAMUR_E2441, {})
  if (!isRedisUrl(url))
    throw new DiagnosticError(HAMUR_E2442, { source: config.url === undefined ? "REDIS_URL" : "server.pubsub.url" })
  return url
}

/** The URL as a log may show it: without its password. */
export function shownUrl(url: string): string {
  const parsed = new URL(url)
  parsed.password = ""
  return parsed.href
}

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0) return undefined
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function decodedText(encoded: string): string | undefined {
  const bytes = fromBase64(encoded)
  if (!bytes || bytes.length > MAX_PAYLOAD) return undefined
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return undefined
  }
}

const payloadSize = (data: WebSocketData) =>
  typeof data === "string" ? (data.length > MAX_PAYLOAD ? data.length : utf8.encode(data).length) : data.byteLength

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isMembers = (value: unknown): value is PresenceMember[] =>
  Array.isArray(value) &&
  value.length <= MAX_MEMBERS &&
  value.every((member) => isObject(member) && typeof member.id === "string")

let dropWarned = false

function isJson(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

const timeoutDelay = (ms: number, retry: () => void) => {
  const timer = setTimeout(retry, ms)
  return () => clearTimeout(timer)
}

/**
 * One client publishes and one subscribes and answers PING. Topic messages go on
 * `<prefix>ws:<topic>` as `{ i, t }`, `{ i, t, j: true }` (the JSON text of a value) or `{ i, b }` (base64), invalidations on `<prefix>cache:invalidate` as `{ i, call, args }`
 * and an instance's members of a presence topic on `<prefix>presence:<topic>` as `{ i, m }`, or `{ i, m, s: true }` to have the others answer at once;
 * a message with this instance's `i` is skipped, and a remote invalidation runs here without being sent again. Messages are
 * handled one after the other, in the order they arrived. A lost connection is retried from 100 ms, doubling to 5 s, with one
 * `warn` per outage; meanwhile `publish` reaches the local peers only.
 */
export function startPubsub(options: PubsubOptions): Pubsub {
  const id = crypto.randomUUID()
  const prefix = options.channelPrefix
  const delay = options.delay ?? timeoutDelay
  const cacheChannel = `${prefix}cache:invalidate`
  const topicPrefix = `${prefix}ws:`
  const presencePrefix = `${prefix}presence:`
  const shown = shownUrl(options.url)
  const log = useLogger().child({ name: "hamur" })
  const topics = new Set<string>()
  const presenceTopics = new Set<string>()
  let clients: PubsubClient[] = []
  let publisher: PubsubClient | undefined
  let subscriber: PubsubClient | undefined
  let heartbeat: ReturnType<typeof setTimeout> | undefined
  const pending = new Set<(count?: number) => void>()
  let pendingBytes = 0
  let saturated = false
  let generation = 0
  let retries = 0
  let outage = false
  let closed = false
  let cancelRetry: (() => void) | undefined
  let waiting: Array<() => void> = []
  let queue = Promise.resolve()

  const dropped = (channel: string) => {
    if (dropWarned) return
    dropWarned = true
    log.warn(`server.pubsub dropped a message it cannot read on ${JSON.stringify(channel.slice(0, 200))}`)
  }

  async function handle(message: string, channel: string): Promise<void> {
    if (message.length > MAX_MESSAGE) return dropped(channel)
    let parsed: unknown
    try {
      parsed = JSON.parse(message)
    } catch {
      return dropped(channel)
    }
    if (!isObject(parsed) || typeof parsed.i !== "string") return dropped(channel)
    const { i, call, args, t, b, u, j, m, s } = parsed
    if (i === id) return
    if (channel === cacheChannel) {
      if (typeof call !== "string" || !Array.isArray(args)) return dropped(channel)
      try {
        await applyCacheInvalidation(call, args)
      } catch (error) {
        if (error instanceof TypeError || (error instanceof DiagnosticError && MALFORMED_CALL.has(error.code)))
          dropped(channel)
        else await reportError(undefined, error, "cache", { handled: false })
      }
      return
    }
    if (channel.startsWith(presencePrefix)) {
      const topic = channel.slice(presencePrefix.length)
      try {
        checkTopic(topic)
      } catch {
        return dropped(channel)
      }
      if (!isMembers(m)) return dropped(channel)
      return receivePresence(i, topic, m, s === true)
    }
    if (!channel.startsWith(topicPrefix)) return
    const topic = channel.slice(topicPrefix.length)
    try {
      checkTopic(topic)
    } catch {
      return dropped(channel)
    }
    const data =
      typeof t === "string"
        ? t
        : typeof b === "string"
          ? fromBase64(b)
          : typeof u === "string"
            ? decodedText(u)
            : undefined
    if (data === undefined || payloadSize(data) > MAX_PAYLOAD) return dropped(channel)
    const value = j === true && typeof data === "string"
    if (value && !isJson(data)) return dropped(channel)
    await deliverLocal(topic, data, value).catch(() => {})
  }

  const receive = (message: string, channel: string) => {
    queue = queue.then(() => handle(message, channel)).catch(() => {})
  }

  function closeClients(): void {
    publisher = subscriber = undefined
    clearTimeout(heartbeat)
    for (const finish of pending) finish()
    for (const client of clients.splice(0)) {
      try {
        client.close()
      } catch {
        // a client whose connection already ended may throw on close; it holds nothing more
      }
    }
  }

  function lost(): void {
    if (closed) return
    generation++
    closeClients()
    if (!outage) {
      outage = true
      log.warn(`server.pubsub lost ${shown}; retrying`)
    }
    const wait = Math.min(FIRST_RETRY * 2 ** retries, MAX_RETRY)
    retries++
    cancelRetry = delay(wait, () => {
      cancelRetry = undefined
      void link()
    })
  }

  // A quiet topic is healthy. Only a missing reply on the subscribed socket signals silence.
  function watch(client: PubsubClient): void {
    heartbeat = setTimeout(async () => {
      if (client !== subscriber) return
      heartbeat = setTimeout(lost, SEND_TIMEOUT)
      try {
        await client.ping()
      } catch (error) {
        if (client !== subscriber) return
        // A Redis error (for example an ACL denying PING) is also a reply.
        if ((error as { code?: string })?.code !== "ERR_REDIS_SERVER_ERROR") return lost()
      }
      if (client !== subscriber) return
      clearTimeout(heartbeat)
      watch(client)
    }, options.heartbeat ?? HEARTBEAT)
  }

  async function link(): Promise<void> {
    if (closed) return
    const own = ++generation
    const ended = () => {
      if (own === generation) lost()
    }
    try {
      const [sending, listening] = (clients = [
        options.connect(options.url, ended),
        options.connect(options.url, ended),
      ]) as [PubsubClient, PubsubClient]
      await Promise.all([sending.connect(), listening.connect()])
      if (own !== generation) return
      subscriber = listening
      // Do not wait forever for the initial subscription acknowledgements either.
      heartbeat = setTimeout(ended, HEARTBEAT)
      await Promise.all(
        [
          cacheChannel,
          ...[...topics].map((topic) => topicPrefix + topic),
          ...[...presenceTopics].map((topic) => presencePrefix + topic),
        ].map((channel) => listening.subscribe(channel, receive)),
      )
      if (own !== generation) return
      clearTimeout(heartbeat)
      watch(listening)
      if (outage) expireMemoryCaches()
      publisher = sending
    } catch {
      if (own === generation) lost()
      return
    }
    retries = 0
    outage = false
    for (const topic of presenceTopics) presenceReady(topic)
    for (const resolve of waiting.splice(0)) resolve()
  }

  /** Resolves with how many clients the message reached, `undefined` when it was not sent or Redis does not say. */
  async function send(channel: string, body: string): Promise<number | undefined> {
    const client = publisher
    if (!client?.connected) return undefined
    const bytes = PUBLISH_OVERHEAD + Buffer.byteLength(channel) + Buffer.byteLength(body)
    if (pendingBytes + bytes > MAX_PENDING_BYTES) {
      if (!saturated) log.warn("server.pubsub publish limit reached; delivering locally only")
      saturated = true
      return undefined
    }
    return new Promise<number | undefined>((resolve) => {
      const finish = (count?: number) => {
        if (!pending.delete(finish)) return
        clearTimeout(timer)
        pendingBytes -= bytes
        if (!pending.size) saturated = false
        resolve(count)
      }
      const timer = setTimeout(lost, SEND_TIMEOUT)
      pending.add(finish)
      pendingBytes += bytes
      try {
        client.publish(channel, body).then(
          (count) => finish(typeof count === "number" ? count : undefined),
          () => finish(),
        )
      } catch {
        finish()
      }
    })
  }

  const relay = {
    async send(topic: string, data: WebSocketData, value: boolean) {
      if (payloadSize(data) > MAX_PAYLOAD) return
      let body = JSON.stringify(
        typeof data === "string"
          ? value
            ? { i: id, t: data, j: true }
            : { i: id, t: data }
          : { i: id, b: toBase64(data instanceof ArrayBuffer ? new Uint8Array(data) : data) },
      )
      if (body.length > MAX_MESSAGE && typeof data === "string")
        body = JSON.stringify({ i: id, u: toBase64(utf8.encode(data)), j: value || undefined })
      await send(topicPrefix + topic, body)
    },
    use(topic: string, used: boolean) {
      if (used) topics.add(topic)
      else topics.delete(topic)
      const client = subscriber
      if (!client) return
      ;(used ? client.subscribe(topicPrefix + topic, receive) : client.unsubscribe(topicPrefix + topic)).catch(() => {})
    },
  }
  const presenceRelay = {
    async send(topic: string, members: PresenceMember[], sync: boolean) {
      let body: string
      try {
        body = JSON.stringify(sync ? { i: id, m: members, s: true } : { i: id, m: members })
      } catch {
        return undefined
      }
      if (body.length > MAX_MESSAGE) return undefined
      const reached = await send(presencePrefix + topic, body)
      // this instance listens on the topics it uses, so it is one of them
      return reached === undefined ? undefined : reached - 1
    },
    use(topic: string, used: boolean) {
      if (used) presenceTopics.add(topic)
      else presenceTopics.delete(topic)
      const client = subscriber
      if (!client) return
      if (!used) return void client.unsubscribe(presencePrefix + topic).catch(() => {})
      client
        .subscribe(presencePrefix + topic, receive)
        .then(() => {
          // before `publisher` is set, `link` calls `presenceReady` for every topic once it is
          if (client === subscriber && publisher && presenceTopics.has(topic)) presenceReady(topic)
        })
        .catch(() => {})
    },
  }
  const broadcast = async (call: CacheInvalidation, args: unknown[]) =>
    (await send(cacheChannel, JSON.stringify({ i: id, call, args }))) !== undefined
  setTopicRelay(relay)
  setCacheBroadcast(broadcast)
  setPresenceRelay(presenceRelay)
  void link()

  return {
    id,
    ready: () => (publisher ? Promise.resolve() : new Promise<void>((resolve) => waiting.push(resolve))),
    close() {
      if (closed) return
      closed = true
      generation++
      cancelRetry?.()
      closeClients()
      waiting = []
      setTopicRelay(undefined)
      setCacheBroadcast(undefined)
      setPresenceRelay(undefined)
    },
  }
}
