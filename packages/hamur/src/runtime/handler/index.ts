import type { RequestInput } from "../../shared/request-input.ts"
import "../../server/app-side.ts"
import { setRouteMatching } from "../../app/routes.ts"
import { setDevWarnings } from "../../app/dev-warn.ts"
import { createSlowWatch } from "../../shared/dev-warnings.ts"
import { setServerLogger } from "../../server/event.ts"
import { setCacheConfig, setPageRouteResolver, setRouteCacheInvalidator } from "../../server/cache.ts"
import { setAppRouteRules } from "../../server/route-rules.ts"
import { createFileAccess, setFileAccess } from "../../server/file-access.ts"
import { setAppAnswers } from "../../server/app-answers.ts"
import { setAppFetch, setFetchCache } from "../../server/fetch.ts"
import { setFetchLog } from "../../server/fetch-log.ts"
import { cacheFetch } from "../../server/fetch-cache.ts"
import { setTasks } from "../../server/task.ts"
import { answersPath, pageRouteOf } from "./match.ts"
import { socketOptions, socketRoute } from "./sockets.ts"
import { setLinkProtocols } from "../../shared/url.ts"
import { setRouteBase } from "../../app/page-base.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { isRefusedMethod, notImplemented } from "../../shared/refused-method.ts"
import { invalidateRoutes } from "./cache.ts"
import { closeHandler, inPlugin, ready, setup } from "./setup.ts"
import { buildContexts } from "./contexts.ts"
import { throughPlatform, inputFetch } from "./platform-steps.ts"
import type { Platform } from "./response.ts"
import { derivedOptions, handlerOptions, type AppHandlerOptions } from "./options.ts"

export function createAppHandler(options: AppHandlerOptions) {
  const start = handlerOptions(options)
  setRouteBase(start.baseURL)
  setLinkProtocols(start.linkProtocols)
  setRouteMatching({ caseSensitive: start.caseSensitive, trailingSlash: start.trailingSlash })
  const values = derivedOptions(start)
  const { dev, baseURL, runtime, server, hooks, tasks, taskQueue } = values
  const { routeRules, rules, prerenderServer, devFetchLog, devSlowWarning } = values
  const { setupContext, log, fetch, matchContext, socketsContext, serving, invalidateContext } = buildContexts(values)
  setAppFetch(fetch, baseURL, hooks)
  setFetchCache(cacheFetch)
  setFetchLog(devFetchLog)
  if (dev && typeof devSlowWarning === "number")
    setDevWarnings({
      slow: createSlowWatch(devSlowWarning, (message) => log.hamur.warn(diagnostic("HAMUR_W1239", message))),
    })
  else setDevWarnings(undefined)
  setAppRouteRules(rules)
  setFileAccess(createFileAccess(routeRules, start.caseSensitive))
  setServerLogger(log.logger)
  setCacheConfig(server.cache)
  setRouteCacheInvalidator((url, remote) => invalidateRoutes(invalidateContext, url, remote))
  setPageRouteResolver((pattern) => pageRouteOf(matchContext, pattern))
  setAppAnswers((path) => answersPath(matchContext, path))
  setTasks(tasks, {
    context: setupContext.requestContext ?? (tasks.length ? setupContext.asyncContext?.() : undefined),
    baseURL,
    runtime: runtime.name,
    queue: taskQueue,
    prerender: prerenderServer,
    ready: () => ready(setupContext),
    inPlugin: () => inPlugin(setupContext),
    hooks,
  })
  const served = throughPlatform(start.platformSteps, serving.answer)
  const answer = (request: RequestInput, platform?: Platform) =>
    isRefusedMethod(request.method) ? notImplemented() : served(request, platform)
  const readyWith = (env?: unknown): Promise<void> => {
    if (env !== undefined) setup(setupContext, env)
    return ready(setupContext)
  }

  const appRequest = async (input: RequestInput, platform?: Platform): Promise<Response> => answer(input, platform)
  inputFetch.set(appRequest, appRequest)
  const threshold = start.platformSteps.literalThreshold
  return {
    literalRoutes:
      threshold === undefined || dev || baseURL !== "/"
        ? []
        : values.serverRoutes.filter((route) => route.fn.literal).map((route) => route.path),
    literalAnswer(path: string, request: Request) {
      const literal = serving.facts?.literals.get(path)
      if (
        literal &&
        threshold !== undefined &&
        literal.bytes < threshold &&
        request.method === "GET" &&
        request.url === literal.url
      )
        return literal.answer(true)
      return undefined
    },
    fetch: appRequest,
    /** `fetch` that gives an answer which is ready as it is, with no promise around it. */
    answer,
    hooks,
    ready: readyWith,
    close: () => closeHandler(setupContext),
    flush: () => log.logger.flush(),
    socketRoute: socketRoute.bind(undefined, socketsContext),
    socketOptions: () => socketOptions(socketsContext),
    renderPage: serving.renderPage,
  }
}
