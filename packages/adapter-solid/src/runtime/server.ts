import { Errored, NoHydration, createComponent, createUniqueId, omit, untrack } from "solid-js"
import type { Accessor, Component } from "solid-js"
import { dynamic, generateHydrationScript, markSafeError, renderToStream, renderToString } from "@solidjs/web"
import { sharedConfig } from "solid-js/internal"
import type { ServerErrorHook } from "@solidjs/web"
import {
  cspHash,
  renderInPasses,
  serverComponentAttributes,
  serverComponentProps,
  setAdapterInstance,
} from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { Root, appState, installKeepAlive } from "../context.ts"
import type { AppState } from "../contexts.ts"
import { originalOf, redirectOf, serializableError } from "../errors.ts"
import { IslandRoot, islandState } from "../island-state.ts"
import * as keepAlive from "../keepalive.ts"
import { collectingIslands, islandsSettled, renderSettled } from "../island-html.ts"
import { lazyModules } from "../lazy-hydration.ts"
import type { TeleportSink } from "./portal.ts"

installKeepAlive(keepAlive)

const ServerComponentElement = dynamic(() => "hamur-component", { static: true }) as Component<Record<string, unknown>>

/** A failure Solid handles reaches the HTML and the hydration data masked; one that fails the render stays a throw for `render`. */
const onErrorOf =
  (app: AppContext): ServerErrorHook =>
  (error, { handling }) =>
    handling === "failed" ? undefined : serializableError(app, error)

type Serialize = (id: string, value: unknown, ...rest: unknown[]) => void

const maskedContexts = new WeakSet<object>()

/**
 * Solid encodes a rejected async source's serialized rejection before any boundary hears it, with its
 * default `new Error("Internal Server Error")`, which on Bun carries `sourceURL`, `line` and `column`. The render's own
 * context writes that rejection as the masked error instead.
 */
function maskRejections(app: AppContext): void {
  const context = sharedConfig.context as { serialize?: Serialize } | undefined
  const serialize = context?.serialize
  if (!context || !serialize || maskedContexts.has(context)) return
  maskedContexts.add(context)
  context.serialize = (id, value, ...rest) => {
    const thenable =
      typeof value === "object" && value !== null && typeof (value as PromiseLike<unknown>).then === "function"
    const masked = thenable
      ? Promise.resolve(value as PromiseLike<unknown>).then(undefined, (error: unknown) =>
          Promise.reject(markSafeError(serializableError(app, error))),
        )
      : value
    serialize.call(context, id, masked, ...rest)
  }
}

/** The client's root guard, which the server renders too so the hydration keys agree; here it lets every failure through. */
export function guardedRoot(state: Accessor<AppState>, root = Root) {
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>) => {
      throw originalOf(untrack(error))
    },
    get children() {
      return createComponent(root, { state })
    },
  })
}

export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  const base = appState(ctx)
  const bare = ctx.route?.meta?.scripts === false
  const options = { ...(ctx.nonce ? { nonce: ctx.nonce } : {}), onError: onErrorOf(ctx.app) }
  const head = bare ? "" : generateHydrationScript(ctx.nonce ? { nonce: ctx.nonce } : {})
  const hydration = ctx.scriptHashes && head.match(/^<script>([\s\S]*?)<\/script>/)?.[1]
  if (hydration) ctx.scriptHashes!.push(await cspHash(hydration))
  try {
    return await renderInPasses<RenderResult>({
      app: ctx.app,
      head: base.head,
      async render(tracked) {
        await lazyModules()
        const teleports: TeleportSink = {}
        const app = () => {
          maskRejections(ctx.app)
          const root = () => guardedRoot(() => ({ ...base, head: tracked, teleports }))
          return bare
            ? createComponent(NoHydration, {
                get children() {
                  return root()
                },
              })
            : root()
        }
        if (!ctx.stream) {
          const pending: Promise<void>[] = []
          const body = collectingIslands(pending, () => renderToString(app, options))
          await islandsSettled(ctx.app, pending)
          return { body, head, ...(Object.keys(teleports).length ? { teleports } : {}) }
        }
        const pending: Promise<void>[] = []
        const body = collectingIslands(pending, () => renderToStream(app, options).readable)
        if (pending.length) await islandsSettled(ctx.app, pending)
        return { body, head, teleports }
      },
      drop: ({ body }) => void (typeof body === "string" ? undefined : body.cancel()),
    })
  } catch (error) {
    throw redirectOf(error) ?? error
  }
}

/** `component` as a root of its own, its hydration keys under `<idPrefix>-` as `hydrateIsland` reads them, with each island inside it rendered in place. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string; head: string }> {
  // `renderIsland` calls this inside the page's synchronous render, and Solid keeps one render context at a time.
  await Promise.resolve()
  await lazyModules()
  const state = islandState(component, props, ctx)
  try {
    const html = await renderSettled(() =>
      renderToString(() => guardedRoot(() => state, IslandRoot), {
        renderId: `${ctx.idPrefix}-`,
        ...(ctx.nonce ? { nonce: ctx.nonce } : {}),
        onError: onErrorOf(ctx.app),
      }),
    )
    // A page of another library has no hydration script of Solid's, which the island hydrates with.
    const head = generateHydrationScript(ctx.nonce ? { nonce: ctx.nonce } : {})
    const hydration = ctx.scriptHashes && head.match(/^<script>([\s\S]*?)<\/script>/)?.[1]
    if (hydration) ctx.scriptHashes!.push(await cspHash(hydration))
    return { html, head }
  } catch (error) {
    throw redirectOf(error) ?? error
  }
}

/** The server side of a client-only component renders nothing. */
export function clientComponent(): Component<Record<string, unknown>> {
  return () => null
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(
  name: string,
  component: Component<Record<string, unknown>>,
): Component<Record<string, unknown>> {
  return (props) => {
    const uid = createUniqueId()
    serverComponentProps(name, { ...omit(props, "children") }, props.children !== undefined)
    return createComponent(ServerComponentElement, {
      name,
      uid,
      ...serverComponentAttributes(name),
      get children() {
        return createComponent(component, props)
      },
    })
  }
}
