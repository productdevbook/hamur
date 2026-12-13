import type { HamurError } from "../../app/error.ts"
import type { ErrorPhase } from "../../server/error-context.ts"
import type { HamurEvent } from "../../server/event.ts"
import { isMarkedNotFound } from "../../shared/prerender.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { rendered, type ErrorsContext } from "./errors.ts"
import type { AppHandlerOptions } from "./options.ts"
import { handlerStep, type HandlerShared, type StepInput } from "./step.ts"

export interface NotFoundMarkContext {
  rootNotFound: AppHandlerOptions["notFound"]
  errorsContext: ErrorsContext
  documentContext: DocumentContext
  render: HandlerShared["render"]
  at: (event: HamurEvent, phase: ErrorPhase) => void
  noPage: () => HamurError
}

export function buildNotFoundMarkContext({
  rootNotFound,
  errorsContext,
  documentContext,
  render,
  at,
  noPage,
}: HandlerShared): NotFoundMarkContext {
  return { rootNotFound, errorsContext, documentContext, render, at, noPage }
}

export async function notFoundMarkStep(
  context: NotFoundMarkContext,
  { request, event, rule }: StepInput,
): Promise<Response | undefined> {
  const { rootNotFound, errorsContext, documentContext, render, at, noPage } = context
  if (isMarkedNotFound(request)) {
    if (!rootNotFound) throw noPage()
    at(event, "render")
    return await rendered(errorsContext, event, async () =>
      responseHooks(documentContext, await render(event, rule, false, undefined, true), event),
    )
  }
  return undefined
}

export const notFoundMark = /* @__PURE__ */ handlerStep(buildNotFoundMarkContext, notFoundMarkStep)
