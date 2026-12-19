import {
  after,
  createError,
  getRequestIP,
  isHamurError,
  rateLimit,
  readBody,
  readFormData,
  type HamurEvent,
} from "hamur/server"
import { derivedCode, sameRequestOrigin } from "hamur/server/internal"
import { FORM_BLOCK, isForm } from "../form.ts"
import type { AdminDeps } from "./admin/types.ts"
import { answerMessage, sameOrigin } from "./admin/write.ts"
import { listCollections, type SiteCollection } from "./collections.ts"
import { isTrapped, readFormInput } from "./form-input.ts"
import { mailSubmission } from "./form-mail.ts"
import { backOf, formAction, formPage, refusalPage, thanksPage } from "./form-page.ts"
import { SUSPENDED } from "./request.ts"
import { READ_ONLY, refuseSuspended, writeDeps } from "./site-writes.ts"
import { noForm, storeSubmission } from "./submissions.ts"

/** The most bytes of a post. */
const BODY_MAX = 65_536

export interface FormsApiOptions {
  deps: AdminDeps
  /** `app.baseURL`. */
  baseURL: string
  /** Runs what waits for the answer; default `after` of the request. */
  later?(event: HamurEvent, run: () => Promise<void>): void
}

const limit = rateLimit({
  limit: 5,
  window: 60,
  key: ({ event }) => `${FORM_BLOCK}:${getRequestIP(event) ?? "unknown"}`,
})

const typeOf = ({ request }: HamurEvent) =>
  (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase()

const isFormType = (type: string) => type === "multipart/form-data" || type === "application/x-www-form-urlencoded"

/** The page the visitor came from, on this site: the `back` of the address, else the `Referer`. */
function cameFrom(event: HamurEvent): string | undefined {
  const named = event.url.searchParams.get("back")
  if (named !== null) return backOf(named)
  const referer = event.request.headers.get("referer")
  const url = referer === null ? null : URL.parse(referer)
  return url && sameRequestOrigin(event, url.origin) ? backOf(`${url.pathname}${url.search}`) : undefined
}

async function bodyOf(event: HamurEvent): Promise<FormData | Record<string, unknown>> {
  const type = typeOf(event)
  if (isFormType(type)) return readFormData(event, { maxBodySize: BODY_MAX })
  if (type !== "application/json")
    throw createError({ status: 415, message: "A form takes application/json or multipart/form-data" })
  const body = await readBody(event, { maxBodySize: BODY_MAX })
  if (typeof body !== "object" || body === null || Array.isArray(body))
    throw createError({ status: 400, message: "The body must be a JSON object" })
  return body as Record<string, unknown>
}

/**
 * `POST /api/_cms/forms/<form>`: stores what a visitor sends with a form of the site and mails it. It asks for no session and no token, so
 * the page with the form can be cached for everyone: a request of another site is refused by its origin, a script by the field no visitor
 * sees, and one address sends five a minute. A browser that posts the form itself is answered with a page, anything else with JSON.
 */
export function createFormsApi({ deps, baseURL, later = after }: FormsApiOptions) {
  const formOf = async (event: HamurEvent, name: string): Promise<SiteCollection> => {
    const made = await listCollections(deps.db(), deps.tenant(event), deps.appCollections)
    const form = made.find((collection) => collection.name === name)
    if (!form || !isForm(form.schema)) throw noForm()
    return form
  }

  const post = async (event: HamurEvent, name: string, isPage: boolean): Promise<Response> => {
    if (!sameOrigin(event)) throw createError({ status: 403, message: "Cross-origin request blocked" })
    await limit({ event, input: undefined, context: {}, next: async () => undefined })
    const body = await bodyOf(event)
    if (isTrapped(body)) throw createError({ status: 400, message: "The message was not taken" })
    const form = await formOf(event, name)
    const back = cameFrom(event)
    const action = formAction(baseURL, name)
    const query = back === undefined ? "" : `?back=${encodeURIComponent(back)}`
    const { data, issues, values } = await readFormInput(form.schema, body)
    if (issues.length) {
      if (!isPage)
        return Response.json(
          { message: "The message does not pass the form", issues },
          { status: 422, headers: { "cache-control": "private, no-store" } },
        )
      const texts = Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0] ?? "", message]))
      const isOld = issues.some(({ message }) => message === "Unknown field")
      return formPage(form, `${action}${query}`, { values, issues: texts }, isOld, back)
    }
    await refuseSuspended(event, deps)
    const stored = await storeSubmission(
      { db: writeDeps(event, deps).db(), tenant: deps.tenant(event) },
      { form: name, data, address: getRequestIP(event), secret: await derivedCode("hamur-cms-form") },
    )
    if (stored === "stored") later(event, () => mailSubmission(event, deps, form, data))
    return isPage
      ? new Response(null, {
          status: 303,
          headers: { location: `${action}${query}`, "cache-control": "private, no-store" },
        })
      : Response.json({ form: name }, { status: 201, headers: { "cache-control": "private, no-store" } })
  }

  return async (event: HamurEvent): Promise<Response> => {
    const name = String(event.params.form ?? "")
    const isPost = event.request.method === "POST"
    const isPage =
      !isPost || (isFormType(typeOf(event)) && (event.request.headers.get("accept") ?? "").includes("text/html"))
    try {
      if (isPost) return await post(event, name, isPage)
      await formOf(event, name)
      return thanksPage(cameFrom(event))
    } catch (error) {
      if (!isHamurError(error)) throw error
      const isSuspended = error.message === READ_ONLY
      const [status, message] = isSuspended ? [503, SUSPENDED] : [error.status, error.message]
      if (status === 503 && !isSuspended)
        event.log
          .child({ name: "cms" })
          .warn(`cms: the form ${JSON.stringify(name)} of ${deps.tenant(event)} is full; delete messages in the admin`)
      return isPage ? refusalPage(status, message, cameFrom(event)) : answerMessage(status, message)
    }
  }
}
