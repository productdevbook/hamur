import type { AdminInvite } from "../src/server/admin/invites.ts"
import type { DashboardContext } from "./dashboard.ts"
import { el } from "./dom.ts"

/** The invites of the site that wait for an answer, and the form that mails one. */
export function usersPage({ doc, api }: DashboardContext): { element: HTMLElement; loaded: Promise<void> } {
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
  const form = el(doc, "form", { class: "cms-filters" }, [
    el(doc, "hamur-input", {}, [email]),
    role,
    el(doc, "button", { type: "submit" }, ["Invite"]),
  ])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const body = el(doc, "tbody")

  async function load(): Promise<void> {
    const answer = await api.get<{ items: AdminInvite[] }>("invites")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    body.replaceChildren(
      ...answer.data.items.map((invite) =>
        el(
          doc,
          "tr",
          {},
          [invite.email, invite.role, new Date(invite.expiresAt).toLocaleString()].map((text) =>
            el(doc, "td", {}, [text]),
          ),
        ),
      ),
    )
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    const sent = email.value
    const answer = await api.send<AdminInvite>("POST", "invites", { email: sent, role: role.value })
    notice.textContent = answer.ok ? `Invited ${sent}` : answer.message
    if (!answer.ok) return
    email.value = ""
    await load()
  })

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Users"]),
    form,
    notice,
    el(doc, "h2", {}, ["Pending invites"]),
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["Email", "Role", "Expires"].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
  ])
  return { element, loaded: load() }
}
