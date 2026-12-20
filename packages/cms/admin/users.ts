import type { AdminInvite } from "../src/server/admin/invites.ts"
import { zonedText } from "../src/time-zone.ts"
import type { DashboardContext } from "./dashboard.ts"
import { segment } from "./api.ts"
import { shownZone } from "./dates.ts"
import { button, el } from "./dom.ts"
import { membersSection } from "./members.ts"

export interface UsersContext extends DashboardContext {
  /** Why no one can be invited, shown in place of the form. */
  noInvites?: string | undefined
}

/** The members of the site, the invites that wait for an answer, each with its Cancel button, and the form that mails one. */
export function usersPage({ doc, api, noInvites, timeZone }: UsersContext): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const zone = shownZone(timeZone)
  const email = el(doc, "input", {
    name: "email",
    type: "email",
    "aria-label": "Email",
    placeholder: "Email",
    required: "",
  }) as HTMLInputElement
  const role = el(
    doc,
    "select",
    { name: "role", "aria-label": "Role" },
    ["contributor", "author", "editor", "admin"].map((value) => el(doc, "option", { value }, [value])),
  ) as HTMLSelectElement
  const submit = el(doc, "button", { type: "submit" }, ["Invite"]) as HTMLButtonElement
  const form = el(doc, "form", { class: "cms-filters" }, [el(doc, "hamur-input", {}, [email]), role, submit])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const body = el(doc, "tbody")

  let loads = 0
  async function load(): Promise<void> {
    const own = ++loads
    const answer = await api.get<{ items: AdminInvite[] }>("invites")
    if (own !== loads) return
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    body.replaceChildren(
      ...answer.data.items.map((invite) =>
        el(doc, "tr", {}, [
          ...[invite.email, invite.role, zonedText(invite.expiresAt, zone)].map((text) => el(doc, "td", {}, [text])),
          el(doc, "td", {}, [
            button(doc, "Cancel", () => void cancel(invite), { "aria-label": `Cancel the invite of ${invite.email}` })
              .element,
          ]),
        ]),
      ),
    )
  }

  async function cancel({ id, email }: AdminInvite): Promise<void> {
    const answer = await api.send<{ id: string }>("DELETE", `invites/${segment(id)}`, {})
    await load()
    notice.textContent = answer.ok ? `Cancelled the invite of ${email}` : answer.message
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    const sent = email.value
    submit.disabled = true
    const answer = await api
      .send<AdminInvite>("POST", "invites", { email: sent, role: role.value })
      .finally(() => (submit.disabled = false))
    notice.textContent = answer.ok ? `Invited ${sent}` : answer.message
    if (!answer.ok) return
    email.value = ""
    await load()
  })

  const members = membersSection({ doc, api, notice, changed: load })
  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Users"]),
    noInvites === undefined ? form : el(doc, "p", { class: "cms-notice" }, [noInvites]),
    notice,
    members.element,
    el(doc, "h2", {}, ["Pending invites"]),
    el(doc, "table", { class: "cms-list cms-invites" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["Email", "Role", "Expires", ""].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
  ])
  return { element, loaded: Promise.all([load(), members.loaded]).then(() => {}) }
}
