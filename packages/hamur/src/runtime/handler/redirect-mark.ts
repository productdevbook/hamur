import { markedRedirectPage } from "../../shared/prerender.ts"
import { responseHooks, type DocumentContext } from "./document.ts"
import { rendered, type ErrorsContext } from "./errors.ts"
import type { PlanFacts } from "./facts.ts"
import type { PlanContext } from "./plan.ts"

export interface RedirectMarkContext {
  redirectPage: unknown
  errorsContext: ErrorsContext
  documentContext: DocumentContext
  pages: PlanFacts["pages"]
}

export function buildRedirectMarkContext({
  redirectPage,
  errorsContext,
  documentContext,
  pages,
}: PlanFacts): RedirectMarkContext {
  return { redirectPage, errorsContext, documentContext, pages }
}

export async function redirectMarkStep(
  context: RedirectMarkContext,
  { request, event, url }: PlanContext,
): Promise<Response | undefined> {
  const { redirectPage, errorsContext, documentContext, pages } = context
  const redirecting = markedRedirectPage(request)
  if (redirecting && redirectPage !== undefined)
    return await rendered(errorsContext, event, async () =>
      responseHooks(documentContext, await pages!.redirect(url, event, redirecting), event),
    )
  return undefined
}
