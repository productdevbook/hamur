import type { AdapterServerEntry } from "../../adapter/types.ts"
import "../../app/head-noindex.ts"
import { createAppContext, type AppContext } from "../../app/app.ts"
import { createServerCookieJar } from "../cookie.ts"
import type { HamurError } from "../../app/error.ts"
import { createHead, fixedHead, type Head, type HeadInput } from "../../app/head.ts"
import { isRedirect } from "../../app/redirect.ts"
import { runAppPlugins } from "../../app/plugin.ts"
import { createAsyncData } from "../../app/async-data.ts"
import { createState } from "../../app/state.ts"
import { startPreviewMode } from "../../app/preview.ts"
import { taintCheck } from "../../server/taint.ts"
import { inputOf, type HamurEvent } from "../../server/event.ts"
import { useRuntimeConfig } from "../../server/config.ts"
import { createPayloadSecretCheck } from "../../shared/payload-secrets.ts"
import { siteHeadInput, type SiteHeadPage } from "../../app/head-defaults.ts"
import type { SiteConfig } from "../../shared/site.ts"
import { createFetch } from "../../server/fetch.ts"
import { isDraftRequest } from "../../server/draft.ts"
import { sealServerIslandProps } from "../server-islands.ts"
import { beginServerIslands } from "../../app/server-island.ts"
import { addServerIslands, isPrerender, sharedPrerenderRun } from "../../shared/prerender.ts"
import type { DeferredWrite } from "../../shared/serialize.ts"
import type { ErrorPageContext } from "./error-page.ts"
import { standaloneResponse, type StandaloneContext } from "./standalone.ts"
import type { PageRenderContext } from "./render.ts"
import { documentMode, documentPolicy, documentTags, respond } from "./page-document.ts"
import type { DocumentContext } from "./document.ts"
import type { ServerFunctionContext } from "./server-function.ts"
import type { FormContext } from "./form.ts"
import type { MatchContext } from "./match.ts"
import type { TracingContext } from "./tracing.ts"
import { maskRendered, report, type ErrorsContext } from "./errors.ts"
import { notesOf } from "./notes.ts"
import type { SetupContext } from "./setup.ts"
import { payloadDecisions } from "../../server/authz/expose.ts"
import type { AuthzDecisions } from "../../shared/authz.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2012 } from "../../shared/diagnostics/server/HAMUR_W2012.ts"
import { HAMUR_W2013 } from "../../shared/diagnostics/server/HAMUR_W2013.ts"
import { payloadScript } from "../document.ts"
import type { HandlerValues } from "./options.ts"
export interface RenderServices extends Pick<
  PageRenderContext,
  "answerable" | "pathField" | "originField" | "siteOf" | "rewriteOf" | "at" | "redirectResponse" | "noPage"
> {
  configsOf(event: HamurEvent): HandlerValues["baseConfigs"]
  requestFetch(event: HamurEvent): ReturnType<typeof createFetch>
  setupContext: SetupContext
  documentContext: DocumentContext
  errorsContext: ErrorsContext
  matchContext: MatchContext
  tracingContext: TracingContext
  serverFunctionContext: ServerFunctionContext
  shownURL(event: HamurEvent, url: URL): URL
  render: FormContext["render"]
  apiErrors: WeakSet<object>
}

