import type { HamurEvent } from "hamur/server"
import { escapeXml } from "hamur/server/internal"
import { formFields } from "../form.ts"
import { collectionLabel } from "../label.ts"
import { storedSettings } from "./admin/settings.ts"
import type { AdminDeps } from "./admin/types.ts"
import type { SiteCollection } from "./collections.ts"
import { markMetric, moveMark, nextMark, type FormRoom, type Room, type Told } from "./form-room.ts"
import { formsToOf, takesFormMail } from "./forms-to.ts"
import { tenantMailFrom } from "./keys.ts"

interface FormMail {
  subject: string
  html: string
}

/** A text as one line of a subject. */
const line = (text: string) =>
  text
    .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
    .trim()
    .slice(0, 150)

const textOf = (value: unknown): string =>
  Array.isArray(value) ? value.join(", ") : value === true ? "Yes" : value === false ? "No" : String(value)

/** The subject and the HTML of the mail of a message: what the visitor wrote is in the body alone, as text. */
export function formMail(
  form: Pick<SiteCollection, "name" | "schema">,
  site: string,
  data: Readonly<Record<string, unknown>>,
): FormMail {
  const label = line(collectionLabel(form))
  const rows = formFields(form.schema)
    .filter(({ name }) => Object.hasOwn(data, name))
    .map(
      ({ name, label }) =>
        `<p><strong>${escapeXml(label)}</strong><br><span style="white-space: pre-wrap">${escapeXml(textOf(data[name]))}</span></p>`,
    )
  return {
    subject: line(`${label}: new message on ${site}`),
    html: `${rows.join("")}<hr><p>Sent with the form ${escapeXml(label)}. The admin keeps the message too.</p>`,
  }
}

/** The mail that says once that a form, or every form of the site together, is filling up or full. */
export function roomMail(what: string, site: string, { count, max }: Room, mark: number): FormMail {
  const state = mark === 100 ? "full" : `${mark} % full`
  const then =
    mark === 100
      ? "No new message is taken until you delete some in the admin."
      : "Once it is full no new message is taken: delete some in the admin before that."
  return {
    subject: line(`${what}: ${state} on ${site}`),
    html: `<p>${escapeXml(what)} on ${escapeXml(site)}: ${count} of ${max} messages.</p><p>${then}</p>`,
  }
}

/** Sends to `settings.formsTo`, and to no one when the site has none or the address may not have its messages any more. */
async function mailOwner(event: HamurEvent, deps: AdminDeps, mail: FormMail): Promise<void> {
  if (!deps.mail) return
  const tenant = deps.tenant(event)
  const db = deps.db()
  const address = formsToOf((await storedSettings(db, tenant)).settings)
  if (address === undefined) return
  if (!(await takesFormMail(event, deps, address)))
    return event.log
      .child({ name: "cms" })
      .warn(
        `cms: settings.formsTo of ${tenant} is not the verified email of a member who may read the messages, so nothing is mailed`,
      )
  const from = await tenantMailFrom(db, tenant)
  await deps.mail({ to: { address }, ...(from === undefined ? {} : { from }), ...mail }, { queue: false })
}

/** Mails a stored message; a mail that fails is logged, since the message is stored. */
export async function mailSubmission(
  event: HamurEvent,
  deps: AdminDeps,
  form: Pick<SiteCollection, "name" | "schema">,
  data: Readonly<Record<string, unknown>>,
): Promise<void> {
  try {
    await mailOwner(event, deps, formMail(form, deps.site(event).name, data))
  } catch (error) {
    event.log
      .child({ name: "cms" })
      .error(error, `cms: a message of the form ${form.name} of ${deps.tenant(event)} is stored but was not mailed`)
  }
}

/** Tells the owner, in the log and by mail, once when a form or its site reaches 80 % of the messages it may hold and once when it is full. */
export async function tellRoom(
  event: HamurEvent,
  deps: AdminDeps,
  form: Pick<SiteCollection, "name" | "schema">,
  room: FormRoom,
  told: Told,
): Promise<void> {
  const tenant = deps.tenant(event)
  const log = event.log.child({ name: "cms" })
  for (const scope of ["form", "site"] as const) {
    const mark = nextMark(room[scope], told[scope])
    if (mark === told[scope]) continue
    try {
      const at = { tenant, form: form.name, metric: await markMetric(scope === "form" ? form.name : undefined) }
      const isOwn = await moveMark(deps.db(), at, told[scope], mark)
      if (!isOwn || mark < told[scope]) continue
      const { count, max } = room[scope]
      const what =
        scope === "form" ? `the form ${JSON.stringify(form.name)} of ${tenant} holds` : `the forms of ${tenant} hold`
      const label = scope === "form" ? collectionLabel(form) : "All forms"
      try {
        await mailOwner(event, deps, roomMail(label, deps.site(event).name, room[scope], mark))
      } catch (error) {
        await moveMark(deps.db(), at, mark, told[scope])
        throw error
      }
      log.warn(`cms: ${what} ${count} of ${max} messages; delete some in the admin`)
    } catch (error) {
      log.error(error, `cms: the owner of ${tenant} was not told how full its forms are; the next message tries again`)
    }
  }
}
