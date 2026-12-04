import { builtInStage, compose, type PipelineContext, type Stage } from "./stages.ts"

export type { PipelineContext, Stage }

const STATIC_FILES = builtInStage("staticFiles")
const ROUTE_RULES = builtInStage("routeRules")
const MIDDLEWARE = builtInStage("middleware")
const SERVER_ROUTES = builtInStage("serverRoutes")
const PAGES = builtInStage("pages")
const NOT_FOUND = builtInStage("notFound")

/** A public file or client asset, or the `env.ASSETS` binding where the preset has one. */
export const staticFiles = (): Stage => STATIC_FILES
/** Redirects, rewrites, `proxy`, `cors`, `rateLimit`, `bodyLimit`, `timeout` and the response `headers`; it wraps the stages after it. */
export const routeRules = (): Stage => ROUTE_RULES
/** The `middleware` lists of `defineServer`, around the stages after it. */
export const middleware = (): Stage => MIDDLEWARE
/** Handler routes and the `/_hamur/` endpoints. */
export const serverRoutes = (): Stage => SERVER_ROUTES
/** Page routes and their form posts. */
export const pages = (): Stage => PAGES
/** The page 404, or the JSON 404 for a request that does not prefer HTML. */
export const notFound = (): Stage => NOT_FOUND

/** The stages left to right; the chain ends in `notFound()`. */
export function pipeline(...stages: Stage[]): (request: Request, ctx: PipelineContext) => Promise<Response> {
  return compose(stages)
}

export const defaultPipeline = pipeline(staticFiles(), routeRules(), middleware(), serverRoutes(), pages(), notFound())
