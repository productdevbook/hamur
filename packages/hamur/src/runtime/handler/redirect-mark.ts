import { markedRedirectPage } from "../../shared/prerender.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { rendered, type ErrorsContext } from "./errors.ts"
import { redirectPageResponse, type StandaloneContext } from "./standalone.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface RedirectMarkContext {
  redirectPage: unknown
  errorsContext: ErrorsContext
  documentContext: DocumentContext
  standaloneContext: StandaloneContext
}

export function buildRedirectMarkContext({
  redirectPage,
  errorsContext,
  documentContext,
  standaloneContext,
}: HandlerShared): RedirectMarkContext {
  return { redirectPage, errorsContext, documentContext, standaloneContext }
}

export async function redirectMarkStep(
  context: RedirectMarkContext,
  { request, event, url }: StepInput,
): Promise<Response | undefined> {
  const { redirectPage, errorsContext, documentContext, standaloneContext } = context
  const redirecting = markedRedirectPage(request)
  if (redirecting && redirectPage !== undefined)
    return await rendered(errorsContext, event, async () =>
      responseHooks(documentContext, await redirectPageResponse(standaloneContext, url, event, redirecting), event),
    )
  return undefined
}

export const redirectMark = /* @__PURE__ */ handlerStep(buildRedirectMarkContext, redirectMarkStep)
