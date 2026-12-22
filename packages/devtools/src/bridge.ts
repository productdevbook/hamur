import type { DevtoolsCurrentRoute, DevtoolsPage, DevtoolsPayload } from "hamur/app"

/** The channel the panel's own window reads the page hook through. */
export const BRIDGE_CHANNEL = "hamur:devtools"
export const OWN_WINDOW = "hamur-devtools"

type BridgeEvent = "mark" | "hydration" | "badge"
const EVENTS: BridgeEvent[] = ["mark", "hydration", "badge"]
const CALLS = ["navigate", "setState", "refresh"] as const
type BridgeCall = (typeof CALLS)[number]

interface Snapshot {
  route: DevtoolsCurrentRoute
  pending: boolean
  payload: DevtoolsPayload
  head: ReturnType<DevtoolsPage["head"]>
  marks: unknown[]
  hydration: ReturnType<DevtoolsPage["hydration"]>
  badge: string
}

type PageMessage =
  | { type: "snapshot"; snapshot: Snapshot }
  | { type: "event"; event: BridgeEvent; data: unknown }
  | { type: "answer"; id: number; error?: string }
type WindowMessage = { type: "hello" } | { type: "call"; id: number; method: BridgeCall; args: unknown[] }

const HELLO_MS = 1000
const ATTACHED_MS = 3000
const ANSWER_MS = 5000

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function snapshotOf(page: DevtoolsPage): Snapshot {
  return {
    route: page.router.current(),
    pending: page.router.pending(),
    payload: page.payload(),
    head: page.head(),
    marks: page.marks().map((entry) => entry.toJSON()),
    hydration: page.hydration(),
    badge: page.badge(),
  }
}

/** The page side: while a panel window says `hello`, sends it a snapshot of `page` every second, its events and the answers to its calls. */
export function serveBridge(page: DevtoolsPage): void {
  if (typeof BroadcastChannel === "undefined") return
  const channel = new BroadcastChannel(BRIDGE_CHANNEL)
  let lastHello = 0
  const attached = (): boolean => Date.now() - lastHello < ATTACHED_MS
  const send = (data: PageMessage): boolean => {
    try {
      channel.postMessage(data)
      return true
    } catch {
      return false
    }
  }
  const push = (): void => {
    if (!attached()) return
    const snapshot = snapshotOf(page)
    if (!send({ type: "snapshot", snapshot }))
      send({
        type: "snapshot",
        snapshot: {
          ...snapshot,
          payload: {
            ...snapshot.payload,
            data: {},
            reads: snapshot.payload.reads.map(({ data: _data, input: _input, ...read }) => read),
            state: {},
          },
          marks: [],
        },
      })
  }
  setInterval(push, HELLO_MS)
  for (const event of EVENTS) {
    page.on(event, (data) => {
      if (attached())
        send({
          type: "event",
          event,
          data: event === "mark" && data instanceof PerformanceEntry ? data.toJSON() : data,
        })
    })
  }
  channel.onmessage = (event: MessageEvent<WindowMessage>) => {
    const data = event.data
    if (data?.type === "hello") {
      lastHello = Date.now()
      push()
    } else if (data?.type === "call" && CALLS.includes(data.method)) {
      const { id, method, args } = data
      lastHello = Date.now()
      const run = async (): Promise<void> => {
        if (method === "setState") page.setState(String(args[0]), args[1])
        else if (method === "navigate") await page.router.navigate(String(args[0]))
        else await page.refresh(String(args[0]))
      }
      run().then(
        () => void send({ type: "answer", id }),
        (error: unknown) => void send({ type: "answer", id, error: message(error) }),
      )
    }
  }
}

/** The window side: a `DevtoolsPage` whose reads return the last snapshot; `undefined` when no page answers within `timeout` ms. */
export function connectBridge(timeout = 1500): Promise<DevtoolsPage | undefined> {
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(undefined)
  const channel = new BroadcastChannel(BRIDGE_CHANNEL)
  let latest: Snapshot | undefined
  const listeners: Record<BridgeEvent, Set<(data: unknown) => void>> = {
    mark: new Set(),
    hydration: new Set(),
    badge: new Set(),
  }
  const calls = new Map<
    number,
    { resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }
  >()
  let counter = 0
  const call = (method: BridgeCall, args: unknown[]): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      const id = ++counter
      const timer = setTimeout(() => {
        calls.delete(id)
        reject(new Error("The app page did not answer"))
      }, ANSWER_MS)
      calls.set(id, { resolve, reject, timer })
      channel.postMessage({ type: "call", id, method, args } satisfies WindowMessage)
    })
  const now = (): Snapshot => latest!
  const page: DevtoolsPage = {
    version: 1,
    router: { current: () => now().route, pending: () => now().pending, navigate: (path) => call("navigate", [path]) },
    payload: () => now().payload,
    setState(key, value) {
      call("setState", [key, value]).catch((error: unknown) =>
        console.error(`[hamur] devtools setState failed: ${message(error)}`),
      )
    },
    refresh: (key) => call("refresh", [key]),
    head: () => now().head,
    marks: () => now().marks as PerformanceEntry[],
    hydration: () => now().hydration,
    badge: () => now().badge,
    on(event, fn) {
      listeners[event].add(fn)
      return () => void listeners[event].delete(fn)
    },
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(undefined), timeout)
    channel.onmessage = (event: MessageEvent<PageMessage>) => {
      const data = event.data
      if (data?.type === "snapshot") {
        const first = latest === undefined
        latest = data.snapshot
        if (first) {
          clearTimeout(timer)
          resolve(page)
        }
      } else if (data?.type === "event") {
        for (const fn of listeners[data.event] ?? []) fn(data.data)
      } else if (data?.type === "answer") {
        const waiting = calls.get(data.id)
        if (!waiting) return
        calls.delete(data.id)
        clearTimeout(waiting.timer)
        if (data.error === undefined) waiting.resolve()
        else waiting.reject(new Error(data.error))
      }
    }
    const hello = (): void => channel.postMessage({ type: "hello" } satisfies WindowMessage)
    hello()
    setInterval(hello, HELLO_MS)
  })
}
