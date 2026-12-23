import { render as renderSvelte } from "svelte/server"
import { publicError } from "hamur/adapter"
import { isRedirect } from "hamur/app"
import { renderInPasses, setAdapterInstance } from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult } from "hamur/adapter"
import { appSource, installKeepAlive } from "../context.ts"
import { PENDING_ISLANDS_KEY } from "../contexts.ts"
import { islandSource } from "../island-source.ts"
import IslandRoot from "../IslandRoot.svelte"
import * as keptOutlet from "../KeptOutlet.svelte"
import { islandsSettled, renderSettled } from "../island-html.ts"
import { rememberOriginal, serializeError } from "../boundary-error.ts"
import Root from "../Root.svelte"
import { lazyModules, setLazyRenderer } from "../lazy-hydration.ts"
import ServerComponent from "../ServerComponent.svelte"
import { withServer } from "../server-component.ts"
import ClientComponent from "../ClientComponent.svelte"
import type { Component } from "svelte"

installKeepAlive(keptOutlet)

setLazyRenderer((component, props, context) => renderSvelte(component, { props, context }).body)

export async function render(ctx: RenderContext): Promise<RenderResult> {
  await setAdapterInstance(ctx.app, null)
  const csp = ctx.scriptHashes ? { csp: { hash: true } } : ctx.nonce ? { csp: { nonce: ctx.nonce } } : {}
  const { hashes, ...result } = await renderInPasses<RenderResult & { hashes: readonly string[] }>({
    app: ctx.app,
    head: ctx.head,
    async render(headOfPass) {
      await lazyModules()
      const pending: Promise<void>[] = []
      const { body, head, hashes } = await renderSvelte(Root, {
        props: { source: appSource({ ...ctx, head: headOfPass }) },
        context: new Map([[PENDING_ISLANDS_KEY, pending]]),
        transformError: (error) =>
          isRedirect(error) ? error : rememberOriginal(serializeError(publicError(ctx.app, error)), error),
        ...csp,
      })
      await islandsSettled(ctx.app, pending)
      return { ...(head ? { body, head } : { body }), hashes: hashes.script }
    },
  })
  for (const hash of hashes) ctx.scriptHashes?.push(`'${hash}'`)
  return ctx.stream ? { ...result, body: oneChunk(result.body as string) } : result
}

/** `component` as a root of its own, its ids prefixed with `ctx.idPrefix` as `hydrateIsland` prefixes them, with each island inside it rendered in place. */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string; head?: string }> {
  // `renderIsland` calls this inside the page's synchronous render, whose renderer state a nested render would overwrite.
  await Promise.resolve()
  await lazyModules()
  const { body: html, head } = await renderSettled(async (pending) =>
    renderSvelte(IslandRoot, {
      props: { source: islandSource(component, props, ctx), idPrefix: `${ctx.idPrefix}-` },
      context: new Map([[PENDING_ISLANDS_KEY, pending]]),
      idPrefix: ctx.idPrefix,
      transformError: (error) =>
        isRedirect(error) ? error : rememberOriginal(serializeError(publicError(ctx.app, error)), error),
      ...(ctx.nonce ? { csp: { nonce: ctx.nonce } } : {}),
    }),
  )
  return head ? { html, head } : { html }
}

function oneChunk(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text))
      controller.close()
    },
  })
}

/** The server side of a client-only component renders the wrapper with no loader, so its markers match the client's hydration render. */
export function clientComponent(): Component<Record<string, unknown>> {
  return withServer(ClientComponent, {})
}

/** The server side of a server-only component: the component itself inside `hamur-component`, its props checked as the client sends them. */
export function serverComponent(
  name: string,
  component: Component<Record<string, unknown>>,
): Component<Record<string, unknown>> {
  return withServer(ServerComponent, { name, component })
}
