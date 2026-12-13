import { createError } from "../../app/error.ts"
import { markedErrorPage } from "../../shared/prerender.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { errorResponse, type ErrorPageContext } from "./error-page.ts"
import { rendered, type ErrorsContext } from "./errors.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface ErrorMarkContext {
  errorsContext: ErrorsContext
  documentContext: DocumentContext
  errorPageContext: ErrorPageContext
}

export function buildErrorMarkContext({
  errorsContext,
  documentContext,
  errorPageContext,
}: HandlerShared): ErrorMarkContext {
  return { errorsContext, documentContext, errorPageContext }
}

export async function errorMarkStep(
  context: ErrorMarkContext,
  { request, event, url }: StepInput,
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

export const errorMark = /* @__PURE__ */ handlerStep(buildErrorMarkContext, errorMarkStep)
