import { createError } from "../../app/error.ts"
import { markedErrorPage } from "../../shared/prerender.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { errorResponse, type ErrorPageContext } from "./error-page.ts"
import { rendered, type ErrorsContext } from "./errors.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface ErrorMarkContext {
  errorsContext: ErrorsContext
  documentContext: DocumentContext
  errorPageContext: ErrorPageContext
}

export function buildErrorMarkContext({
  errorsContext,
  documentContext,
  errorPageContext,
}: PlanFacts): ErrorMarkContext {
  return { errorsContext, documentContext, errorPageContext }
}

export async function errorMarkStep(
  context: ErrorMarkContext,
  { request, event, url }: PlanContext,
): Promise<Response | undefined> {
  const { errorsContext, documentContext, errorPageContext } = context
  const errorStatus = markedErrorPage(request)
  if (errorStatus !== undefined)
    return await rendered(errorsContext, event, async () =>
      responseHooks(
        documentContext,
        await errorResponse(errorPageContext, url, createError({ status: errorStatus }), event, false),
        event,
      ),
    )
  return undefined
}
