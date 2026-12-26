import { createHandler } from "./handler/index.ts"
import { shellStep } from "./handler/shell.ts"
import { submitForm } from "./handler/form.ts"
import { createPages } from "./handler/pages.ts"
import { componentHandlers } from "./handler/server-component.ts"
import { composeEndpoint, createRoute } from "./handler/server-function.ts"
import type { AppHandlerOptions } from "./handler/options.ts"

export function createAppHandler(options: AppHandlerOptions) {
  return createHandler(options, {
    createPages,
    adapter: options.adapter,
    shellStep,
    submitForm,
    composeEndpoint,
    createRoute,
    componentHandlers,
  })
}

export type { LazyRoute } from "../app/routes.ts"
export type { WriteLine } from "./handler/setup.ts"
export type { AppHandlerOptions, GraphQLEndpoint, RenderedPage, RenderPageOptions } from "./handler/options.ts"
