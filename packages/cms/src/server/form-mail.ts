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
import type { Noun } from "./visitor-post.ts"

export interface FormMail {
  subject: string
  html: string
}

/** A text as one line of a subject. */
export const line = (text: string) =>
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

/** The mail that says once that a form, or what the site holds together, is filling up or full. */
export function roomMail(
  what: string,
  site: string,
  { count, max }: Room,
  mark: number,
  noun: Counted = "message",
  act = "delete some",
): FormMail {
  const state = mark === 100 ? "full" : `${mark} % full`
  const then =
    mark === 100
      ? `No new ${noun} is taken until you ${act} in the admin.`
      : `Once it is full no new ${noun} is taken: ${act} in the admin before that.`
  return {
    subject: line(`${what}: ${state} on ${site}`),
    html: `<p>${escapeXml(what)} on ${escapeXml(site)}: ${count} of ${max} ${noun}s.</p><p>${then}</p>`,
  }
}

/** Sends to `settings.formsTo`, and to no one when the site has none or the address may not have its messages any more. */
export async function mailOwner(event: HamurEvent, deps: AdminDeps, mail: FormMail): Promise<void> {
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

/** What a mark counts; a comment that waits takes no place of one that is shown. */
type Counted = Noun | "waiting comment"

export interface Holder {
  /** What holds them: in the log, and in the mail. */
  what: string
  label: string
  noun: Counted
  /** What makes room in the admin; "delete some" without it. */
  act?: string
  metric: string
  form?: string
}

/** Tells the owner, in the log and by mail, once when what the site holds reaches 80 % of what it may and once when it is full. */
export async function tellMark(
  event: HamurEvent,
  deps: AdminDeps,
  { what, label, noun, act = "delete some", ...mark }: Holder,
  room: Room,
  told: number,
): Promise<void> {
  const next = nextMark(room, told)
  if (next === told) return
  const tenant = deps.tenant(event)
  const log = event.log.child({ name: "cms" })
  try {
    const at = { tenant, ...mark }
    const isOwn = await moveMark(deps.db(), at, told, next)
    if (!isOwn || next < told) return
    try {
      await mailOwner(event, deps, roomMail(label, deps.site(event).name, room, next, noun, act))
    } catch (error) {
      await moveMark(deps.db(), at, next, told)
      throw error
    }
    log.warn(`cms: ${what} ${room.count} of ${room.max} ${noun}s; ${act} in the admin`)
  } catch (error) {
    log.error(error, `cms: the owner of ${tenant} was not told how full its ${noun}s are; the next ${noun} tries again`)
  }
}

/** `tellMark` of a form and of every form of its site together. */
export async function tellRoom(
  event: HamurEvent,
  deps: AdminDeps,
  form: Pick<SiteCollection, "name" | "schema">,
  room: FormRoom,
  told: Told,
): Promise<void> {
  const tenant = deps.tenant(event)
  const own = {
    what: `the form ${JSON.stringify(form.name)} of ${tenant} holds`,
    label: collectionLabel(form),
    metric: await markMetric(form.name),
  }
  const all = { what: `the forms of ${tenant} hold`, label: "All forms", metric: await markMetric() }
  await tellMark(event, deps, { ...own, noun: "message", form: form.name }, room.form, told.form)
  await tellMark(event, deps, { ...all, noun: "message", form: form.name }, room.site, told.site)
}
