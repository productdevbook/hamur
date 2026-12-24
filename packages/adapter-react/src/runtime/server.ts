import { createElement, useId, type ComponentType, type ReactNode } from "react"
import type { RenderToReadableStreamOptions } from "react-dom/server"
import { clientFallback, publicError, routeBoundary } from "hamur/adapter"
import {
  cspHash,
  resetAnnouncerClaims,
  serverComponentAttributes,
  serverComponentProps,
  setAdapterInstance,
  snapshotResponse,
} from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import { isRedirect } from "hamur/app"
import type { HamurRedirect } from "hamur/app"
import {
  BOUNDARY_ATTRIBUTE,
  FAILED_BOUNDARY_ATTRIBUTE,
  HELD,
  HELD_DIGEST,
  BoundaryRegistryContext,
  boundaryDigest,
  boundaryState,
  capture,
  createRegistry,
  owner,
} from "../boundary.ts"
import { buildElement, installKeepAlive } from "../context.ts"
import { islandElement } from "../island-element.ts"
import * as keepAlive from "../keepalive.ts"
import { lazyModules, lazyWaiting } from "../lazy-hydration.ts"

installKeepAlive(keepAlive)

const MAX_PASSES = 32

// Without a host parent React treats the tree as a document and holds the shell until each Suspense outside a host element resolves, as it might render <html> or <body>; the tree lives inside app.rootTag, so it renders under this tag, which is cut from the HTML.
const SHELL = "hamur-shell"
const SHELL_OPEN = `<${SHELL}>`
const SHELL_CLOSE = `</${SHELL}>`

let renderer: typeof import("#renderer") | undefined
let formReplaying: Promise<string | undefined> | undefined

/** React's form-replaying runtime (`injectFormReplayingRuntime`) as the installed react-dom writes it, read from a render of a form with a function action until one succeeds. */
function formReplayingScript(): Promise<string | undefined> {
  return (formReplaying ??= import("#renderer")
    .then(({ renderToReadableStream }) => renderToReadableStream(createElement("form", { action: () => {} })))
    .then((stream) => new Response(stream).text())
    .then((html) => html.match(/<script>([\s\S]*?)<\/script>/)?.[1])
    .catch(() => (formReplaying = undefined)))
}

const prepared = new WeakSet<object>()