export function createRendering(values: HandlerValues, services: RenderServices, adapter: AdapterServerEntry) {
  const {
    siteOf,
    setupContext,
    errorsContext,
    documentContext,
    configsOf,
    requestFetch,
    answerable,
    pathField,
    originField,
  } = services
  const log = setupContext.log
  const configHead = fixedHead(values.configHead)
  const {
    appPlugins,
    appId,
    env,
    hooks,
    redirectPage,
    serverIslands,
    islandDirectives,
    trailingSlash,
    scripts,
    dev,
    adapterName,
    resumes,
    baseURL,
    manifest,
    baseField,
    minifyBody,
    renderBase,
    hrefOf,
    subresources,
    importMap,
    heldTaps,
    headSubresource,
    buildId,
    buildIdField,
    deploymentField,
    routesField,
  } = values
  const errorHeads = new WeakMap<Head, () => void>()
  const siteHeads = new WeakMap<SiteConfig, HeadInput | undefined>()
  /** A site without `url` gives every page the same defaults, so its entry is one fixed object. */
  const siteHeadOf = (site: SiteConfig, page: SiteHeadPage): HeadInput | undefined => {
    if (site.url !== undefined) return siteHeadInput(site, page)
    if (!siteHeads.has(site)) {
      const input = siteHeadInput(site, page)
      siteHeads.set(site, input && fixedHead(input))
    }
    return siteHeads.get(site)
  }
  const createRequestHead = (
    site: SiteConfig | undefined,
    nonce?: string,
    error?: HamurError,
    url?: URL,
    noindex?: boolean,
  ) => {
    const manager = createHead({
      nonce,
      ...(headSubresource ? { subresource: headSubresource } : {}),
      ...(site ? { site, baseURL } : {}),
      ...(noindex ? { noindex } : {}),
    })
    const page = url && { baseURL, trailingSlash, pathname: url.pathname, search: url.search }
    const siteHead = site && page && siteHeadOf(site, { ...page, error: error !== undefined })
    if (siteHead) {
      const entry = manager.push(siteHead, { layer: "base" })
      if (!error) errorHeads.set(manager, () => entry.patch(siteHeadOf(site, { ...page, error: true })!))
    }
    if (error) manager.push({ title: `${error.status} ${error.message}` }, { layer: "base" })
    manager.push(configHead, { layer: "config" })
    return manager
  }

  /** One app context per request; the plugins run before middleware. */
  async function setupApp(event: HamurEvent, head: Head = createRequestHead(siteOf(event))): Promise<AppContext> {
    const asyncData = createAsyncData({
      ssr: true,
      mask: maskRendered(errorsContext, event),
      redirect: (target) => answerable(target, event, new URL(event.request.url)),
      shared: (key, run) => sharedPrerenderRun(event, key, run),
    })
    const cookies = createServerCookieJar(event)
    await cookies.prepare?.()
    const app = createAppContext({
      state: createState(),
      asyncData,
      config: configsOf(event).app,
      head,
      cookies,
      fetch: requestFetch(event),
      event,
    })
    app.maskError = maskRendered(errorsContext, event)
    if (isDraftRequest(event)) startPreviewMode(app, true)
    notesOf(event).app = app
    if (serverIslands.size) {
      const prerendered = isPrerender(inputOf(event))
      beginServerIslands(app, {
        names: serverIslandNames,
        seal: async (name, text) => sealServerIslandProps(name, await buildId, text),
        ...(prerendered ? { onRender: (name: string) => addServerIslands(event.request, [name]) } : {}),
      })
    }
    await runAppPlugins(appPlugins, app).catch(async (error: unknown) => {
      if (isRedirect(error)) await cookies.flush?.()
      throw error
    })
    return app
  }
  const serverIslandNames: ReadonlySet<string> = new Set(serverIslands.keys())

  /** `payloadScript`, and in dev a warning for each private runtime config value its text holds. */
  const checkPayloadSecrets = dev ? createPayloadSecretCheck((message) => log.hamur.warn(message)) : undefined
  const checkSecrets = (event: HamurEvent, url: URL, text: string) => {
    if (!checkPayloadSecrets) return
    const resolved = useRuntimeConfig(event)
    checkPayloadSecrets(url.pathname, text, resolved)
  }
  const payloadTag = (
    event: HamurEvent,
    url: URL,
    payload: unknown,
    nonce: string | undefined,
    app?: AppContext,
    script = payloadScript,
    deferred?: DeferredWrite,
  ) => {
    const tag = script(payload, nonce, app, taintCheck(event, dev), deferred, appId)
    checkSecrets(event, url, tag)
    return tag
  }

  /** A signed cookie a streamed component reads after the payload was made is not in it. */
  const lateSignedCookie = (url: URL) => (name: string) => {
    if (dev) log.hamur.warn(diagnostic(HAMUR_W2012, { name: JSON.stringify(name), path: url.pathname }))
  }

  /** What a component's `setResponseStatus` or `useResponseHeader().set` after the document's headers are final does. */
  const ignoredWrite = (url: URL) => (message: string) => {
    if (dev) log.hamur.warn(diagnostic(HAMUR_W2013, { message, path: url.pathname }))
  }

  /** The decisions made so far as `app.modulePayload.authz`; none without a request context, where the render's `can` answered `false`. */
  function writeDecisions(app: AppContext, event: HamurEvent): void {
    const found = setupContext.requestContext && payloadDecisions(event)
    const written = app.modulePayload.authz as AuthzDecisions | undefined
    if (found && (!written || written.principal === found.principal)) app.modulePayload.authz = found
  }

  const standaloneContext: StandaloneContext = {
    scripts,
    heldTaps,
    resumes,
    dev,
    appId,
    env,
    manifest,
    redirectPage,
    importMap,
    subresources,
    deploymentField,
    baseField,
    hooks,
    adapter,
    adapterName,
    islandDirectives,
    checkSecrets,
    renderBase,
    hrefOf,
    configsOf,
    buildIdField,
    routesField,
    pathField,
    originField,
    siteOf,
    createRequestHead,
    setupApp,
    report: (...args) => report(errorsContext, ...args),
    documentMode: (event, cached) => documentMode(documentContext, event, cached),
    documentPolicy: (...args) => documentPolicy(documentContext, ...args),
    documentTags: (...args) => documentTags(documentContext, ...args),
    minifyBody,
    payloadTag,
    lateSignedCookie,
    ignoredWrite,
    writeDecisions,
    respond: (...args) => respond(documentContext, ...args),
  }

  return {
    standaloneContext,
    errorHeads,
    payloadTag,
    checkPayloadSecrets,
    error: (...args: Parameters<ErrorPageContext["standaloneResponse"]>) =>
      standaloneResponse(standaloneContext, ...args),
  }
}
