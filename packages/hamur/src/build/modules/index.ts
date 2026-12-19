import type { VirtualModuleSpec } from "../vfs.ts"
import appModules from "./app-modules.ts"
import appRoot from "./app-root.ts"
import assetReader from "./asset-reader.ts"
import authzPolicies from "./authz-policies.ts"
import chunkGraph from "./chunk-graph.ts"
import clientEntry from "./client-entry.ts"
import clientPaths from "./client-paths.ts"
import clientReports from "./client-reports.ts"
import componentChunks from "./component-chunks.ts"
import config from "./config.ts"
import documents from "./documents.ts"
import envPrivate from "./env-private.ts"
import envPublic from "./env-public.ts"
import envSource from "./env-source.ts"
import errorPage from "./error-page.ts"
import fixedParams from "./fixed-params.ts"
import graphqlDocuments from "./graphql-documents.ts"
import graphqlOperations from "./graphql-operations.ts"
import graphqlResolvers from "./graphql-resolvers.ts"
import graphqlSchema from "./graphql-schema.ts"
import islands from "./islands.ts"
import layouts from "./layouts.ts"
import logSink from "./log-sink.ts"
import manifest from "./manifest.ts"
import markdownComponents from "./markdown-components.ts"
import markdownProse from "./markdown-prose.ts"
import mcp from "./mcp.ts"
import middleware from "./middleware.ts"
import noMarkdownComponents from "./no-markdown-components.ts"
import params from "./params.ts"
import plugins from "./plugins.ts"
import redirectPage from "./redirect-page.ts"
import redirects from "./redirects.ts"
import reroute from "./reroute.ts"
import routeChunks from "./route-chunks.ts"
import routePaths from "./route-paths.ts"
import routerOptions from "./router-options.ts"
import routes from "./routes.ts"
import searchCodec from "./search-codec.ts"
import serverAssets from "./server-assets.ts"
import serverComponents from "./server-components.ts"
import serverEntry from "./server-entry.ts"
import serverEntryEdge from "./server-entry-edge.ts"
import serverHandlers from "./server-handlers.ts"
import serverIslands from "./server-islands.ts"
import serverMiddleware from "./server-middleware.ts"
import serverRoot from "./server-root.ts"
import serverRoutes from "./server-routes.ts"
import shells from "./shells.ts"
import tasks from "./tasks.ts"
import tenantSource from "./tenant-source.ts"
import transport from "./transport.ts"
import webmcp from "./webmcp.ts"

export const VIRTUAL_MODULES: readonly VirtualModuleSpec[] = [
  appModules,
  appRoot,
  assetReader,
  authzPolicies,
  chunkGraph,
  clientEntry,
  clientPaths,
  clientReports,
  componentChunks,
  config,
  documents,
  envPrivate,
  envPublic,
  envSource,
  errorPage,
  fixedParams,
  graphqlDocuments,
  graphqlOperations,
  graphqlResolvers,
  graphqlSchema,
  islands,
  layouts,
  logSink,
  manifest,
  markdownComponents,
  markdownProse,
  mcp,
  middleware,
  noMarkdownComponents,
  params,
  plugins,
  redirectPage,
  redirects,
  reroute,
  routeChunks,
  routePaths,
  routerOptions,
  routes,
  searchCodec,
  serverAssets,
  serverComponents,
  serverEntry,
  serverEntryEdge,
  serverHandlers,
  serverIslands,
  serverMiddleware,
  serverRoot,
  serverRoutes,
  shells,
  tasks,
  tenantSource,
  transport,
  webmcp,
]
