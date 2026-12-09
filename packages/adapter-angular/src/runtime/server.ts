import { APP_ID, CSP_NONCE, ErrorHandler, REQUEST, type Provider } from "@angular/core"
import {
  bootstrapApplication,
  provideClientHydration,
  withEventReplay,
  withNoHttpTransferCache,
} from "@angular/platform-browser"
import { provideServerRendering, renderApplication } from "@angular/platform-server"
import CONTRACT from "@angular/core/event-dispatch-contract.min.js" with { type: "text" }
import { cspHash, publicError, setAdapterInstance } from "hamur/adapter"
import type { ComponentRenderContext, RenderContext, RenderResult, RenderTree } from "hamur/adapter"
import { isRedirect } from "hamur/app"
import type { AppContext, HamurError } from "hamur/app"
import { pushAppHost } from "../app-host.ts"
import { HamurApp } from "../app.ts"
import { createState, hamurProviders, islandHref, setupOf } from "../context.ts"
import { boundaryKey, maskInPlace, shownError } from "../mask.ts"

const APP = "hamur"
const CONTRACT_ID = "ng-event-dispatch-contract"
const MARKER = "<!--nghm-->"
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g
const STYLE = /<style\b[^>]*>[\s\S]*?<\/style>/g

const nonceAttribute = (nonce: string | undefined) =>
  nonce ? ` nonce="${nonce.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : ""

/** The event-dispatch contract goes in `<body>`, where the replay script after it finds `document.body`. */
const shell = (nonce: string | undefined) =>
  `<!doctype html><html><head></head><body><script id="${CONTRACT_ID}"${nonceAttribute(nonce)}>${CONTRACT}</script><hamur-app></hamur-app></body></html>`

/** A thrown value that is not an `Error` may reach Angular's handler as the `cause` of one, so a redirect is read back from it. */
function redirectOf(error: unknown): unknown {
  if (isRedirect(error)) return error
  const cause = error instanceof Error ? error.cause : undefined
  return isRedirect(cause) ? cause : undefined
}

const isFatal = (error: unknown): boolean =>
  typeof error === "object" && error !== null && (error as { fatal?: unknown }).fatal === true

/** Angular logs what it reports and goes on; the first throw is the render's failure. */
class RenderErrors extends ErrorHandler {
  failed: { error: unknown } | undefined
  private readonly reported = new WeakSet<object>()
  private caught = 0

  constructor(private readonly app: AppContext) {
    super()
  }

  readonly fail = (error: unknown): void => {
    this.failed ??= { error }
  }

  override handleError(error: unknown): void {
    this.fail(error)
  }

  /**
   * An `@boundary` caught it and renders its `@error` block, as an `ErrorBoundary` does on the other servers: the answer stays as it is
   * and the error is reported once to `app:error`, masked. A redirect and a `fatal` error are not caught: they fail the render.
   */
  override onViewError(error: Error): void {
    const thrown = redirectOf(error) ?? (isFatal(error) || isFatal(error.cause) ? error : undefined)
    if (thrown) return this.fail(thrown === error ? error : thrown)
    if (this.reported.has(error)) return
    this.reported.add(error)
    const masked = publicError(this.app, error) as HamurError
    if (masked !== error) {
      try {
        maskInPlace(error, masked)
      } catch {
        return this.fail(masked)
      }
    }
    this.app.state.set(boundaryKey(this.caught++), shownError(error))
    void this.app.hooks?.callHook("app:error", masked, { source: "render" }).catch(() => {})
  }
}

interface Parts {
  head: string
  body: string
  marker: boolean
  /** The text of each executed inline `<script>` of the body. */
  scripts: string[]
}

/** Angular's `<style>` elements of its head, and its body without the `<!--nghm-->` marker. */
function partsOf(document: string, appId: string, nonce: string | undefined): Parts {
  const head = (/<head>([\s\S]*?)<\/head>/.exec(document)?.[1] ?? "").match(STYLE) ?? []
  let body = /<body[^>]*>([\s\S]*)<\/body>/.exec(document)?.[1] ?? ""
  const marker = body.includes(MARKER)
  body = body.replace(MARKER, "")
  if (nonce) body = body.replace(`<script id="${appId}-state"`, `<script id="${appId}-state"${nonceAttribute(nonce)}`)
  const scripts = [...body.matchAll(SCRIPT)]
    .filter(([, attributes]) => !/\btype="application\/json"/.test(attributes!))
    .map(([, , text]) => text!)
  return { head: head.join(""), body, marker, scripts }
}

/** Angular renders `@defer (hydrate …)` content only with hydration on, so a script-free page is rendered with it and stripped of what only a client reads. */
export function withoutHydration(document: string): string {
  return document
    .replace(/<!--ngh[\s\S]*?-->/g, "")
    .replace(/ ngh="[^"]*"/g, "")
    .replace(new RegExp(`<script id="(?:${CONTRACT_ID}|${APP}-state)"[^>]*>[\\s\\S]*?</script>`, "g"), "")
    .replace(/<script\b[^>]*>window\.__jsaction_bootstrap\([\s\S]*?<\/script>/g, "")
}

async function renderTree(
  app: AppContext,
  options: {
    url: URL
    tree: RenderTree
    route: RenderContext["route"]
    payload: RenderContext["payload"]
    baseURL: string
    href: RenderContext["href"]
  },
  appId: string,
  nonce: string | undefined,
  scriptFree = false,
): Promise<Parts> {
  const { setup, bootstrapped } = setupOf(app)
  await setAdapterInstance(app, setup)
  const errors = new RenderErrors(app)
  const state = createState({ app, ...options })
  const providers: Provider[] = [
    { provide: APP_ID, useValue: appId },
    { provide: CSP_NONCE, useValue: nonce ?? null },
    { provide: REQUEST, useValue: app.event?.request ?? null },
    { provide: ErrorHandler, useValue: errors },
    ...hamurProviders(app, state, errors.fail),
  ]
  let document = ""
  try {
    document = await renderApplication(
      async (context) => {
        const appRef = await bootstrapApplication(
          HamurApp,
          {
            providers: [
              provideServerRendering(),
              provideClientHydration(withEventReplay(), withNoHttpTransferCache()),
              ...providers,
              ...setup.providers,
            ],
          },
          context,
        )
        bootstrapped(appRef.injector)
        return appRef
      },
      { document: shell(nonce), url: options.url.href, allowedHosts: [options.url.hostname] },
    )
  } catch (error) {
    errors.fail(error)
  }
  if (errors.failed) throw redirectOf(errors.failed.error) ?? errors.failed.error
  return partsOf(scriptFree ? withoutHydration(document) : document, appId, nonce)
}

/** A throw no boundary caught fails the render, so the handler answers the error page with its status. */
export async function render(ctx: RenderContext): Promise<RenderResult> {
  pushAppHost(ctx.head, true)
  const parts = await renderTree(ctx.app, ctx, APP, ctx.nonce, ctx.route.meta.scripts === false)
  if (ctx.scriptHashes) for (const script of parts.scripts) ctx.scriptHashes.push(await cspHash(script))
  return {
    body: parts.body,
    ...(parts.head ? { head: parts.head } : {}),
    ...(parts.marker ? { teleports: { body: MARKER } } : {}),
  }
}

const ISLAND_ENTRY = "island"
const REPLAY_SCRIPT =
  /<script\b[^>]*>window\.__jsaction_bootstrap\(document\.currentScript\.parentElement,[\s\S]*?<\/script>/
const CONTRACT_SCRIPT = new RegExp(`<script id="${CONTRACT_ID}"[^>]*>([\\s\\S]*?)</script>`)
/** The pages whose head already holds the contract an island returned. */
const contractInHead = new WeakSet<object>()

/**
 * `Island` (A8): `component` as an application of its own with `ctx.idPrefix` as its `APP_ID`. Its replay script
 * is scoped to the island's element. The event-dispatch contract goes to the page's head once, with the first island that keeps it,
 * so it runs before every island's replay script whatever order the islands render in.
 */
export async function renderComponent(
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
): Promise<{ html: string; head?: string }> {
  const parts = await renderTree(
    ctx.app,
    {
      url: ctx.url,
      route: ctx.route,
      payload: {},
      tree: { components: [{ id: ISLAND_ENTRY, component, props }] },
      baseURL: ctx.baseURL,
      href: islandHref(ctx.baseURL),
    },
    ctx.idPrefix,
    ctx.nonce,
  )
  let head = parts.head
  let html = parts.body.replace(
    /window\.__jsaction_bootstrap\(document\.body,/,
    "window.__jsaction_bootstrap(document.currentScript.parentElement,",
  )
  // Angular writes the replay script before the application; the "visible" directive observes the island's first element child.
  const replay = REPLAY_SCRIPT.exec(html)
  if (replay) html = html.replace(replay[0], "") + replay[0]
  const contract = CONTRACT_SCRIPT.exec(html)
  if (contract) {
    html = html.replace(contract[0], "")
    if (!contractInHead.has(ctx.app)) {
      contractInHead.add(ctx.app)
      head = contract[0] + head
      if (ctx.scriptHashes) ctx.scriptHashes.push(await cspHash(contract[1]!))
    }
  }
  if (ctx.scriptHashes)
    for (const [, attributes, text] of html.matchAll(SCRIPT))
      if (!/\btype="application\/json"/.test(attributes!)) ctx.scriptHashes.push(await cspHash(text!))
  return head ? { html, head } : { html }
}

export { clientComponentOnServer as clientComponent, serverComponentOnServer as serverComponent } from "../wrapper.ts"
