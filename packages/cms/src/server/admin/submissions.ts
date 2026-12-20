import { createError, type HamurEvent } from "hamur/server"
import { isForm } from "../../form.ts"
import type { SiteCollection } from "../collections.ts"
import {
  deleteSubmissions,
  isStatus,
  listSubmissions,
  markSubmission,
  readRoom,
  type SubmissionSite,
  type SubmissionStatus,
} from "../submissions.ts"
import { allow } from "./access.ts"
import { answerMessage } from "./write.ts"

const answer = (value: unknown) => Response.json(value, { headers: { "cache-control": "private, no-store" } })

function statusOf(value: unknown): SubmissionStatus {
  if (!isStatus(value))
    throw createError({
      status: 400,
      message: `status must be "new", "done" or "spam" (got ${JSON.stringify(value)})`,
    })
  return value
}

/**
 * `forms/<form>` and `forms/<form>/<id>`: the messages visitors sent with a form of the site, which hold what they wrote of themselves, so
 * reading one asks the action that makes the form, `Cms::collections`.
 */
export async function submissions(
  event: HamurEvent,
  { user, ...site }: SubmissionSite & { user: string },
  made: readonly SiteCollection[],
  [form, id]: [form: string, id: string | undefined],
  body: Record<string, unknown>,
): Promise<Response> {
  const { method } = event.request
  await allow(event, site.tenant, "Cms::collections")
  if (!made.some(({ name, schema }) => name === form && isForm(schema)))
    return answerMessage(404, `no form ${JSON.stringify(form)} on this site`)
  if (id !== undefined) {
    if (method === "PATCH") return answer(await markSubmission(site, form, id, statusOf(body.status)))
    if (method === "DELETE") return answer(await deleteSubmissions(site, user, form, { id }))
    return answerMessage(404, "Not Found")
  }
  if (method === "GET") {
    const { searchParams } = new URL(event.request.url)
    const [status, cursor] = [searchParams.get("status"), searchParams.get("cursor")]
    const page = await listSubmissions(site, form, {
      ...(status ? { status: statusOf(status) } : {}),
      ...(cursor ? { cursor } : {}),
    })
    return answer({ ...page, room: await readRoom(site, form) })
  }
  if (method !== "DELETE") return answerMessage(404, "Not Found")
  // A body without a status could be a mistake, and it would empty the form.
  if (body.status === "all") return answer(await deleteSubmissions(site, user, form, {}))
  return answer(await deleteSubmissions(site, user, form, { status: statusOf(body.status) }))
}
