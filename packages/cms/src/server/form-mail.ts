import type { HamurEvent } from "hamur/server"
import { escapeXml } from "hamur/server/internal"
import { formFields } from "../form.ts"
import { collectionLabel } from "../label.ts"
import { storedSettings } from "./admin/settings.ts"
import type { AdminDeps } from "./admin/types.ts"
import type { SiteCollection } from "./collections.ts"
import { formsToOf } from "./forms-to.ts"
import { tenantMailFrom } from "./keys.ts"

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
): { subject: string; html: string } {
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

/** Mails a stored message to `settings.formsTo`, and to no one when the site has none; a mail that fails is logged, since the message is stored. */
export async function mailSubmission(
  event: HamurEvent,
  deps: AdminDeps,
  form: Pick<SiteCollection, "name" | "schema">,
  data: Readonly<Record<string, unknown>>,
): Promise<void> {
  if (!deps.mail) return
  const tenant = deps.tenant(event)
  try {
    const db = deps.db()
    const address = formsToOf((await storedSettings(db, tenant)).settings)
    if (address === undefined) return
    const from = await tenantMailFrom(db, tenant)
    await deps.mail(
      { to: { address }, ...(from === undefined ? {} : { from }), ...formMail(form, deps.site(event).name, data) },
      { queue: false },
    )
  } catch (error) {
    event.log
      .child({ name: "cms" })
      .error(error, `cms: a message of the form ${form.name} of ${tenant} is stored but was not mailed`)
  }
}