export async function render(ctx: RenderContext): Promise<RenderResult> {
  resetAnnouncerClaims(ctx.app)
  const app = ctx.app
  if (!app || !prepared.has(app) || app.adapter !== null) {
    await setAdapterInstance(app, null)
    if (app) prepared.add(app)
  }
  const { renderToReadableStream } = (renderer ??= await import("#renderer"))
  const bare = ctx.route?.meta?.scripts === false
  const registry = createRegistry()
  const store = app?.asyncData
  const element = createElement(
    SHELL,
    null,
    createElement(BoundaryRegistryContext.Provider, { value: registry }, buildElement(ctx)),
  )
  let settled = false
  for (let pass = 1; ; pass++) {
    const failed = registry.failed.size
    registry.stack.length = 0
    if (store) lazyWaiting.delete(store)
    const restoreResponse = app ? snapshotResponse(app) : () => {}
    let phase: "render" | "sent" | "dropped" = "render"
    const late = new Map<string, unknown>()
    let redirected: HamurRedirect | undefined
    try {
      await lazyModules(store)
      const options: RenderToReadableStreamOptions = {
        onError: (error) => {
          if (error === HELD) return HELD_DIGEST
          if (isRedirect(error)) return void (redirected ??= error)
          if (phase === "render") return void capture(registry, error, (caught) => publicError(app, caught))
          if (phase === "dropped") return
          const id = owner(registry)
          if (id === undefined) return
          late.set(id, publicError(app, error))
          return boundaryDigest(id)
        },
      }
      if (ctx.nonce) options.nonce = ctx.nonce
      if (import.meta.react?.identifierPrefix !== undefined)
        options.identifierPrefix = import.meta.react.identifierPrefix
      // A document sent whole is complete when it leaves, a hash document allows no boundary script and a script-free page has none, so no boundary may be outlined into one, whatever its size.
      if (!ctx.stream || ctx.scriptHashes || bare) options.progressiveChunkSize = Infinity
      const stream = await renderToReadableStream(element, options)
      if (!ctx.stream) await stream.allReady
      if (redirected) {
        void stream.cancel()
        throw redirected
      }
      const again = store !== undefined && lazyWaiting.delete(store)
      if ((registry.failed.size === failed && !again) || pass === MAX_PASSES) {
        for (const [id, onSsrError] of registry.fallbacks)
          if (registry.failed.has(id)) clientFallback(ctx.app, id, registry.thrown.get(id), onSsrError)
        if (!ctx.stream) {
          const html = unwrapShell(await new Response(stream).text())
          const replaying = ctx.scriptHashes && html.includes("<script>") ? await formReplayingScript() : undefined
          if (replaying && html.includes(`<script>${replaying}</script>`))
            ctx.scriptHashes!.push(await cspHash(replaying))
          return {
            body: bare
              ? html
              : html + statesScript(FAILED_BOUNDARY_ATTRIBUTE, registry.failed, ctx.nonce, registry.fallbacks),
          }
        }
        phase = "sent"
        if (!registry.failed.size && (await complete(stream)))
          return { body: oneChunk(unwrapShell(await new Response(stream).text())) }
        return {
          body: withBoundaryStates(
            unwrapShellStream(stream),
            registry.failed,
            registry.fallbacks,
            late,
            ctx.nonce,
            (id, error) => {
              if (registry.fallbacks.has(id)) return clientFallback(ctx.app, id, error, registry.fallbacks.get(id))
              const entry = registry.entries.get(id)
              if (entry) routeBoundary(ctx, entry, error)
            },
            () => redirected && refreshMeta(ctx.href(redirected.location ?? redirected.to)),
          ),
        }
      }
      phase = "dropped"
      restoreResponse()
      void stream.cancel()
      if (again) await store!.settled()
    } catch (error) {
      if (isRedirect(error)) throw error
      phase = "dropped"
      restoreResponse()
      if (registry.failed.size > failed && pass < MAX_PASSES) continue
      if (settled || !store) throw error
      settled = true
      await store.settled()
    }
  }
}

// When nothing suspended, React settles allReady before the shell promise, so its reaction runs before this await returns.
async function complete(stream: ReadableStream & { allReady: Promise<void> }): Promise<boolean> {
  let ready = false
  stream.allReady.then(
    () => (ready = true),
    () => {},
  )
  await undefined
  return ready
}

function unwrapShell(html: string): string {
  const start = html.indexOf(SHELL_OPEN)
  const end = html.indexOf(SHELL_CLOSE, start)
  if (start < 0 || end < 0) return html
  return html.slice(0, start) + html.slice(start + SHELL_OPEN.length, end) + html.slice(end + SHELL_CLOSE.length)
}

function oneChunk(html: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (html) controller.enqueue(new TextEncoder().encode(html))
      controller.close()
    },
  })
}

function indexOfBytes(bytes: Uint8Array, mark: Uint8Array): number {
  outer: for (let i = 0; i + mark.length <= bytes.length; i++) {
    for (let j = 0; j < mark.length; j++) if (bytes[i + j] !== mark[j]) continue outer
    return i
  }
  return -1
}

