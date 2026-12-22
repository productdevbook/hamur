import type { HamurError } from "../../app/error.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { HamurRedirect } from "../../app/redirect.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { RouteRule } from "../../config/types.ts"
import type { Hooks } from "../../hooks/index.ts"
import type { PipelineFetch, StageName } from "../../pipeline/stages.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import type { EventSettings, EventTelemetry, HamurEvent, RuntimeInfo } from "../../server/event.ts"
import type { FetchLogOptions } from "../../server/fetch-log.ts"
import type { McpMetadata } from "../../server/mcp/metadata.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { RevalidateEndpoint } from "../../server/revalidate-endpoint.ts"
import type { LazyServerMiddleware, LazyServerRoute } from "../../server/routes.ts"
import type { TaskEndpoint } from "../../server/task-endpoint.ts"
import type { WebSocketHooks, WebSocketOptions } from "../../server/websocket.ts"
import type { WebAppManifest } from "../../shared/manifest.ts"
import type { RouteRules } from "../../shared/route-rules.ts"
import type { SiteBase, SiteConfig } from "../../shared/site.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import type { RequestStep } from "../server-root.ts"
import type { AccessContext } from "./access.ts"
import type { CacheContext } from "./cache.ts"
import type { CdnContext } from "./cdn.ts"
import type { DocumentContext } from "./document.ts"
import type { ErrorPageContext } from "./error-page.ts"
import type { ErrorsContext } from "./errors.ts"
import type { FormContext } from "./form.ts"
import type { LoadersContext } from "./loaders.ts"
import type { MatchContext } from "./match.ts"
import type { AppHandlerOptions, GraphQLEndpoint } from "./options.ts"
import type { FormPost } from "./render.ts"
import type { ResponseContext } from "./response.ts"
import type { ServerComponentContext } from "./server-component.ts"
import type { ServerFunctionContext } from "./server-function.ts"
import type { ServerLog, SetupContext } from "./setup.ts"
import type { StandaloneContext } from "./standalone.ts"
import type { StaticContext } from "./static.ts"
import type { TracingContext } from "./tracing.ts"

/** What a request reads on its way through the steps: the options, the step contexts and the server start's state. */
export interface HandlerParts {
  dev: boolean
  baseURL: string
  routes: LazyRoute[]
  runtime: RuntimeInfo
  lifetime: "process" | "request"
  server: NonNullable<AppHandlerOptions["server"]>
  hooks: Hooks<ServerHooks & AppHooks>
  /** What every event of the handler shares, read once `setup` has the env. */
  settings: () => EventSettings
  mcpMetadata: McpMetadata | undefined
  cdnCacheHeader: string | undefined
  cdnTagHeader: string | undefined
  devFetchLog: FetchLogOptions | undefined
  rootNotFound: AppHandlerOptions["notFound"]
  redirectPage: unknown
  redirects: AppHandlerOptions["redirects"]
  caseSensitive: boolean
  trailingSlash: TrailingSlash
  serverMiddleware: LazyServerMiddleware[]
  webManifest: WebAppManifest | undefined
  siteDefaults: SiteBase
  openapi: AppHandlerOptions["openapi"]
  setupContext: SetupContext
  log: ServerLog
  telemetry: EventTelemetry
  healthPath: string | undefined
  originCheck: false | { allow: string[] }
  rules: RouteRules
  buildId: Promise<string>
  fileCsp: string | undefined
  cspHeader: string | undefined
  reportingHeader: Array<[string, string]>
  devTasks: boolean
  taskEndpoint: TaskEndpoint
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  revalidate: RevalidateEndpoint | undefined
  fallbackPrefix: string | undefined
  maintenance: { storage: string } | undefined
  steps: RequestStep[]
  serverRoutes: LazyServerRoute[]
  graphql: GraphQLEndpoint | undefined
  synced: { path: string } | undefined
  appFetch: PipelineFetch
  apiErrors: WeakSet<object>
  shownErrors: WeakSet<object>
  staticContext: StaticContext
  accessContext: AccessContext
  matchContext: MatchContext
  cacheContext: CacheContext
  cdnContext: CdnContext
  responseContext: ResponseContext
  tracingContext: TracingContext
  documentContext: DocumentContext
  loadersContext: LoadersContext
  errorPageContext: ErrorPageContext
  standaloneContext: StandaloneContext
  serverFunctionContext: ServerFunctionContext
  serverComponentContext: ServerComponentContext
  formContext: FormContext
  errorsContext: ErrorsContext
  runsStage: (name: StageName, event?: HamurEvent) => boolean
  siteOf: (event: HamurEvent) => SiteConfig | undefined
  syncedHooks: () => WebSocketHooks & WebSocketOptions
  render: (
    event: HamurEvent,
    rule?: RouteRule,
    cached?: boolean,
    formPost?: FormPost,
    marked?: boolean,
    lostOnly?: boolean,
  ) => Promise<Response>
  at: (event: HamurEvent, phase: ErrorPhase) => void
  redirectAnswer: (redirect: HamurRedirect, event: HamurEvent, url: URL) => Response
  noPage: () => HamurError
}
