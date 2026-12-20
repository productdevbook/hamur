import {
  after,
  createError,
  getRequestFingerprint,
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
import { mailSubmission, tellRoom } from "./form-mail.ts"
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
  /** Answers a `GET` that asks for no page of this API: the entry of a collection of the site named `forms`. */
  entries(event: HamurEvent): Promise<Response>
}

/** What one sender may post to the forms of a site, refused posts too. */
const LIMITS = [
  rateLimit({ limit: 5, window: 60, key: async ({ event }) => `${FORM_BLOCK}:${await getRequestFingerprint(event)}` }),
  rateLimit({
    limit: 50,
    window: 86_400,
    key: async ({ event }) => `${FORM_BLOCK}:day:${await getRequestFingerprint(event)}`,
  }),
]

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
 * sees, and one sender posts five a minute and fifty a day. A browser that posts the form itself is answered with a page, anything else with JSON.
 */
export function createFormsApi({ deps, baseURL, later = after, entries }: FormsApiOptions) {
  const formOf = async (event: HamurEvent, name: string): Promise<SiteCollection> => {
    const made = await listCollections(deps.db(), deps.tenant(event), deps.appCollections)
    const form = made.find((collection) => collection.name === name)
    if (!form || !isForm(form.schema)) throw noForm()
    return form
  }

  const post = async (event: HamurEvent, name: string, isPage: boolean): Promise<Response> => {
    if (!sameOrigin(event)) throw createError({ status: 403, message: "Cross-origin request blocked" })
    for (const limit of LIMITS) await limit({ event, input: undefined, context: {}, next: async () => undefined })
    const body = await bodyOf(event)
    if (isTrapped(body)) throw createError({ status: 400, message: "The message was not taken" })
    return take(event, name, isPage, body)
  }

  const take = async (
    event: HamurEvent,
    name: string,
    isPage: boolean,
    body: Awaited<ReturnType<typeof bodyOf>>,
  ): Promise<Response> => {
    const form = await formOf(event, name)
    const back = cameFrom(event)
    const action = formAction(baseURL, name)
    const query = back === undefined ? "" : `back=${encodeURIComponent(back)}`
    const { data, issues, values } = await readFormInput(form.schema, body)
    if (issues.length) {
      if (!isPage)
        return Response.json(
          { message: "The message does not pass the form", issues },
          { status: 422, headers: { "cache-control": "private, no-store" } },
        )
      const texts = Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0] ?? "", message]))
      const isOld = issues.some(({ message }) => message === "Unknown field")
      return formPage(form, query ? `${action}?${query}` : action, { values, issues: texts }, isOld, back)
    }
    await refuseSuspended(event, deps)
    const address = getRequestIP(event) === undefined ? undefined : await getRequestFingerprint(event)
    const { result, room, told } = await storeSubmission(
      { db: writeDeps(event, deps).db(), tenant: deps.tenant(event) },
      { form: name, version: form.version, data, address, secret: await derivedCode("hamur-cms-form") },
    )
    if (result === "changed") return take(event, name, isPage, body)
    later(event, async () => {
      if (result === "stored") await mailSubmission(event, deps, form, data)
      await tellRoom(event, deps, form, room, told)
    })
    if (result === "full") throw createError({ status: 503, message: "This form takes no messages at the moment" })
    return isPage
      ? new Response(null, {
          status: 303,
          headers: { location: `${action}?sent=1${query && `&${query}`}`, "cache-control": "private, no-store" },
        })
      : Response.json({ form: name }, { status: 201, headers: { "cache-control": "private, no-store" } })
  }

  return async (event: HamurEvent): Promise<Response> => {
    const name = String(event.params.form ?? "")
    const isPost = event.request.method === "POST"
    if (!isPost && !event.url.searchParams.has("sent")) return entries(event)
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
      return isPage ? refusalPage(status, message, cameFrom(event)) : answerMessage(status, message)
    }
  }
}
