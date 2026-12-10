import { APP_ID, CSP_NONCE, ErrorHandler, type ApplicationRef, type Provider } from "@angular/core"
import {
  createApplication,
  provideClientHydration,
  withEventReplay,
  withNoHttpTransferCache,
} from "@angular/platform-browser"
import { reportIslandError, setAdapterInstance } from "hamur/adapter"
import type { IslandContext } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { HamurApp } from "../app.ts"
import { createState, hamurProviders, islandHref, setupOf, type HamurState } from "../context.ts"
import { ClientErrors, documentNonce } from "./client.ts"

const HOST = "hamur-app"
const ISLAND_ENTRY = "island"

interface Running {
  appRef?: ApplicationRef
  state: HamurState
  component: unknown
  ctx: IslandContext
}

const islands = new WeakMap<Element, Running>()

/** `ClientErrors` of an island's application: an error outside a level is the island's, and the page stays. */
class IslandErrors extends ClientErrors {
  constructor(
    private readonly island: AppContext,
    private readonly el: Element,
  ) {
    super(island)
  }

  override handleError(error: unknown): void {
    reportIslandError(this.island, this.el, error, { render: false })
    if (import.meta.hot && typeof reportError === "function") reportError(error)
    else console.error(error)
  }
}

const sourceOf = (component: unknown, props: Record<string, unknown>, ctx: IslandContext) => ({
  app: ctx.app,
  route: ctx.route,
  payload: {},
  tree: { components: [{ id: ISLAND_ENTRY, component, props }] },
  baseURL: ctx.baseURL,
  href: islandHref(ctx.baseURL),
})

/** `Island`: the island as an application of its own, its `APP_ID` the island's `idPrefix`, as `renderComponent` rendered it. */
async function start(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
  hydrating: boolean,
): Promise<void> {
  islands.get(el)?.appRef?.destroy()
  const running: Running = { state: createState(sourceOf(component, props, ctx)), component, ctx }
  islands.set(el, running)
  const { setup, bootstrapped } = setupOf(ctx.app)
  await setAdapterInstance(ctx.app, setup)
  const providers: Provider[] = [
    { provide: APP_ID, useValue: ctx.idPrefix },
    { provide: CSP_NONCE, useValue: documentNonce() },
    { provide: ErrorHandler, useValue: new IslandErrors(ctx.app, el) },
    ...hamurProviders(ctx.app, running.state, (error) => reportIslandError(ctx.app, el, error, { render: true })),
  ]
  const appRef = await createApplication({
    providers: [
      ...(hydrating ? [provideClientHydration(withEventReplay(), withNoHttpTransferCache())] : []),
      ...providers,
      ...setup.providers,
    ],
  })
  // An unmountIsland during the awaits found no application yet; starting now would leave one live on a removed element.
  if (islands.get(el) !== running) return void appRef.destroy()
  running.appRef = appRef
  bootstrapped(appRef.injector)
  let host = el.querySelector(`:scope > ${HOST}`)
  if (!hydrating || !host) {
    host?.remove()
    host = el.appendChild(document.createElement(HOST))
  }
  appRef.bootstrap(HamurApp, host)
  await appRef.whenStable()
}

/** Hydrates the island's server HTML in `el`; event replay, scoped to `el`, replays the clicks made inside it before. */
export function hydrateIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  markServerContents(el.ownerDocument)
  return start(el, component, props, ctx, true)
}

/**
 * Angular hydrates only a document whose body holds the `<!--nghm-->` comment its server render writes. The page of another
 * library has none, as an island's render leaves it out: the island's own server HTML is what it hydrates.
 */
function markServerContents(document: Document): void {
  for (const node of document.body.childNodes)
    if (node.nodeType === Node.COMMENT_NODE && node.textContent?.trim() === "nghm") return
  document.body.prepend(document.createComment("nghm"))
}

/** Mounts the island into `el` in place of the fallback it holds. */
export function mountIsland(
  el: Element,
  component: unknown,
  props: Record<string, unknown>,
  ctx: IslandContext,
): Promise<void> {
  el.replaceChildren()
  return start(el, component, props, ctx, false)
}

export function unmountIsland(el: Element): void {
  islands.get(el)?.appRef?.destroy()
  islands.delete(el)
}

/** Gives the island's application new props, which keeps its state. */
export async function updateIsland(el: Element, props: Record<string, unknown>): Promise<void> {
  const running = islands.get(el)
  if (!running) return
  running.state.write(sourceOf(running.component, props, running.ctx))
  // Still being created: the application bootstraps over the state written here.
  if (!running.appRef) return
  running.appRef.tick()
  await running.appRef.whenStable()
}
