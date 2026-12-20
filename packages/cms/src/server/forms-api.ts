import { after, createError, getRequestFingerprint, getRequestIP, type HamurEvent } from "hamur/server"
import { derivedCode } from "hamur/server/internal"
import { FORM_BLOCK, isForm } from "../form.ts"
import type { AdminDeps } from "./admin/types.ts"
import { listCollections, type SiteCollection } from "./collections.ts"
import { readFormInput, textsOf } from "./form-input.ts"
import { mailSubmission, tellRoom } from "./form-mail.ts"
import { formAction, formPage, thanksPage } from "./form-page.ts"
import { refuseSuspended, writeDeps } from "./site-writes.ts"
import { noForm, storeSubmission } from "./submissions.ts"
import { answerIssues, answerStored, visitorLimits, visitorPosts, withQuery, type VisitorPost } from "./visitor-post.ts"

export interface VisitorApiOptions {
  deps: AdminDeps
  /** `app.baseURL`. */
  baseURL: string
  /** Runs what waits for the answer; default `after` of the request. */
  later?(event: HamurEvent, run: () => Promise<void>): void
  /** Answers a `GET` that asks for no page of this API: the entry of a collection of the site with the name of the route. */
  entries(event: HamurEvent): Promise<Response>
}

const LIMITS = visitorLimits(FORM_BLOCK)

/**
 * `POST /api/_cms/forms/<form>`: stores what a visitor sends with a form of the site and mails it. A browser that posts the form itself is
 * answered with a page, anything else with JSON.
 */
export function createFormsApi({ deps, baseURL, later = after, entries }: VisitorApiOptions) {
  const formOf = async (event: HamurEvent): Promise<SiteCollection> => {
    const made = await listCollections(deps.db(), deps.tenant(event), deps.appCollections)
    const form = made.find((collection) => collection.name === event.params.form)
    if (!form || !isForm(form.schema)) throw noForm()
    return form
  }

  const post = async (event: HamurEvent, sent: VisitorPost): Promise<Response> => {
    const { body, isPage, back } = sent
    const form = await formOf(event)
    const { name } = form
    const page = (url: string) => (back === undefined ? url : withQuery(url, "back", back))
    const action = formAction(baseURL, name)
    const { data, issues, values } = await readFormInput(form.schema, body)
    if (issues.length) {
      if (!isPage) return answerIssues("The message does not pass the form", issues)
      const isOld = issues.some(({ message }) => message === "Unknown field")
      return formPage(form, page(action), { values, issues: textsOf(issues) }, isOld, back)
    }
    await refuseSuspended(event, deps)
    const address = getRequestIP(event) === undefined ? undefined : await getRequestFingerprint(event)
    const { result, room, told } = await storeSubmission(
      { db: writeDeps(event, deps).db(), tenant: deps.tenant(event) },
      { form: name, version: form.version, data, address, secret: await derivedCode("hamur-cms-form") },
    )
    if (result === "changed") return post(event, sent)
    later(event, async () => {
      if (result === "stored") await mailSubmission(event, deps, form, data)
      await tellRoom(event, deps, form, room, told)
    })
    if (result === "full") throw createError({ status: 503, message: "This form takes no messages at the moment" })
    return answerStored(isPage, page(withQuery(action, "sent", "1")), { form: name })
  }

  return visitorPosts({
    noun: "message",
    limits: LIMITS,
    post,
    sent: async (event, back) => {
      await formOf(event)
      return thanksPage(back)
    },
    entries,
  })
}
