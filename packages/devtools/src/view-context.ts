import type { DevtoolsApp, DevtoolsAppContext, DevtoolsPage } from "hamur/app"

type Listener = (data: unknown) => void

const listeners = new Map<string, Set<Listener>>()
let socket: WebSocket | undefined

/** One devtools socket per document, opened on the first listener and reopened 1 s after it closes. */
function connect(): void {
  socket = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/_hamur/reload?devtools=1`,
  )
  socket.onmessage = (event) => {
    let message: { type?: unknown; event?: unknown; data?: unknown } | undefined
    try {
      message = JSON.parse(String(event.data))
    } catch {
      return
    }
    if (message?.type !== "custom" || typeof message.event !== "string") return
    for (const listener of listeners.get(message.event) ?? []) listener(message.data)
  }
  socket.onclose = () => setTimeout(connect, 1000)
}

/** Calls `fn` with the data of each devtools push named `event`; returns the function that stops it. */
export function onDevtoolsEvent(event: string, fn: Listener): () => void {
  const set = listeners.get(event) ?? new Set()
  listeners.set(event, set)
  set.add(fn)
  if (!socket) connect()
  return () => void set.delete(fn)
}

/** `POST <baseURL>_hamur/devtools/api/rpc/<name>` with the args as JSON. */
export async function callDevtoolsRpc<R>(baseURL: string, name: string, args?: unknown): Promise<R> {
  const response = await fetch(`${baseURL}_hamur/devtools/api/rpc/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    ...(args === undefined ? {} : { body: JSON.stringify(args) }),
  })
  const answer = (await response.json().catch(() => ({}))) as { result?: R; error?: string }
  if (!response.ok) throw new Error(answer.error ?? `devtools RPC ${name} answered ${response.status}`)
  return answer.result as R
}

/** The `ctx` a tab's or an app's `init` gets. */
export function viewContext(
  baseURL: string,
  page: DevtoolsPage | undefined,
  setBadge: (text: string | undefined) => void,
): DevtoolsAppContext {
  return { rpc: (name, args) => callDevtoolsRpc(baseURL, name, args), on: onDevtoolsEvent, page, setBadge }
}

/** Runs a view's `init` and gives back its teardown; a failed load or `init` stops its listeners, and after either `on` and `setBadge` do nothing. */
export async function startView(
  load: () => Promise<{ default: DevtoolsApp }>,
  canvas: HTMLElement,
  ctx: DevtoolsAppContext,
): Promise<() => void> {
  const offs: Array<() => void> = []
  let stopped = false
  const stopListeners = () => {
    stopped = true
    for (const off of offs.splice(0)) off()
  }
  const tracked: DevtoolsAppContext = {
    ...ctx,
    on(event, fn) {
      if (stopped) return () => {}
      const off = ctx.on(event, fn)
      offs.push(off)
      return off
    },
    setBadge(text) {
      if (!stopped) ctx.setBadge(text)
    },
  }
  let teardown: unknown
  try {
    const { default: view } = await load()
    teardown = await view.init(canvas, tracked)
  } catch (error) {
    stopListeners()
    throw error
  }
  return () => {
    if (stopped) return
    stopListeners()
    if (typeof teardown === "function") teardown()
  }
}