/** The streamed form of `unwrapShell`: drops the first open and the first close tag of the shell, wherever React's chunks split them. */
function unwrapShellStream(stream: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const reader = stream.getReader()
  const encoder = new TextEncoder()
  const marks = [encoder.encode(SHELL_OPEN), encoder.encode(SHELL_CLOSE)]
  let held: Uint8Array = new Uint8Array(0)
  return new ReadableStream<Uint8Array>({
    // A pull that enqueues nothing is not called again, so it reads on until it has bytes to give.
    async pull(controller) {
      for (let enqueued = false; !enqueued;) {
        const chunk = await reader.read()
        if (chunk.done) {
          if (held.length) controller.enqueue(held)
          return controller.close()
        }
        if (!marks.length) return controller.enqueue(chunk.value)
        let bytes: Uint8Array = held.length ? new Uint8Array(held.length + chunk.value.length) : chunk.value
        if (held.length) {
          bytes.set(held)
          bytes.set(chunk.value, held.length)
        }
        for (
          let at = indexOfBytes(bytes, marks[0]!);
          at >= 0;
          at = marks.length ? indexOfBytes(bytes, marks[0]!) : -1
        ) {
          if (at) controller.enqueue(bytes.subarray(0, at))
          enqueued ||= at > 0
          bytes = bytes.subarray(at + marks.shift()!.length)
        }
        const keep = marks.length ? Math.min(bytes.length, marks[0]!.length - 1) : 0
        held = bytes.slice(bytes.length - keep)
        if (bytes.length > keep) controller.enqueue(bytes.subarray(0, bytes.length - keep))
        enqueued ||= bytes.length > keep
      }
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

/** A `Navigate` that rendered after the shell was sent; the status is gone, so the document sends the browser on. */
function refreshMeta(href: string): string {
  return `<meta http-equiv="refresh" content="0; url=${href.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}">`
}

function statesScript(
  attribute: string,
  errors: Map<string, unknown>,
  nonce: string | undefined,
  skip?: Map<string, unknown>,
): string {
  const shown = skip ? [...errors].filter(([id]) => !skip.has(id)) : [...errors]
  if (!shown.length) return ""
  const states = Object.fromEntries(shown.map(([id, error]) => [id, boundaryState(error)]))
  return `<script type="application/json" ${attribute}${nonce ? ` nonce="${nonce}"` : ""}>${JSON.stringify(states).replace(/</g, "\\u003c")}</script>`
}

/**
 * Boundaries that showed their fallback in the server HTML, and those that failed after the shell was sent: their
 * states follow React's last chunk, before the client entry runs.
 */
function withBoundaryStates(
  stream: ReadableStream<Uint8Array>,
  failed: Map<string, unknown>,
  fallbacks: Map<string, unknown>,
  late: Map<string, unknown>,
  nonce: string | undefined,
  caught: (id: string, error: unknown) => void,
  redirect: () => string | undefined,
): ReadableStream<Uint8Array> {
  const reader = stream.getReader()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = await reader.read()
      if (!chunk.done) return controller.enqueue(chunk.value)
      for (const [id, error] of late) caught(id, error)
      const scripts =
        statesScript(FAILED_BOUNDARY_ATTRIBUTE, failed, nonce, fallbacks) +
        statesScript(BOUNDARY_ATTRIBUTE, late, nonce) +
        (redirect() ?? "")
      if (scripts) controller.enqueue(new TextEncoder().encode(scripts))
      controller.close()
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(
  name: string,
  component: ComponentType<Record<string, unknown>>,
): (props: Record<string, unknown>) => ReactNode {
  function ServerComponent(props: Record<string, unknown>): ReactNode {
    const uid = useId()
    serverComponentProps(name, props, props.children !== undefined)
    return createElement(
      "hamur-component",
      { name, uid, ...serverComponentAttributes(name) },
      createElement(component, props),
    )
  }
  ServerComponent.displayName = `${name}.server`
  return ServerComponent
}

/** The server side of a client-only component renders nothing. */
export function clientComponent(): () => ReactNode {
  return () => null
}

/** `component` as a root of its own, read to the end, its ids prefixed with `ctx.idPrefix` as `hydrateIsland` prefixes them. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string }> {
  const { renderToReadableStream } = (renderer ??= await import("#renderer"))
  const stream = await renderToReadableStream(islandElement(component, props, ctx), {
    identifierPrefix: ctx.idPrefix,
    progressiveChunkSize: Infinity,
    ...(ctx.nonce ? { nonce: ctx.nonce } : {}),
  })
  await stream.allReady
  return { html: await new Response(stream).text() }
}
